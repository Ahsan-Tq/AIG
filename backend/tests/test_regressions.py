"""Regressions found in the pre-submission review."""
import json
import sqlite3
from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from backend import semantic
from backend.chamber import retrieve
from backend.main import create_app
from backend.store import Source, Store, question_key
from backend.tests.test_experiments import Model

CONFIRM = {"confirmation": "RESET AIG MEMORY"}


def encoder(texts):
    return [[1, 0] for _ in texts]


def upgraded(path):
    """A database that has lived through the retired versions."""
    store = Store(path)
    store.save("What is a star?", "A star emits light [1].", {1: Source("Star", "https://example.org", "A star emits light.")})
    with closing(sqlite3.connect(path)) as db:
        db.executescript("""
            CREATE TABLE legacy_concepts(id INTEGER PRIMARY KEY, name TEXT);
            CREATE TABLE legacy_relationships(id INTEGER PRIMARY KEY, subject INTEGER REFERENCES legacy_concepts(id));
            CREATE TABLE legacy_relationship_evidence(relationship_id INTEGER REFERENCES legacy_relationships(id),
                entry_id INTEGER, number INTEGER, FOREIGN KEY(entry_id,number) REFERENCES sources(entry_id,number));
            CREATE TABLE episodes(revision INTEGER PRIMARY KEY, snapshot TEXT);
            INSERT INTO legacy_concepts VALUES (1,'Star');
            INSERT INTO legacy_relationships VALUES (1,1);
            INSERT INTO legacy_relationship_evidence VALUES (1,1,1);
            INSERT INTO episodes VALUES (1,'old');
        """)
    return store


def test_reset_clears_an_upgraded_database(tmp_path):
    path = tmp_path / "db.sqlite3"
    upgraded(path)
    client = TestClient(create_app(path, (None, None, []), encoder=encoder))
    result = client.post("/api/memory/reset", json=CONFIRM)
    assert result.status_code == 200
    with closing(sqlite3.connect(path)) as db:
        for table in ("entries", "sources", "legacy_concepts", "legacy_relationships",
                      "legacy_relationship_evidence", "episodes"):
            assert db.execute("SELECT count(*) FROM " + table).fetchone()[0] == 0, table
    assert Store(tmp_path / "backups" / result.json()["backup"]).get(1)


def test_failed_reset_keeps_data_and_leaves_no_backup(tmp_path):
    path = tmp_path / "db.sqlite3"
    upgraded(path)
    with closing(sqlite3.connect(path)) as db:
        db.executescript("""CREATE TABLE unknown(entry INTEGER REFERENCES entries(id));
                            INSERT INTO unknown VALUES (1);""")
    client = TestClient(create_app(path, (None, None, []), encoder=encoder))
    assert client.post("/api/memory/reset", json=CONFIRM).status_code == 503
    assert client.get("/api/knowledge").json()["count"] == 1
    assert not list((tmp_path / "backups").glob("*memory-reset*"))


@pytest.mark.parametrize("left,right,same", [
    ("What is 5?", "What is 5!", False), ("What is 5!", "what is  5!?", True),
    ("Define n!", "Define n", False), ("What is JSON?!", "what is json", True),
    ("Black holes!!", "black holes", True), ("What is C#?", "What is C?", False),
    ("Can I?", "can i!", True), ("???", "???", True),
])
def test_question_keys_keep_factorials(left, right, same):
    assert (question_key(left) == question_key(right)) is same


def test_recall_matches_subject_words_only(tmp_path):
    store = Store(tmp_path / "db")
    store.chamber_schema()
    cat = store.chamber_save("e", None, "Pets", "testimony", "My cat is called Miso", "USER_TAUGHT", {})
    ship = store.chamber_save("e", None, "Spacecraft", "Wait", "Simulated action: Wait.", "EXPERIMENTAL", {})
    assert not store.chamber_recall("what is a star") and not store.chamber_recall("how hot is the sun")
    assert [r["id"] for r in store.chamber_recall("Tell me about my cats")] == [cat]
    assert [r["id"] for r in store.chamber_recall("which pet?")] == [cat]
    assert list(retrieve(store, None, "")) == [f"E{ship}", f"E{cat}"]


def test_failed_search_keeps_the_research_allowance(tmp_path):
    class Search:
        results = []
        async def search(self, q):
            return self.results
    class Agent(Model):
        async def explain(self, q, sources, **kw):
            return "Supported statement [1]."
    search = Search()
    client = TestClient(create_app(tmp_path / "db", (search, Agent(), []), encoder=encoder))
    key = "/api/experiments/" + client.post("/api/experiments").json()["id"]
    def research():
        return client.post(key + "/turn", json={"kind": "research", "text": "What causes tides?"})
    assert "No usable web sources" in json.dumps(research().json()["events"])
    search.results = [Source("Tides", "https://example.org", "Evidence.")]
    assert "Saved to knowledge" in json.dumps(research().json()["events"])
    assert research().status_code == 409


def test_other_websites_cannot_write(tmp_path):
    client = TestClient(create_app(tmp_path / "db", (None, None, []), encoder=encoder))
    for path in ("/api/experiments", "/api/graph/local", "/api/graph/backfill"):
        assert client.post(path, headers={"Origin": "https://evil.example"}).status_code == 403
        assert client.post(path, headers={"Origin": "null"}).status_code == 403
        for origin in ("http://127.0.0.1:8010", "http://localhost:5173", "http://testserver"):
            assert client.post(path, headers={"Origin": origin}).status_code == 200
        assert client.post(path).status_code == 200


def test_extreme_ids_and_text_never_crash(tmp_path):
    client = TestClient(create_app(tmp_path / "db", (None, None, ["LLM_API_KEY"]), encoder=encoder))
    big = "9" * 20
    for path in ("knowledge/", "chamber/memory/", "graph/concepts/"):
        assert client.get("/api/" + path + big).status_code == 422
    assert client.post("/api/graph/local?entry_id=" + big).status_code == 422
    assert client.post("/api/graph/backfill?entry_id=" + big).status_code == 422
    broken = client.post("/api/research", content=b'{"question":"\\ud800 star"}', headers={"Content-Type": "application/json"})
    assert broken.status_code == 422


def test_partial_model_download_counts_as_unavailable(monkeypatch):
    import sys, types
    def broken(*args, **kwargs):
        raise AttributeError("incomplete cache")
    monkeypatch.setitem(sys.modules, "sentence_transformers", types.SimpleNamespace(SentenceTransformer=broken))
    semantic._model.cache_clear()
    with pytest.raises(semantic.EmbeddingUnavailable):
        semantic.encode(["text"])
