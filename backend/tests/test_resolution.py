"""Graph upgrades use disposable SQLite files, never the application database."""
import sqlite3
from contextlib import closing
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from backend.entities import resolve
from backend.graph import KnowledgeGraph, index_local, validate
from backend.main import create_app
from backend.semantic import EmbeddingUnavailable
from backend.store import Source, Store


@pytest.mark.parametrize("a,b,display", [
    ("**A black hole**", "BLACK   HOLES", "Black Hole"),
    ("the regions in space", "Region of space", "Region of Space"),
    ("Galaxies", "a galaxy", "Galaxy"),
    ("The CPUs", "central processing unit", "Central Processing Unit"),
    ("AI", "Artificial Intelligence", "Artificial Intelligence"),
    ("a Neural Network", "neural networks", "Neural Network"),
])
def test_resolution(a, b, display):
    assert resolve(a)[:2] == resolve(b)[:2] == (display.casefold(), display)


@pytest.mark.parametrize("a,b", [
    ("Mars", "Mar"), ("Gas", "Ga"), ("C++", "C#"), ("Black Hole", "White Hole"),
    ("Neural Network", "Network"), ("Small Area of Space", "Region of Space"),
])
def test_keep_different_entities(a, b):
    assert resolve(a)[0] != resolve(b)[0]


@pytest.mark.parametrize("obj,ending", [
    ("a region of", "."), ("a thing", "."), ("unknown", "."), ("an event that", "."),
    ("a black hol", ""), ("a black hol-", "."), ("a large particle is hot", "."),
    ("the black holes", "."), ("a star which", "."), ("possibly invisible", "."),
])
def test_reject_weak_or_self_referential_endpoints(obj, ending):
    item = dict(subject="A black hole", predicate="is", object=obj, source=1)
    assert validate(item, {1: ((1, 1), f"A black hole is {obj}{ending}")}) is None


def save(store, text):
    return store.save(text, "Sourced [1].", {1: Source("Test", "https://example.org", text)})


def test_new_claims_keep_aliases_kinds_and_unique_quotes(tmp_path):
    store = Store(tmp_path / "new.db")
    save(store, "AI uses algorithms. Artificial intelligence uses algorithms. "
                "Earth is spherical. Earth causes eclipses.")
    assert index_local(store)["matches"] == 4
    graph = KnowledgeGraph(Store(store.path))
    data = graph.overview()
    assert len(data["edges"]) == 3
    assert {n["kind"] for n in data["nodes"]} == {"property", "concept", "entity", "event"}
    ai = next(n for n in data["nodes"] if n["name"] == "Artificial Intelligence")
    info = graph.neighborhood(ai["id"], 1, "both")
    assert info["aliases"] == ["AI", "Artificial intelligence"]
    assert {s["quote"] for s in info["evidence"]} == {"AI uses algorithms", "Artificial intelligence uses algorithms"}
    assert any(e["predicate"] == "has property" for e in data["edges"])


def test_identical_vectors_are_only_suggestions(tmp_path):
    store = Store(tmp_path / "compare.db")
    save(store, "Black holes attract light. Stars emit light. Earth is spherical.")
    index_local(store)
    encoder = Mock(side_effect=lambda texts: [[3, 4]] * len(texts))
    api = TestClient(create_app(store.path, (None, None, []), encoder=encoder))
    before = api.get("/api/graph").json()
    encoder.reset_mock()
    for _ in range(2):
        result = api.get("/api/graph/concepts/1/similar").json()
        assert {r["name"] for r in result} == {"Star", "Light"}
        assert all(r["score"] == 1 for r in result)
    encoder.assert_called_once()
    assert api.get("/api/graph/concepts/999/similar").status_code == 404
    assert api.get("/api/graph").json() == before
    encoder.side_effect = EmbeddingUnavailable()
    offline = TestClient(create_app(store.path, (None, None, []), encoder=encoder))
    assert offline.get("/api/graph/concepts/1/similar").status_code == 503
    assert offline.get("/api/graph").json() == before


