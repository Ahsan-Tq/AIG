from contextlib import closing
from unittest.mock import AsyncMock, Mock
import json

from fastapi.testclient import TestClient

from backend.graph import KnowledgeGraph, index_local
from backend.main import create_app
from backend.providers import Explanation
from backend.store import Store, Source


NAME = "Polo Ralph Lauren"
TEXT = "Polo Ralph Lauren is a lifestyle brand that focuses on traditional clothing unaffected by trends."


def source(excerpt=TEXT, original=None):
    return Source("Retailer", "https://example.org/shop", excerpt, original)


def client(store, search=None, model=None):
    return TestClient(create_app(store.path, (search, model, []),
                                 encoder=lambda texts: [[1, 0] for _ in texts]))


def test_rescan_old_miss_and_persist_without_merging_names(tmp_path):
    store = Store(tmp_path / "db.sqlite3")
    store.save("what is polo raulph lauren", NAME + " is a fashion brand [5].", {5: source()})
    store.save("Who is Raulph Lauren?", "Raulph Lauren is a manager [1].",
               {1: source("# Raulph Lauren\nCurrent role: Project Manager")})
    with closing(store.connect()) as db, db:
        db.execute("INSERT INTO local_graph_reviews VALUES (1)")
    api = client(store)
    assert api.get("/api/graph/status").json()[1]["status"] == "pending"
    assert api.post("/api/graph/local").json()["matches"] == 1
    graph = api.get("/api/graph").json()
    ids = {n["name"]: n["id"] for n in graph["nodes"]}
    assert ids[NAME] != ids["Raulph Lauren"]
    assert graph["edges"][0]["object"] == ids["Lifestyle Brand"]
    assert store.concept_evidence(ids[NAME])[0]["number"] == 5
    level = store.hierarchy()
    for label in ["Culture & Arts", "Fashion", "Fashion Brands"]:
        branch = next(b for b in level if b["name"] == label)
        level = branch["children"]
    assert ids[NAME] in branch["concepts"]
    assert api.post("/api/graph/local?entry_id=1").is_success
    assert len(store.topic_sources(ids[NAME])) == 1
    reopened = Store(store.path)
    assert KnowledgeGraph(reopened).overview() == graph
    assert reopened.hierarchy() == store.hierarchy()
    assert index_local(reopened)["scanned"] == 0


def test_new_research_and_refresh_update_running_graph(tmp_path):
    store = Store(tmp_path / "db.sqlite3")
    search = Mock(search=AsyncMock(return_value=[source()]))
    model = Mock(explain=AsyncMock(return_value=Explanation(NAME + " is a fashion brand [1].", [])))
    api = client(store, search, model)
    for force in [False, False, True]:
        request = {"question": "What is Polo Ralph Lauren?", "force_research": force}
        events = [json.loads(line) for line in api.post("/api/research", json=request).iter_lines()]
        assert events[-1]["stage"] == "complete"
        graph = api.get("/api/graph").json()
        assert len(graph["nodes"]) == 2 and len(graph["edges"]) == 1
    assert search.search.await_count == 2
    assert len(store.concept_evidence(1)) == len(store.topic_sources(1)) == 2
    assert store.library()["count"] == 2


def test_mentions_are_not_claims_and_keep_original_lineage(tmp_path):
    store = Store(tmp_path / "db.sqlite3")
    excerpt = "Pencil sharpeners: a brief illustrated guide."
    store.save("What are pencil sharpeners?", "See guide [4].", {4: source(excerpt)})
    store.save("Define pencil sharpeners", "Another view [2].", {2: source(excerpt, (1, 4))})
    api = client(store)
    api.post("/api/graph/local")
    graph = api.get("/api/graph").json()
    assert not graph["edges"] and len(graph["nodes"]) == 1
    details = api.get("/api/graph/concepts/1").json()
    mention, = details["mentions"]
    assert (mention["entry_id"], mention["number"]) == (1, 4)
    assert details["neighbors"] == []
    assert store.hierarchy()[7]["concepts"] == [1]


def test_unsupported_topic_stays_visible_for_retry(tmp_path):
    store = Store(tmp_path / "db.sqlite3")
    store.save("What is ExampleCorp?", "ExampleCorp is a brand [1].",
               {1: source("Another company has an unrelated name.")})
    api = client(store)
    assert api.post("/api/graph/local?entry_id=999").status_code == 404
    for _ in range(2):
        api.post("/api/graph/local?entry_id=1")
        assert api.get("/api/graph/status").json()[0]["status"] == "unresolved"
        assert api.get("/api/graph").json()["nodes"] == []


def test_clipped_and_negated_definitions_never_gain_positive_edges(tmp_path):
    store = Store(tmp_path / "db.sqlite3")
    for excerpt in [TEXT[:-1], "A comet is not a star that produces light.",
                    "This label is a brand that might be fictitious."]:
        store.save("Q", "A [1]", {1: source(excerpt)})
    index_local(store)
    assert not KnowledgeGraph(store).overview()["edges"]


def test_unrelated_claim_does_not_mark_missing_subject_indexed(tmp_path):
    store = Store(tmp_path / "db.sqlite3")
    store.save("What is ExampleCorp?", "ExampleCorp is a brand [1].",
               {1: source("Earth orbits the Sun.")})
    index_local(store)
    status, = store.sync_status()
    assert status["concept"] is None and status["status"] == "claims"
    assert {n["name"] for n in KnowledgeGraph(store).overview()["nodes"]} == {"Earth", "Sun"}


def test_literal_and_person_questions_reuse_a_verified_name(tmp_path):
    store = Store(tmp_path / "db.sqlite3")
    for question in ["Ada Lovelace", "Who was Ada Lovelace?"]:
        store.save(question, "Read about Ada Lovelace [1].", {1: source("Biography of Ada Lovelace.")})
    index_local(store)
    assert [row["concept"] for row in store.sync_status()] == [1, 1]
    assert len(store.topic_sources(1)) == 2
    assert not KnowledgeGraph(store).overview()["edges"]
