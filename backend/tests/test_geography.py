"""Verify map geometry independently of the LLM response, using temporary saves."""
import json

import pytest
from pydantic import ValidationError

from backend.scenarios import FeatureError, Scenario, construct, interpret
from backend.tests.render_fixtures import BRIDGE, GARDENER, ORBIT, SCIENTIST, refined
from backend.tests.test_scenarios import client, generate, plan

SCHOOL = next(p for p in refined() if "hallway" in p)


def world(prompt, seed=31):
    return construct(interpret(refined()[prompt], prompt), seed)


@pytest.mark.parametrize("prompt,raw", refined().items())
def test_saved_geometry_and_role_survive_restart(tmp_path, prompt, raw, monkeypatch):
    # Exercise provider validation even for prompts now supported offline.
    monkeypatch.setattr("backend.intent.local_landscape", lambda _: None)
    path = tmp_path / "test.db"
    api, model = client(path, raw)
    event = generate(api, prompt)[-1]
    assert event["stage"] == "complete"
    assert model.await_count == 1
    assert "required_objects" in model.call_args.args[0]
    snapshot = event["scenario"]
    w = Scenario.model_validate(snapshot["world"])
    assert w.version == 3 and world(prompt, w.seed) == w
    assert w.plan.objective is None
    assert w.plan.features.equipment
    reopened, never = client(path, missing=["LLM_API_KEY"])
    assert reopened.get("/api/scenarios/1").json() == snapshot
    never.assert_not_awaited()


def test_prompt_reinstates_omitted_terrain_and_accessories():
    raw = json.loads(refined()[GARDENER])
    raw["features"] = {"optional": ["lake", "road"]}
    p = interpret(json.dumps(raw), GARDENER)
    assert set(p.features.required) == {"mountain", "river", "trail"}
    assert not p.features.optional
    assert set(p.features.equipment) == {"straw_hat", "apron", "spade"}
    assert set(p.features.relations) == {"descent", "through_relief"}
    assert construct(p, 13).geography != construct(p, 14).geography


@pytest.mark.parametrize("seed", [0, 7, 23, 4294967295])
def test_downhill_river_and_trail_are_contiguous(seed):
    w = world(GARDENER, seed)
    g = w.geography
    assert {"shale", "outside", "trail", "river"} <= w.tiles.keys()
    for points, kind in ((g.river, "river"), (g.route, "trail")):
        assert all(w.terrain[y][x] == kind for x,y in points)
        assert all(abs(x-a)+abs(y-b)==1 for (x,y),(a,b) in zip(points, points[1:]))
        z = [g.heights[y][x] for x,y in points]
        assert z == sorted(z, reverse=True) and z[0]-z[-1] >= 5
        assert len({x for x,_ in points}) >= 2
    assert [w.agent.position.x, w.agent.position.y] in g.route


def site(**fields):
    return plan("park", site=dict(enclosure="outdoor", surface="grass"), condition="clear",
                role="visitor", resources={"health":100}, objective=None, **fields)


@pytest.mark.parametrize("description,material", [
    ("hilly park with a lake and winding road", "lake"),
    ("park on a coast with a path", "sea"),
    ("park with a valley and a lake", "lake"),
    ("park with a valley on a coast", "sea"),
    ("park in a valley with a river", "river"),
    ("park with a stone bridge over a stream", "stone_bridge"),
])
def test_composed_landscapes(description, material):
    w = construct(interpret(site(objects={"tree":6}), description), 83)
    assert material in w.tiles and "outside" in w.tiles
    if "road" in description:
        assert "road" in w.tiles and max(map(max,w.geography.heights)) > 0


def test_structure_placement_and_foreground_clearance():
    p = interpret(site(objects={"cabin":dict(name="Cabin",type="structure")}),
                  "A park with a cabin beside a river")
    w = construct(p, 19)
    pos = w.objects[0].position
    assert any(abs(x-pos.x)+abs(y-pos.y)==1 for x,y in w.geography.river)
    w = world(SCHOOL)
    x, y = w.agent.position.x, w.agent.position.y
    assert len(w.geography.rooms)==4
    assert all((o.position.x,o.position.y) != (x+1,y+1) for o in w.objects)
    assert all(any(r.contains(o.position.x,o.position.y) for r in w.geography.rooms)
               for o in w.objects if o.kind=="desk")
    assert sum(not o.blocks for o in w.objects)==4


