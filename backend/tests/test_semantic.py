"""Local retrieval with temporary SQLite files and scripted external providers."""
import json
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi.testclient import TestClient

from backend.main import create_app
from backend.providers import ResearchError
from backend.semantic import EmbeddingUnavailable, INDEX, Memory
from backend.store import Source, Store


BLACK = "What are black holes?"
OLD = Source("Horizon", "https://old.test/", "Light cannot escape a black hole's event horizon.")
FRESH = Source("Collapse", "https://fresh.test/", "Massive stars can collapse into black holes.")
FOLLOWUP = "What are black holes and how do they form?"


def same_vector(texts):
    # Deliberately overconfident retrieval. Even perfect similarity cannot prove sufficiency.
    return [[1, 0] for _ in texts]


@pytest.fixture
def store(tmp_path, monkeypatch):
    monkeypatch.setenv("AIG_SIMILARITY_THRESHOLD", "0.55")
    return Store(tmp_path / "memory.sqlite3")


@pytest.fixture
def saved(store):
    return store.save(BLACK, "Black holes trap light [4].", {4: OLD})


def client(store, *answers, missing=(), encoder=same_vector):
    search = AsyncMock(return_value=[FRESH])
    explain = AsyncMock(side_effect=answers)
    providers = Mock(search=search), Mock(explain=explain), list(missing)
    app = create_app(store.path, providers, encoder=encoder)
    return TestClient(app), search, explain


def ask(api, question, force=False):
    response = api.post("/api/research", json={"question": question, "force_research": force})
    assert response.status_code == 200
    return [json.loads(line) for line in response.iter_lines()]


def test_backfill_reopen_and_offline_reuse(store, saved):
    encoder = Mock(side_effect=same_vector)
    client(store, encoder=encoder)
    encoder.assert_called_once()
    assert store.get(saved["id"]) == saved
    assert len(store.vectors(INDEX)) == 1
    assert not store.unindexed(INDEX)
    encoder.reset_mock()
    api, search, llm = client(store, missing=("LLM_API_KEY", "TAVILY_API_KEY"), encoder=encoder)
    assert ask(api, " WHAT are black   holes?!")[-1]["entry"] == saved
    encoder.assert_not_called()
    events = ask(api, "Define black holes.")
    encoder.assert_called_once_with(["Define black holes."])
    assert events[-1]["origin"] == "memory" and events[-1]["entry"] == saved
    match = next(e for e in events if e["stage"] == "match")
    assert match["score"] == 1 and match["equivalent"]
    assert store.library()["count"] == 1
    search.assert_not_called()
    llm.assert_not_called()


def test_related_synthesis_and_lineage_across_restart(store, saved):
    question = "Can light escape from a black hole?"
    api, search, llm = client(store, "Light cannot escape [1].", missing=("TAVILY_API_KEY",))
    events = ask(api, question)
    assert events[-1]["origin"] == "synthesis"
    entry = events[-1]["entry"]
    source, = entry["sources"]
    assert (source["original_entry"], source["original_number"]) == (saved["id"], 4)
    assert source["number"] == 1 and source["excerpt"] == OLD.excerpt
    assert llm.await_args.args[1][0].excerpt == OLD.excerpt
    search.assert_not_called()
    assert len(store.vectors(INDEX)) == 2
    reopened, search, llm = client(store, "The event horizon traps light [1].")
    assert ask(reopened, question)[-1]["entry"] == entry
    llm.assert_not_called()
    second = ask(reopened, "What traps light?")[-1]["entry"]
    assert second["sources"] == [source]
    assert len(llm.await_args.args[1]) == 1
    search.assert_not_called()


@pytest.mark.parametrize("answer,origin", [
    ("Light cannot escape and stellar collapse can create black holes [1, 2].", "hybrid"),
    ("Stellar collapse can create black holes [2].", "research"),
])
def test_related_gap_uses_only_cited_provenance(store, saved, answer, origin):
    api, search, llm = client(store, "INSUFFICIENT", answer)
    events = ask(api, FOLLOWUP)
    stages = [e["stage"] for e in events]
    assert stages.index("synthesis") < stages.index("gap") < stages.index("search")
    search.assert_awaited_once_with(FOLLOWUP)
    assert llm.await_count == 2
    assert [s.excerpt for s in llm.await_args.args[1]] == [OLD.excerpt, FRESH.excerpt]
    assert events[-1]["origin"] == origin
    entry = events[-1]["entry"]
    assert entry["answer"] == answer.replace("[1, 2]", "[1] [2]")
    assert entry["sources"][-1] == dict(number=2, title=FRESH.title, url=FRESH.url, excerpt=FRESH.excerpt)
    if origin == "hybrid":
        assert entry["sources"][0]["original_number"] == 4
    else:
        assert len(entry["sources"]) == 1
    assert store.get(saved["id"]) == saved
    assert store.get(entry["id"]) == entry


