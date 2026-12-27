"""Provide saved scenarios to the renderer tests or an isolated browser session."""
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import AsyncMock, Mock

from fastapi.testclient import TestClient

from backend.main import create_app
from backend.scenario_registry import COMPONENTS, SETTINGS
from backend.tests.test_scenarios import FOREST, ISLAND, LAB, SPACE, generate, plan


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


def run(serve=False):
    plans = examples()

    async def respond(instructions, prompt, feedback):
        return plans.get(prompt, '{"unsupported":true}')

    model = Mock(scenario=AsyncMock(side_effect=respond))
    with TemporaryDirectory() as folder:
        path = Path(folder) / "render.sqlite3"
        providers = (None, model, ["TAVILY_API_KEY"])
        with TestClient(create_app(path, providers)) as client:
            for prompt in plans:
                events = generate(client, prompt)
                assert events[-1]["stage"] == "complete"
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
                              agents=sorted({s.sprite for s in SETTINGS.values()}))))


if __name__ == "__main__":
    run("--serve" in sys.argv)
