"""Provide saved scenarios to the renderer tests or an isolated browser session."""
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import AsyncMock, Mock, patch

from fastapi.testclient import TestClient

from backend.main import create_app
from backend.scenario_registry import COMPONENTS, SETTINGS, PROPS, SURFACES
from backend.tests.test_scenarios import FOREST, ISLAND, LAB, SPACE, generate, plan


SCHOOL = "You are a student in a school hallway with lockers and classrooms, and you are just wandering."


def ordinary():
    def place(setting, surface, objects, layout="aisle", role="visitor", outdoor=False):
        return plan(setting, site=dict(enclosure="outdoor" if outdoor else "indoor", surface=surface),
                    name=setting.title(), width=16, height=8 if layout == "aisle" else 12,
                    layout=layout, condition="clear" if outdoor else "lit", role=role,
                    resources=dict(health=100), objects=objects, objective=None)

    return {
        SCHOOL: place("school hallway", "tile", {
            "locker": dict(name="Locker", type="storage", material="metal", count=10, color="blue"),
            "classroom": dict(name="Classroom door", type="doorway", material="wood", count=4, color="brown"),
        }, role="student"),
        "A house with a dining table and armchairs.": place("house", "wood", {
            "dining_table": dict(name="Dining table", type="table", color="brown"),
            "chair": dict(name="Armchair", type="seat", interaction="rest", count=4),
        }, layout="clustered"),
        "A city street lined with cars and shops.": place("city street", "asphalt", {
            "car": dict(name="Parked car", type="vehicle", count=5, color="red"),
            "shop": dict(name="Shop", type="structure", count=3),
        }, outdoor=True),
        "A park with trees, benches and trail signs.": place("park", "grass", {
            "tree": 8, "bench": dict(name="Bench", type="seat", count=3, color="brown"),
            "sign": dict(name="Trail sign", type="sign", count=2),
        }, outdoor=True),
        "A pottery studio with glazed urns and ferns.": place("pottery studio", "floor", {
            "urn": dict(name="Glazed urn", type="prop", count=3, material="ceramic", color="green"),
            "fern": dict(name="Fern", type="plant", count=4),
        }, layout="perimeter"),
        "An outdoor flea market with stalls.": place("flea market", "paving", {
            "stall": dict(name="Stall", type="table", count=8, color="yellow"),
        }, layout="scattered", outdoor=True),
    }


def examples():
    return {
        FOREST: plan("forest", name="Cedar Hollow", role="explorer", width=12, height=12,
                     condition="clear", resources=dict(health=95, food=6, water=2), objective=None,
                     objects=dict(tree=19, rock=4, shelter=1, berries=4, spring=2, thorns=2)),
        ISLAND: plan("island", name="Tidepool Atoll", role="explorer", width=12, height=10,
                     condition="clear", resources=dict(health=78, water=2), objective=None,
                     objects=dict(spring=1, rock=3, tree=7, berries=3, shelter=1, beacon=1)),
        LAB: plan("laboratory", name="Station Delta", role="technician", condition="abandoned",
                  width=11, height=10, resources=dict(health=90, samples=0),
                  objects=dict(cabinet=6, sample=4, console=2, crate=3, spill=3, exit=1),
                  objective=dict(text="Activate the console", action="activate", target="console")),
        SPACE: plan(name="Event Horizon", width=12, height=10,
                    objects=dict(black_hole=1, asteroid=7, beacon=1, exit=1, fuel_cell=3, debris=3)),
        "An astronaut inside a spacecraft.": plan("spacecraft", name="Orbital Outpost",
                  role="astronaut", condition="dim", width=10, height=9, objective=None,
                  objects=dict(fuel_cell=2, console=2, cabinet=2, crate=2, beacon=1)),
        "A storage room.": plan("room", name="The Archive", condition="lit",
                  resources=dict(health=100), objective=None, layout="perimeter",
                  objects=dict(cabinet=7, crate=8, console=1, exit=1)),
    }