@pytest.mark.parametrize("answers,searches", [
    (["Invalid [4].", "Bad [9]."], 0),
    ([ResearchError("Quota exhausted")], 0),
    (["INSUFFICIENT", "Only old evidence [1].", "Still old [1]."], 1),
    (["Bad [4].", "INSUFFICIENT", "Bad [3]."], 1),
])
def test_no_unsupported_saves_or_unbounded_retries(store, saved, answers, searches):
    api, search, llm = client(store, *answers)
    events = ask(api, FOLLOWUP)
    assert events[-1]["stage"] == "error"
    assert sum(e["stage"] == "correct" for e in events) <= 1
    assert llm.await_count == len(answers) and search.await_count == searches
    assert store.library()["count"] == 1


def test_missing_search_key_after_gap(store, saved):
    api, search, _ = client(store, "INSUFFICIENT", missing=("TAVILY_API_KEY",))
    last = ask(api, FOLLOWUP)[-1]
    assert last["stage"] == "error" and "TAVILY_API_KEY" in last["message"]
    search.assert_not_called()


def test_without_model_exact_recall_still_works(store, saved):
    api, search, llm = client(store, encoder=Mock(side_effect=EmbeddingUnavailable))
    assert ask(api, BLACK)[-1]["entry"] == saved
    assert ask(api, FOLLOWUP)[-1]["stage"] == "error"
    search.assert_not_called()
    llm.assert_not_called()


def test_empty_refresh_and_unrelated(store):
    def encode(texts):
        return [[0, 1] if "plant" in t else [1, 0] for t in texts]
    api, search, llm = client(store, "Collapse [1].", "Updated [1].", "New topic [1].", encoder=encode)
    assert not store.vectors(INDEX)
    for question, force in [(BLACK, False), (BLACK, True), ("How do plants grow?", False)]:
        events = ask(api, question, force)
        assert events[-1]["origin"] == "research"
        assert not any(e["stage"] == "match" for e in events)
    assert search.await_count == llm.await_count == 3
    assert len(store.vectors(INDEX)) == 3
    assert ask(api, "Define black holes")[-1]["entry"]["id"] == 2


def test_ranking_threshold_and_versioning(store, monkeypatch):
    vectors = {"A": [3, 4], "B": [4, 3], "C": [2, 0], "D": [1, 2], "Q": [1, 0]}
    def encode(texts):
        return [vectors.get(t, [0, 1]) for t in texts]
    for q in "ABCD":
        store.save(q, "Text [1].", {1: OLD})
    memory = Memory(store, 0.1, encode)
    memory.backfill()
    assert [m.question for m in memory.rank("Q")] == list("CBA")
    assert len(store.unindexed("other-version")) == 4
    monkeypatch.setenv("AIG_SIMILARITY_THRESHOLD", "0.7")
    api, _, _ = client(store, "Saved [1].", encoder=encode)
    assert [e["message"] for e in ask(api, "Q") if e["stage"] == "match"] == ["C", "B"]
    monkeypatch.setenv("AIG_SIMILARITY_THRESHOLD", "1.2")
    with pytest.raises(ValueError, match="AIG_SIMILARITY_THRESHOLD"):
        client(store)


def test_minilm_labeled_retrieval(store):
    """Run the pinned real CPU model, without downloading or calling providers."""
    corpus = [
        (BLACK, "Black holes trap light inside an event horizon."),
        ("How does quantum computing work?", "Quantum computers manipulate qubits with interference and superposition."),
        ("What is photosynthesis?", "Plants use sunlight to turn water and carbon dioxide into sugar."),
    ]
    for question, answer in corpus:
        store.save(question, answer + " [1].", {1: Source("Fixture", "https://example.org", answer)})
    memory = Memory(store, 0.55)
    try:
        memory.backfill()
    except EmbeddingUnavailable:
        pytest.skip("MiniLM is not installed. See Installation in README.md.")
    cases = [
        ("Define black holes.", 1, True),
        ("Explain how quantum computing works.", 2, True),
        ("Can you explain photosynthesis?", 3, True),
        ("How do black holes form?", 1, False),
        (FOLLOWUP, 1, False),
        ("How do quantum computers correct errors?", 2, False),
        ("What role does sunlight play in plant sugar production?", 3, False),
        ("How do I bake sourdough?", None, False),
        ("What are violin strings made of?", None, False),
        ("Where is Machu Picchu?", None, False),
    ]
    for question, expected, equivalent in cases:
        matches = memory.rank(question)
        print(question, [(m.entry_id, round(m.score, 3), m.equivalent) for m in matches])
        assert [(m.entry_id, m.equivalent) for m in matches] == (
            [] if expected is None else [(expected, equivalent)]
        )
