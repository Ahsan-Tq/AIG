from contextlib import closing

from fastapi.testclient import TestClient
import pytest

from backend.graph import KnowledgeGraph, index_local
from backend.main import create_app
from backend.semantic import Memory
from backend.store import Store, Source
from backend.taxonomy import DOMAINS, classify


def add(store, text):
    record = store.save(text, "Saved [1].", {1: Source("Fixture", "https://example.org", text)})
    assert index_local(store)["matches"] == 1
    return record


@pytest.fixture
def store(tmp_path):
    return Store(tmp_path / "memory.sqlite3")


def test_empty_organization_is_not_knowledge(store):
    api = TestClient(create_app(store.path, (None, None, []), encoder=lambda _: []))
    data = api.get("/api/graph/hierarchy").json()
    assert data["relation"] == "belongs_to"
    assert [root["name"] for root in data["roots"]] == list(DOMAINS)
    assert all(not r["children"] and not r["concepts"] for r in data["roots"])
    assert not api.get("/api/graph").json()["nodes"]
    assert not store.has_entries()


@pytest.mark.parametrize("name,domain", [
    ("Paper Clip", 7), ("Triangle", 2), ("Roman Empire", 3), ("Heart", 6),
    ("Neural Network", 1), ("Quantum Mechanics", 0), ("Music", 4), ("Bank", 5),
])
def test_unrelated_topics(name, domain):
    assert any(p[0] == DOMAINS[domain] for p in classify(name, "uses", "Material", False)[0])


def test_growth_fanout_and_restart(store):
    add(store, "A quantum computer uses qubits.")
    add(store, "Quantum computers use qubits.")
    add(store, "A thimble is a sewing accessory.")
    graph = KnowledgeGraph(store).overview()
    roots = store.hierarchy()
    assert roots[0]["concepts"] == roots[1]["concepts"] == [1, 2]
    assert roots[1]["children"][0]["children"][0]["name"] == "Quantum Computing"
    assert roots[7]["children"][0]["children"][0]["name"] == "Sewing Accessory"
    assert len(store.concept_evidence(1)) == 2
    assert len(graph["edges"]) == 2
    assert Store(store.path).hierarchy() == roots
    assert index_local(store)["scanned"] == 0


def test_dynamic_deep_category_and_negation():
    paths, _ = classify("Label X", "is a", "Luxury Fashion Brand", False)
    assert (DOMAINS[4], "Fashion", "Fashion Brands", "Luxury Fashion Brand") in paths
    assert any(p[0] == DOMAINS[5] for p in paths)
    negative, _ = classify("Label X", "is a", "Luxury Fashion Brand", True)
    assert all(p[-1] != "Luxury Fashion Brand" for p in negative)


def test_prior_graph_upgrades_once(store):
    entry = add(store, "Earth orbits the Sun.")
    before = store.concept_evidence(1)
    with closing(store.connect()) as db:
        db.executescript("DROP TABLE belongs_to; DROP TABLE categories;")
    upgraded = Store(store.path)
    assert upgraded.hierarchy()[0]["concepts"] == [1, 2]
    assert upgraded.get(1) == entry and upgraded.concept_evidence(1) == before
    assert Store(store.path).hierarchy() == upgraded.hierarchy()
    assert len(list((store.path.parent / "backups").glob("*.sqlite3"))) == 1


def test_rerank_keeps_global_best_and_raw_score(store):
    for text in ["Earth orbits the Sun.", "Stars emit light.", "Mars orbits the Sun.",
                 "A spoon is a kitchen utensil."]:
        add(store, text)
    memory = Memory(store, .6, encoder=lambda texts: [[1, 0] for _ in texts])
    memory.backfill()
    matches = memory.rank("Which planets orbit a star?")
    assert [m.entry_id for m in matches] == [3, 2, 4]
    assert all(m.score == 1 and not m.equivalent for m in matches)


def test_partial_word_does_not_boost_category(store):
    add(store, "Earth orbits the Sun.")
    add(store, "A spoon is a kitchen utensil.")
    memory = Memory(store, .6, encoder=lambda texts: [[1, 0] for _ in texts])
    memory.backfill()
    assert [m.entry_id for m in memory.rank("Sunday plans")] == [2, 1]
    assert [m.entry_id for m in memory.rank("Sun facts")] == [1, 2]


def test_specific_branch_suppresses_repeated_parent_listing(store):
    add(store, "A black hole is a region of space.")
    add(store, "Black holes are invisible.")
    astronomy = store.hierarchy()[0]["children"][0]
    assert 1 in astronomy["concepts"] and 1 not in astronomy["direct"]
    assert astronomy["children"][0]["direct"] == [1]