def test_black_hole_proximity_and_abandoned_lab():
    w = world(ORBIT)
    assert w.agent.sprite == "agent.spacecraft"
    p = next(o.position for o in w.objects if o.kind=="black_hole")
    assert 2 <= abs(p.x-w.agent.position.x)+abs(p.y-w.agent.position.y) <= 5
    assert sum(o.kind=="asteroid" for o in w.objects)>=5
    lab = world(SCIENTIST)
    assert lab.effect == "effect.abandoned"
    assert "lab_coat" in lab.plan.features.equipment


@pytest.mark.parametrize("prompt,damage", [
    (GARDENER, lambda d: d["geography"].update(heights=[[0]*17 for _ in range(17)])),
    (GARDENER, lambda d: d["geography"]["river"].pop(3)),
    (GARDENER, lambda d: d["geography"]["route"].reverse()),
    (BRIDGE, lambda d: d["plan"]["features"].update(bridge_material="stone")),
    (SCHOOL, lambda d: d["geography"]["rooms"][0].update(entrance=[1,1])),
    (SCHOOL, lambda d: d["plan"]["features"]["placement"].update(locker="in_room")),
])
def test_tampered_layers_cannot_reopen(prompt, damage):
    data = world(prompt).model_dump()
    damage(data)
    with pytest.raises(ValidationError):
        Scenario.model_validate(data)


@pytest.mark.parametrize("extra", ["waterfall", "river and lake", "two rivers", "tunnel"])
def test_unsupported_requests_never_save(tmp_path, extra):
    raw = site(objects={"tree":3})
    api, call = client(tmp_path/"test.db", raw, raw)
    event = generate(api, "A park with a "+extra)[-1]
    assert event["stage"]=="error" and call.await_count==2
    assert api.get("/api/scenarios").json()==[]


def test_missing_named_object_must_be_corrected(tmp_path, monkeypatch):
    monkeypatch.setattr("backend.intent.local_landscape", lambda _: None)
    raw = json.loads(refined()[SCHOOL])
    del raw["objects"]["locker"]
    raw.pop("features")
    api, call = client(tmp_path/"test.db", json.dumps(raw), refined()[SCHOOL])
    events = generate(api, SCHOOL)
    assert events[-1]["stage"]=="complete" and call.await_count==2
    assert "locker" in call.call_args.args[2]
    assert len(api.get("/api/scenarios").json())==1
    with pytest.raises(FeatureError, match="role"):
        interpret(refined()[GARDENER], GARDENER.replace("gardener","student"))

def test_bridge_sightline():
    w = world(BRIDGE)
    for x,y in w.geography.route:
        if w.terrain[y][x] == "wood_bridge":
            for item in w.objects:
                i,j = item.position.x-x, item.position.y-y
                assert not (0 <= i <= 3 and 0 <= j <= 3 and abs(i-j) <= 1)

@pytest.mark.parametrize("seed", [1,14])
def test_winding_headwaters_retain_both_valley_sides(seed):
    p = interpret(site(objects={"tree":3}), "A park in a valley with a river and a trail")
    w = construct(p,seed)
    for x,y in w.geography.river:
        if 2 <= y < w.plan.height-2:
            assert w.terrain[y][x+3] != "outside"
            assert w.terrain[y][x-3] != "outside"

def test_plural_rooms_and_corridor_cannot_collapse_to_one_prop():
    data = json.loads(refined()[SCHOOL])
    data["objects"]["classroom"]["count"] = 1
    with pytest.raises(FeatureError, match="multiple"):
        interpret(json.dumps(data), SCHOOL)


def test_unlisted_mechanic_fails_without_echoing_model_data(tmp_path):
    raw = site(objects={}, features={"required": ["private_model_output"]})
    api, call = client(tmp_path/"test.db", raw, raw)
    result = generate(api, "A park")
    assert call.await_count == 2 and "Unsupported feature" in result[-1]["message"]
    assert "private_model_output" not in str(result)
    assert api.get("/api/scenarios").json()==[]

def test_downhill_crossing_without_provider(tmp_path):
    api, call = client(tmp_path/"local.db", missing=["LLM_API_KEY"])
    event = generate(api, "You are a gardener walking down a mountain through which a winding river flows. There are pine trees, flowers and a small wooden bridge connecting both sides of the river.")[-1]
    assert event["stage"] == "complete", event["message"]
    call.assert_not_awaited()
    w = Scenario.model_validate(event["scenario"]["world"])
    assert {"descent","crossing"} <= set(w.plan.features.relations)
    assert {"wood_bridge","river","trail","snow"} <= w.tiles.keys()
    assert w.plan.counts() == {"tree":16,"flowers":12}
    assert api.get("/api/scenarios/1").json() == event["scenario"]
