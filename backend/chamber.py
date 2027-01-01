"""Conversation and experimental memory helpers."""
import json
from pydantic import BaseModel, Field
from .semantic import EmbeddingUnavailable


class Reply(BaseModel):
    speech: str = Field(min_length=1, max_length=700)
    memories: list[str] = Field(default_factory=list, max_length=8)


def parse_reply(raw):
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError("Expected a reply object.")
    return Reply.model_validate({k: v for k, v in data.items() if v is not None})


def retrieve(store, memory, query):
    if not query.strip():
        # A new conversation has no subject yet. Offer the latest experiences.
        return {"E"+str(row["id"]):row["source"]+" "+row["finding"] for row in store.chamber_recent()}
    refs={}
    for row in store.chamber_recall(query):
        refs["E"+str(row["id"])]=row["source"]+" "+row["finding"]
    for concept in store.chamber_concepts(query):
        support=(store.topic_sources(concept["id"]) or store.concept_evidence(concept["id"]))
        if support:
            refs["C"+str(concept["id"])]=concept["name"]+" — "+support[0]["excerpt"][:240]
    if query and memory:
        try:matches=memory.rank(query)
        except EmbeddingUnavailable:matches=[]
        for m in matches[:3]:
            entry=store.get(m.entry_id)
            refs["R"+str(m.entry_id)]=entry["question"]+" — "+entry["answer"][:280]+" Evidence: "+"; ".join(src["excerpt"][:140] for src in entry["sources"][:2])
    return refs
