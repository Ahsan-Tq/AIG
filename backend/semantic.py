"""Local, versioned MiniLM vectors. Retrieval proposes evidence, not answers."""
import os
import re
from dataclasses import dataclass
from functools import lru_cache
from threading import Lock

import numpy as np

from .taxonomy import topics
from .store import Store, question_key

MODEL = "sentence-transformers/all-MiniLM-L6-v2"
REVISION = "c9745ed1d9f207416be6d2e6f8de32d1f16199bf"
INDEX = f"{MODEL}@{REVISION}:v1"
_INFERENCE = Lock()


class EmbeddingUnavailable(Exception):
    """The local model is unavailable. Exact recall remains usable."""


@lru_cache(maxsize=1)
def _model():
    # Installation is explicit. Never fetch weights or query the hub during a request.
    os.environ["HF_HUB_OFFLINE"] = "1"
    try:
        from sentence_transformers import SentenceTransformer
        return SentenceTransformer(MODEL, revision=REVISION, device="cpu",
                                   local_files_only=True, trust_remote_code=False)
    except Exception as exc:  # A partial download can fail in many library-specific ways.
        raise EmbeddingUnavailable from exc


def encode(texts):
    with _INFERENCE:
        return _model().encode(texts, batch_size=8, show_progress_bar=False)


def intent(question: str):
    """Only grant direct reuse for narrow rewrites with the same subject and intent."""
    text = question_key(question)
    text = re.sub(r"^(?:(?:could|can|would) you |please )+", "", text)
    for pattern in (r"(?:explain |describe )?how (?:does|do) (.+) work",
                    r"(?:explain |describe )?how (.+) works?",
                    r"(?:explain )?the mechanism of (.+)"):
        match = re.fullmatch(pattern, text)
        if match:
            return "mechanism", match[1]
    match = re.fullmatch(r"(?:what (?:is|are)|define|give me a definition of|what is meant by|explain) (.+)", text)
    if match:
        subject = re.sub(r"^(?:a|an) ", "", match[1])
        return "definition", subject
    return "literal", text


@dataclass(frozen=True)
class Match:
    entry_id: int
    question: str
    score: float
    equivalent: bool


class Memory:
    def __init__(self, store: Store, threshold: float, encoder=encode, index=INDEX):
        if not 0 < threshold <= 1:
            raise ValueError("AIG_SIMILARITY_THRESHOLD must be greater than 0 and at most 1.")
        self.store, self.threshold = store, threshold
        self.encoder, self.index = encoder, index

    def _unit(self, texts):
        vectors = np.asarray(self.encoder(texts), dtype="<f4")
        if vectors.ndim != 2 or len(vectors) != len(texts):
            raise ValueError("Invalid embedding batch")
        norms = np.linalg.norm(vectors, axis=1, keepdims=True)
        if not np.all(np.isfinite(norms)) or np.any(norms == 0):
            raise ValueError("Invalid embedding norm")
        return vectors / norms

    def pairs(self, records):
        texts = []
        for question, answer in records:
            texts.extend([question, re.sub(r"\[\d+\]", "", answer)])
        batch = self._unit(texts)
        return [(self.index, q.tobytes(), a.tobytes()) for q, a in zip(batch[::2], batch[1::2])]

    def backfill(self):
        while rows := self.store.unindexed(self.index):
            pairs = self.pairs((r["question"], r["answer"]) for r in rows)
            self.store.add_vectors([(r["id"], *pair) for r, pair in zip(rows, pairs)])

    def rank(self, question: str) -> list[Match]:
        rows = self.store.vectors(self.index)
        if not rows:
            return []
        query = self._unit([question])[0]
        matches = []
        seen = set()
        for row in rows:  # newest version of each normalized question only
            key = question_key(row["question"])
            if key in seen:
                continue
            seen.add(key)
            # Dot products of unit vectors are cosine similarities.
            q, a = (float(query @ np.frombuffer(row[col], dtype="<f4"))
                    for col in ("question_vector", "answer_vector"))
            score = min(1.0, max(q, a))
            if score >= self.threshold:
                equivalent = q >= max(self.threshold, 0.75) and intent(question) == intent(key)
                matches.append(Match(row["id"], row["question"], score, equivalent))
        if len(matches) < 2:
            return matches
        # Never change cosine scores, threshold admission or the best global candidate.
        labels = {name for path in topics(question) for name in path[1:]}
        rows = self.store.entry_topics()
        query_text = question.casefold()
        for _, category, name in rows:
            if category != "General Topics" and any(
                    re.search(r"(?<!\w)" + re.escape(term.casefold()) + r"(?!\w)", query_text)
                    for term in (category, name)):
                labels.add(category)
        preferred = {entry for entry, category, _ in rows if category in labels}
        best = max(matches, key=lambda m: (m.score, m.entry_id))
        ranked = sorted(matches, key=lambda m: (
            m.equivalent, m.score + .035 * (m.entry_id in preferred), m.entry_id
        ), reverse=True)[:3]
        if best not in ranked:
            ranked[-1] = best
        return ranked
