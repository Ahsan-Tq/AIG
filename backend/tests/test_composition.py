import json
import sqlite3
from contextlib import closing

import pytest
from pydantic import ValidationError

from backend.store import Store
from backend.scenarios import Plan, Scenario, construct, interpret
from backend.tests.render_fixtures import SCHOOL, ordinary
from backend.tests.test_scenarios import SPACE, client, generate, plan


def hallway(**changes):
    fields = json.loads(ordinary()[SCHOOL])
    fields.update(changes)
    return json.dumps(fields)


@pytest.mark.parametrize("prompt,raw", ordinary().items())
def test_ordinary_world_round_trip(tmp_path, prompt, raw):
    path = tmp_path / "library.db"
    api, model = client(path, raw, missing=["TAVILY_API_KEY"])
    events = generate(api, prompt)
    assert events[-1]["stage"] == "complete"
    assert model.await_count == 1
    snapshot = events[-1]["scenario"]
    world = Scenario.model_validate(snapshot["world"])
    assert world.version == 3 and world.plan.setting in prompt and world.plan.features
    assert world.plan.objective is None and world.objective_target_id is None
    assert construct(interpret(raw, prompt), world.seed) == world
    assert len(world.objects) == sum(world.plan.counts().values())
    assert len(set(o.id for o in world.objects)) == len(world.objects)
    if prompt == SCHOOL:
        assert world.plan.role == "student"
        assert world.plan.objects["locker"].material == "metal"
        assert {o.sprite for o in world.objects} == {"prop.storage", "prop.doorway"}
        assert len(world.geography.rooms) == 4
        assert all(abs(o.position.y - world.plan.height//2) == 1
                   for o in world.objects if o.kind == "locker")
        assert all(rule.interaction == "inspect" for rule in world.rules)
        assert world.agent.position.y == world.plan.height//2
    reopened, never = client(path, missing=["LLM_API_KEY"])
    assert reopened.get("/api/scenarios/1").json() == snapshot
    assert reopened.get("/api/knowledge").json()["count"] == 0
    never.assert_not_awaited()


def test_mixed_preset_and_novel_inspect_target():
    prompt = "In a forest. Inspect the brass sundial."
    raw = plan("forest", condition="clear", resources={"health": 80},
               objects={"tree": 3, "sundial": {"name": "Brass sundial", "type": "prop"}},
               objective=dict(text="Inspect the brass sundial", target="sundial", action="inspect"))
    world = construct(interpret(raw, prompt), 5432)
    assert world.objective_target_id == "sundial_1"
    rule = next(r for r in world.rules if r.object_id == world.objective_target_id)
    assert (rule.interaction, rule.consequence) == ("inspect", "show_attributes")


@pytest.mark.parametrize("changes", [
    dict(site={"enclosure": "indoor", "surface": "asphalt"}),
    dict(setting="airport"), dict(layout="maze"), dict(condition="gravity"),
    dict(objects={"locker": 3}),
    dict(objects={"locker": dict(name="Locker", type="storage", count=True)}),
    dict(objects={"locker": dict(name="Locker", type="storage", count=20)}, width=8),
    dict(objects={"locker": dict(name="Locker", type="storage", interaction="unlock")}),
    dict(objects={"locker": dict(name="Locker", type="storage", interaction="rest")}),
    dict(objects={"locker": dict(name="Locker", type="storage", sprite="http://invalid")}),
    dict(objects={"locker": dict(name="Locker", type="storage", color="url(invalid)")}),
    dict(objects={"locker": dict(name="Locker", type="storage", material="glowing")}),
    dict(objects={"locker": dict(name="Locker", type="time_machine")}),
    dict(objects={"locker": dict(name="<script>", type="prop")}),
    dict(objects={"../locker": dict(name="Locker", type="prop")}),
    dict(objects={"exit": dict(name="Locker", type="storage")}),
    dict(objective=dict(text="lockers", target="locker", action="inspect")),
])
def test_reject_invalid_compositions(changes):
    with pytest.raises(ValueError):
        interpret(hallway(**changes), SCHOOL)


def test_single_correction_and_no_save_on_unsupported_behavior(tmp_path):
    bad = hallway(objects={"classroom": dict(name="Classroom", type="doorway", interaction="teleport")})
    api, model = client(tmp_path / "db", bad, hallway(), '{"unsupported":true}')
    events = generate(api, SCHOOL)
    assert events[-1]["stage"] == "complete"
    assert model.await_count == 2
    assert "correcting" in [e["stage"] for e in events]
    events = generate(api, "Run an autonomous crowd simulation at a station.")
    assert events[-1]["stage"] == "error" and "static" in events[-1]["message"]
    assert len(api.get("/api/scenarios").json()) == 1
    assert model.await_count == 2  # Known live mechanics fail before spending quota.


def test_empty_unknown_site_and_long_axis():
    prompt = "In an empty moonstone gallery. My objective is to explore."
    raw = hallway(setting="moonstone gallery", width=8, height=20, objects={})
    assert not construct(interpret(raw, prompt), 20).objects
    vertical = construct(interpret(hallway(width=8, height=20, setting="hallway",
                                           objects={"locker": {"name": "Locker", "type": "storage", "count": 6}}),
                                   "In a hallway with lockers"), 20)
    assert all(o.position.x in (1, 6) for o in vertical.objects)


@pytest.mark.parametrize("fault", ["aisle", "asset", "rule", "version"])
def test_tampered_snapshot(fault):
    raw = construct(interpret(hallway(), SCHOOL), 101).model_dump()
    if fault == "aisle":
        raw["objects"][0]["position"] = {"x": 2, "y": 3}
    elif fault == "asset":
        raw["objects"][0]["sprite"] = "prop.vehicle"
    elif fault == "rule":
        raw["rules"][0]["consequence"] = "teleport"
    else:
        raw["version"] = 1
    with pytest.raises(ValidationError):
        Scenario.model_validate(raw)


def test_v1_and_v2_share_database_without_rewriting_v1(tmp_path):
    path = tmp_path / "db"
    store = Store(path)
    old = store.save_scenario(SPACE, construct(Plan.model_validate_json(plan()), 1))
    assert old["world"]["version"] == 1 and "site" not in old["world"]["plan"]
    with closing(sqlite3.connect(path)) as db:
        query = "SELECT specification FROM scenarios WHERE id=1"
        before = db.execute(query).fetchone()
        new = store.save_scenario(SCHOOL, construct(Plan.model_validate_json(hallway()), 2))
        assert new["world"]["version"] == 2 and "geography" not in new["world"]
        assert {o["position"]["y"] for o in new["world"]["objects"]} == {1, 6}
        reopened, never = client(path, missing=["LLM_API_KEY"])
        assert reopened.get("/api/scenarios/1").json() == old
        assert reopened.get("/api/scenarios/2").json() == new
        assert db.execute(query).fetchone() == before
        never.assert_not_awaited()