GARDENER = "You are a gardener walking down a mountain through which a river flows."
BRIDGE = "An explorer crossing a forest using a wooden bridge over a river."
SCIENTIST = "A scientist inside an abandoned laboratory."
ORBIT = "A spacecraft travelling through an asteroid field near a black hole."


def refined():
    return {
        GARDENER: plan("mountain", name="Alpine Headwaters", role="gardener", width=17, height=17,
                       site=dict(enclosure="outdoor", surface="grass"), condition="clear",
                       objects=dict(tree=11, rock=6, berries=3), resources=dict(health=100), objective=None,
                       features=dict(required=["mountain", "river", "trail"], optional=["grove"],
                                     relations=["through_relief", "descent"], equipment=["straw_hat", "spade"])),
        BRIDGE: plan("forest", name="Willow Crossing", role="explorer", width=16, height=15,
                     condition="clear", resources=dict(health=100, food=2), objective=None,
                     objects=dict(tree=20, rock=4, berries=4, shelter=1),
                     features=dict(required=["grove", "river", "bridge"], relations=["crossing"],
                                   bridge_material="wood", placement={"rock":"by_water"})),
        SCIENTIST: plan("laboratory", name="Silent Instruments", role="scientist", width=12, height=10,
                        condition="abandoned", resources=dict(health=90), objective=None,
                        objects=dict(cabinet=5, spill=4, sample=4, console=3, crate=3),
                        features=dict(equipment=["goggles","lab_coat"])),
        ORBIT: plan(name="Periapsis", role="pilot", width=14, height=12, objective=None,
                    objects=dict(black_hole=1, asteroid=15, debris=3),
                    features=dict(required=["asteroid_field"], relations=["near_black_hole"],
                                  required_objects=["black_hole","asteroid"])),
        "A student wandering through a school hallway with lockers and classrooms.": plan(
            "school hallway", name="East Wing", role="student", width=17, height=16, layout="aisle",
            site=dict(enclosure="indoor", surface="tile"), condition="lit", resources=dict(health=100),
            objects=dict(locker=dict(name="Locker", type="storage", count=10, color="blue", material="metal"),
                         classroom=dict(name="Classroom door", type="doorway", count=4, color="brown"),
                         desk=dict(name="Desk", type="table", count=12, color="brown")),
            features=dict(required=["rooms"], required_objects=["locker","classroom"],
                          relations=["corridor_access"], placement=dict(desk="in_room", locker="in_corridor")),
            objective=None),
    }


def run(serve=False):
    plans = {**examples(), **ordinary(), **refined()}

    async def respond(instructions, prompt, feedback):
        return plans.get(prompt, '{"unsupported":true}')

    model = Mock(scenario=AsyncMock(side_effect=respond))
    with TemporaryDirectory() as folder:
        path = Path(folder) / "render.sqlite3"
        providers = (None, model, ["TAVILY_API_KEY"])
        # Replay the supplied model fixtures, including plans with optional decoration.
        with patch("backend.intent.local_landscape", return_value=None), TestClient(create_app(path, providers)) as client:
            for prompt in plans:
                events = generate(client, prompt)
                assert events[-1]["stage"] == "complete", (prompt, events[-1])
        model.scenario.reset_mock()
        app = create_app(path, providers)
        if serve:
            import uvicorn
            uvicorn.run(app, host="127.0.0.1", port=8019, log_level="warning")
            return
        with TestClient(app) as client:
            rows = client.get("/api/scenarios").json()
            worlds = [client.get(f"/api/scenarios/{row['id']}").json()["world"] for row in rows]
        model.scenario.assert_not_awaited()
        print(json.dumps(dict(worlds=worlds, objects=list(COMPONENTS),
                              props=list(PROPS), surfaces=SURFACES,
                              agents=sorted({s.sprite for s in SETTINGS.values()} | {"resident"}))))


if __name__ == "__main__":
    run("--serve" in sys.argv)
