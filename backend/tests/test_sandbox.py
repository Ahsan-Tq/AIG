from concurrent.futures import ThreadPoolExecutor
from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from backend import agent, habitat
from backend.main import create_app
from backend.sandbox import Command, advance, snapshot
from backend.store import Store


def run(seed, skills):
    world = habitat.generate(seed)
    agent.observe(world)
    events = []
    for _ in range(120):
        event = advance(world, skills)
        assert str(world["cell"]) not in world["objects"]
        assert habitat.distance(event["origin"], world["cell"]) <= 1
        assert 0 <= world["energy"] <= 100 and world["shards"] >= 0
        events.append(event)
    return events, world


def test_reproducible_exploration_and_learning():
    skills = {}
    events, world = run(42, skills)
    assert (events, world) == run(42, {})
    assert world["objects"] != habitat.generate(7)["objects"]
    assert len(world["areas"]) == 5 and len(world["seen"]) > 100
    assert world["beacons"] > 0
    assert skills["fungus"]["energy"] < 0 < skills["spring"]["energy"]
    assert any(e["outcome"].startswith("Forge failed") for e in events)
    assert any(e["outcome"].startswith("Fungus") for e in events)
    repeat, _ = run(42, skills)
    assert all(not e["outcome"].startswith(("Forge failed", "Fungus")) for e in repeat)


def test_astar_detour_collision_and_rest():
    assert agent.route(0, {2}, {0, 2, 13, 14, 15}) == [13, 14, 15, 2]
    assert agent.route(12, {13}, {12, 13}) is None
    world = habitat.generate(5)
    world["objects"]["85"] = "rock"
    with pytest.raises(ValueError):
        habitat.apply(world, {"next": 85, "action": "Move"})
    world["energy"] = 0
    agent.observe(world)
    assert advance(world, {})["choice"]["action"] == "Idle"
    assert world["energy"] == 5


def test_partial_perception_and_consequences():
    world = habitat.generate(42)
    agent.observe(world)
    assert len(world["seen"]) == 25
    before = agent.evaluate(world, {}, {})
    world["objects"]["1"] = "spring"
    assert before == agent.evaluate(world, {}, {})
    for kind, energy, shards, beacons in [
        ("forge", 78, 0, 0), ("crystal", 76, 1, 0), ("forge", 74, 0, 1),
        ("fungus", 54, 0, 1), ("bloom", 75, 0, 1), ("spring", 100, 0, 1)
    ]:
        world["objects"]["85"] = kind
        habitat.apply(world, {"action": "Try", "next": 85})
        assert (world["energy"], world["shards"], world["beacons"]) == (energy, shards, beacons)


def test_persistence_retention_and_isolation(tmp_path):
    store = Store(tmp_path / "test.db")
    first = state = snapshot(store)
    for _ in range(40):
        selected = state["decision"]["options"][0]
        state = snapshot(store, Command(op="step", revision=state["revision"]))
        assert state["world"]["last"]["choice"] == selected
    assert state["trials"] > 0
    reopened = Store(store.path)
    assert snapshot(reopened) == state
    reset = snapshot(reopened, Command(op="reset", revision=state["revision"]))
    assert reset["world"] == first["world"]
    assert reset["decision"]["memories"] and reset["decision"] != first["decision"]
    assert reset["trials"] == state["trials"]
    with closing(store.connect()) as db:
        assert db.execute("SELECT count(*) FROM episodes").fetchone()[0] == 42
    empty = snapshot(store, Command(op="forget", revision=reset["revision"]))
    assert empty["decision"] == first["decision"] and not empty["trials"]
    assert len(empty["recent"]) == 1
    assert store.library()["count"] == 0
    assert not store.graph_delta(0)[0]


def test_api_edits_stale_commands_and_semantic_lookup(tmp_path):
    path = tmp_path / "test.db"
    store = Store(path)
    with closing(store.connect()) as db, db:
        store._node(db, "Crystal")
    app = create_app(path, (None, None, ["LLM_API_KEY"]), encoder=lambda texts: [])
    api = TestClient(app)
    url = "/api/sandbox"
    state = api.get(url).json()
    assert state["decision"]["references"][0]["name"] == "Crystal"
    command = dict(op="edit", revision=1, kind="rock", cell=84)
    assert api.post(url, json=command).status_code == 422
    command["cell"] = 85
    edited = api.post(url, json=command).json()
    assert edited["world"]["known"]["85"] == "rock"
    assert api.post(url, json=command).status_code == 409
    removed = api.post(url, json=dict(command, kind="remove", revision=2)).json()
    assert "85" not in removed["world"]["objects"]
    assert api.post(url, json=dict(command, revision=3, cell=169)).status_code == 422
    assert api.post(url, json=dict(op="reset", revision=3, seed=7, retain=False)).json()["world"]["seed"] == 7


def test_two_clients_cannot_double_step(tmp_path):
    store = Store(tmp_path / "test.db")
    snapshot(store)
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: snapshot(store, Command(op="step", revision=1)), range(2)))
    assert results.count(None) == 1
    assert snapshot(store)["world"]["tick"] == 1


def test_full_energy_does_not_reward_repeated_refills():
    world = habitat.generate(42)
    world.update(energy=100, seen=list(range(169)), known={"85": "spring"},
                 visits={str(i): 2 for i in range(169)})
    decision = agent.evaluate(world, {"spring": dict(count=3, energy=24, shards=0, beacons=0)}, {})
    assert decision["options"][0]["action"] == "Idle"


def test_retrieved_research_keeps_its_original_citation(tmp_path):
    from backend.graph import index_local
    from backend.store import Source

    store = Store(tmp_path / "db")
    store.save("What is a crystal?", "See crystal [3].",
               {3: Source("Guide", "https://example.com", "Crystal: a guide.")})
    index_local(store)
    before = store.graph_delta(0)
    first = snapshot(store)
    reference, = first["decision"]["references"]
    assert reference["source"] == dict(id=1, number=3, question="What is a crystal?")
    assert len(first["recent"][0]["observed"]) == 25
    snapshot(store, Command(revision=1, op="forget"))
    assert store.graph_delta(0) == before and store.library()["count"] == 1
