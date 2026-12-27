import json

import pytest

from backend.scenarios import Scenario
from backend.tests.test_scenarios import client, generate

PROMPTS = [
    "You are a student wandering through a school hallway with blue lockers, classroom doors, benches and windows. You have no specific objective.",
    "You are a gardener walking down a mountain through which a winding river flows.",
    "You are a traveller exploring a small desert village containing sandstone houses, narrow streets, palm trees and a water well at its centre.",
    "You are exploring an abandoned laboratory.",
    "You are a scientist piloting a spacecraft near a black hole."
]


def test_five_consecutive_offline_worlds(tmp_path):
    api, model = client(tmp_path/"offline", missing=["LLM_API_KEY"])
    worlds = []
    for prompt in PROMPTS:
        event = generate(api,prompt)[-1]
        assert event["stage"]=="complete", event["message"]
        worlds.append(Scenario.model_validate(event["scenario"]["world"]))
    school, peak, village, lab, orbit = worlds
    assert all(w.plan.objective is None for w in worlds)
    assert school.plan.objects["locker"].color=="blue"
    assert {o.sprite for o in school.objects}=={"prop.storage","prop.seat","prop.doorway","prop.window"}
    assert len(school.geography.rooms)==4
    assert {"descent","through_relief"} <= set(peak.plan.features.relations)
    assert peak.geography.river and peak.geography.route and "spade" in peak.plan.features.equipment
    assert village.plan.objects["house"].material=="sandstone"
    assert {"lane","sand"} <= village.tiles.keys()
    assert any(o.sprite=="prop.palm" for o in village.objects)
    well = next(o.position for o in village.objects if o.sprite=="prop.well")
    assert (well.x,well.y)==(village.plan.width//2,village.plan.height//2)
    assert lab.effect=="effect.abandoned" and lab.plan.setting=="laboratory"
    assert orbit.agent.sprite=="agent.spacecraft" and "near_black_hole" in orbit.plan.features.relations
    assert len(api.get("/api/scenarios").json())==5
    model.assert_not_awaited()


@pytest.mark.parametrize("prompt",[
    "I'm a gardner hiking down the mountian with a river.",
    "You're a student walking down a school halway with blue lockrs and classroom doors.",
    "Please explore an abandoned lab.",
])
def test_spelling_and_phrasing(tmp_path,prompt):
    api, model = client(tmp_path/"local", missing=["LLM_API_KEY"])
    assert generate(api,prompt)[-1]["stage"]=="complete"
    model.assert_not_awaited()


def test_repair_fenced_list_coordinates_and_references(tmp_path):
    prompt = "A museum with a porcelain vase and a bench. Inspect the porcelain vase."
    raw = dict(setting="Museum", site=dict(enclosure="Indoor",surface="Tiles"),
               width="18", objects=[
                   dict(id="Display Vase",name="Porcelain vase",type="porcelain_vase",x=999,y=999),
                   dict(id="Bench",type="Bench",name="Bench",position=[999,999])],
               features=dict(required_objects=["Porcelain vase","bench_1"]),
               objective=dict(action="inspect",text="Inspect the porcelain vase",target="Display Vase_1"))
    api, model = client(tmp_path/"case", "```json\n"+json.dumps(raw)[:-1]+",}\n```")
    event = generate(api,prompt)[-1]
    assert event["stage"]=="complete", event["message"]
    world = Scenario.model_validate(event["scenario"]["world"])
    assert world.plan.objects["display_vase"].name=="Porcelain vase"
    assert world.plan.objects["display_vase"].type=="prop"
    assert world.plan.objects["bench"].type=="seat"
    assert world.objective_target_id=="display_vase_1"
    assert model.await_count==1


def test_invalid_output_has_safe_error(tmp_path):
    api, model = client(tmp_path/"private","private content","private content")
    events = generate(api,"A museum containing a clock")
    assert "malformed" in events[-1]["message"]
    assert "private" not in str(events) and model.await_count==2
    assert not api.get("/api/scenarios").json()


def test_no_silent_simplification(tmp_path):
    api, model = client(tmp_path/"mechanics")
    event = generate(api,"A school hallway where students walk around autonomously")[-1]
    assert event["stage"]=="error" and event["suggestion"]=="A school hallway"
    assert not api.get("/api/scenarios").json()
    model.assert_not_awaited()

def test_missing_required_structure_is_rejected(tmp_path):
    raw = json.dumps({"setting":"desert village","objects":{"rock":2}})
    api, model = client(tmp_path/"bad",raw,raw)
    event = generate(api, "A desert village with sandstone houses and a sundial.")[-1]
    assert event["stage"]=="error" and "sandstone houses" in event["message"]
    assert model.await_count==2 and not api.get("/api/scenarios").json()