@pytest.fixture
def legacy(tmp_path):
    path = tmp_path / "legacy.sqlite3"
    with closing(sqlite3.connect(path)) as db:
        db.executescript("""
            CREATE TABLE entries(id INTEGER PRIMARY KEY, question TEXT, answer TEXT, created_at TEXT);
            CREATE TABLE sources(entry_id INTEGER, number INTEGER, title TEXT, url TEXT, excerpt TEXT,
                                 PRIMARY KEY(entry_id,number));
            CREATE TABLE concepts(id INTEGER PRIMARY KEY, canonical TEXT UNIQUE, name TEXT);
            CREATE TABLE relationships(id INTEGER PRIMARY KEY, subject INTEGER REFERENCES concepts,
                predicate TEXT, object INTEGER REFERENCES concepts, negated INTEGER);
            CREATE TABLE relationship_evidence(relationship_id INTEGER REFERENCES relationships,
                entry_id INTEGER, number INTEGER, quote TEXT,
                FOREIGN KEY(entry_id,number) REFERENCES sources(entry_id,number));
            INSERT INTO concepts VALUES (1,'a black hole','A black hole'),(2,'black holes','Black holes'),
                                        (3,'light','light');
            INSERT INTO relationships VALUES (1,1,'traps',3,0),(2,2,'traps',3,0),
                                             (3,2,'traps',3,1),(4,1,'is',2,0);
            INSERT INTO entries VALUES (1,'Q','Answer [1] [2] [3] [4].','2026-01-01');
        """)
        for n, quote in enumerate(["A black hole traps light", "Black holes trap light",
                                   "Black holes do not trap light", "A black hole is black holes"], 1):
            db.execute("INSERT INTO sources VALUES (1,?,'T','https://example.org',?)", (n, quote + "."))
            db.execute("INSERT INTO relationship_evidence VALUES (?,1,?,?)", (n, n, quote))
        db.commit()
    return path


def dump(path):
    with closing(sqlite3.connect(path)) as db:
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        return list(db.iterdump())


def test_upgrade_and_repeat_startup(legacy):
    original = dump(legacy)
    store = Store(legacy)
    graph = KnowledgeGraph(store)
    data = graph.overview()
    assert len(data["nodes"]) == len(data["edges"]) == 2
    positive, negative = data["edges"]
    assert positive["conflicts"] == [negative["id"]] and negative["negated"]
    assert all(edge["subject"] != edge["object"] for edge in data["edges"])
    assert store.aliases(1) == ["A black hole", "Black holes"]
    assert [(s["relationship_id"], s["number"]) for s in store.concept_evidence(1)] == [(1, 1), (1, 2), (2, 3)]
    with closing(store.connect()) as db:
        assert db.execute("SELECT count(*) FROM legacy_relationship_evidence").fetchone()[0] == 4
    assert len(store.recall("Q")["sources"]) == 4
    migrated = dump(legacy)
    assert KnowledgeGraph(Store(legacy)).overview() == data
    assert dump(legacy) == migrated
    backup, = (legacy.parent / "backups").glob("*.sqlite3")
    assert dump(backup) == original


@pytest.mark.parametrize("step", ["_backup", "_consolidate"])
def test_failure_does_not_change_original(legacy, monkeypatch, step):
    original = dump(legacy)
    monkeypatch.setattr(Store, step, Mock(side_effect=OSError("disk full")))
    with pytest.raises(OSError):
        Store(legacy)
    assert dump(legacy) == original

def test_archive_truncated_decimal_but_keep_explicit_property(legacy):
    with closing(sqlite3.connect(legacy)) as db:
        db.executescript("""
            INSERT INTO concepts VALUES (4,'neptune','Neptune'), (5,'2','2');
            INSERT INTO relationships VALUES (5,4,'is',5,0);
            INSERT INTO sources VALUES (1,5,'Test','https://example.org','Neptune is 2.7 billion miles away.');
            INSERT INTO relationship_evidence VALUES (5,1,5,'Neptune is 2');
        """)
    store = Store(legacy)
    with closing(store.connect()) as db:
        assert db.execute("SELECT quote FROM legacy_relationship_evidence WHERE relationship_id=5").fetchone()[0] == "Neptune is 2"
        assert not db.execute("SELECT * FROM relationship_evidence WHERE number=5").fetchall()
    save(store, "Neptune is 2.7 billion miles away. Neptune is extremely cold.")
    index_local(store)
    nodes = {n["name"]: n["kind"] for n in KnowledgeGraph(store).overview()["nodes"]}
    assert "2" not in nodes
    assert nodes["Extremely Cold"] == "property"
