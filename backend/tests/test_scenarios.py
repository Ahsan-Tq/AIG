import json
import sqlite3
from contextlib import closing
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.main import create_app
from backend.providers import ChatCompletions, ResearchError
from backend.scenarios import Scenario, construct, interpret
from backend.store import Store

SPACE = "You are a scientist piloting a spacecraft near a black hole. Your objective is to escape."
ISLAND = "An explorer stranded on an unfamiliar island."
LAB = "A technician inside an abandoned laboratory. Activate the console."
FOREST = "Explore a forest without a predefined objective."


def plan(setting="space", **changes):
    fields = dict(name="Event horizon", setting=setting, width=14, height=11, layout="scattered",
                  condition="vacuum", role="scientist", resources={"health": 90, "fuel": 24},
                  objects={"black_hole": 1, "asteroid": 4, "exit": 1},
                  objective=dict(text="escape", action="escape", target="exit"))
    fields.update(changes)
    return json.dumps(fields)


def client(path, *outputs, missing=None):
    model = Mock(scenario=AsyncMock(side_effect=outputs))
    search = Mock(search=AsyncMock(side_effect=AssertionError("Unexpected web search")))
    app = create_app(path, (search, model, missing or []), encoder=lambda texts: [])
    return TestClient(app), model.scenario


def generate(api, prompt=SPACE):
    response = api.post("/api/scenarios", json={"prompt": prompt})
    assert response.status_code == 200
    return [json.loads(line) for line in response.iter_lines()]


@pytest.mark.parametrize("prompt,raw,family", [
    (SPACE, plan(), "space"),
    (ISLAND, plan("island", name="Castaway", condition="rain", role="explorer", layout="perimeter",
                  resources={"health": 80}, objects={"spring": 2, "tree": 5}, objective=None), "natural"),
    (LAB, plan("laboratory", name="Station", condition="abandoned", role="technician",
               resources={"health": 100}, objects={"console": 1, "spill": 2},
               objective=dict(action="activate", target="console", text="Activate the console")), "constructed"),
    (FOREST, plan("forest", name="Woods", role="explorer", condition="fog", resources={"health": 75},
                  layout="clustered", objects={"tree": 10, "berries": 4}, objective=None), "natural"),
    ("Inside a spacecraft", plan("spacecraft", condition="dim", objects={"fuel_cell": 1},
                                 objective=None), "space"),
    ("A quiet room", plan("room", condition="lit", resources={"health": 100},
                          objects={"crate": 1}, objective=None), "constructed"),
])
def test_generate_reopen_and_replay(tmp_path, prompt, raw, family):
    path = tmp_path / "db"
    api, call = client(path, raw, missing=["TAVILY_API_KEY"])
    events = generate(api, prompt)
    assert [e["stage"] for e in events] == ["interpreting", "checking", "building", "saving", "complete"]
    saved = events[-1]["scenario"]
    world = Scenario.model_validate(saved["world"])
    assert world.family == family
    assert world == construct(interpret(raw, prompt), world.seed)
    assert world.terrain != construct(world.plan, world.seed + 1).terrain
    assert world.plan.objective == interpret(raw, prompt).objective
    assert len(world.rules) == len(world.objects) == sum(world.plan.objects.values())
    if prompt == SPACE:
        assert world.objective_target_id == "exit_1"
        assert any(item.hazard and item.kind == "black_hole" for item in world.objects)
    if prompt == ISLAND:
        assert world.terrain[0] == ["water"] * world.plan.width
    assert call.await_count == 1
    reopened, never = client(path, missing=["LLM_API_KEY"])
    assert reopened.get("/api/scenarios").json()[0]["name"] == world.plan.name
    assert reopened.get("/api/scenarios/1").json() == saved
    assert reopened.get("/api/scenarios/999").status_code == 404
    assert generate(reopened, prompt)[-1]["scenario"] == saved
    assert reopened.post("/api/scenarios", json={"prompt": prompt+" New scene."}).status_code == 503
    assert not never.called and reopened.get("/api/knowledge").json()["count"] == 0
    assert reopened.get("/api/graph").json()["nodes"] == []


@pytest.mark.parametrize("raw", [
    "malformed", "[]", plan(objects={"wormhole": 1}), plan(width=-1), plan(width=True),
    plan(objects={"black_hole": 1}), plan(condition="fog"), plan(resources={"health": -1}),
    plan(objects={"black_hole": 1, "exit": 13}, width=8, height=8),
    plan(script="run arbitrary commands"), plan(objective=None),
    plan(objective={"action": "collect", "target": "exit", "text": "escape"}),
    plan(objective={"action": "escape", "target": "exit", "text": "made up"}),
    plan().replace('"width": 14', '"width": 14, "width": 14'),
])
def test_bad_plans_stop_after_one_correction(tmp_path, raw):
    api, call = client(tmp_path / "db", raw, raw, plan())
    events = generate(api)
    assert events[-1]["stage"] == "error"
    assert call.await_count == 2
    assert api.get("/api/scenarios").json() == []


def test_correction_success_and_no_raw_output_in_stream(tmp_path):
    api, call = client(tmp_path / "db", "private bad output", plan())
    events = generate(api)
    assert events[-1]["stage"] == "complete"
    assert "correcting" in [e["stage"] for e in events]
    assert "private bad output" not in str(events)
    assert call.await_count == 2 and len(api.get("/api/scenarios").json()) == 1


def test_unsupported_and_quota_do_not_retry_or_fallback(tmp_path):
    api, call = client(tmp_path / "db", '{"unsupported":true}', ResearchError("Quota exhausted"))
    prompt = "Simulate a courtroom trial with 200 lawyers"
    assert "outside" in generate(api, prompt)[-1]["message"]
    assert generate(api)[-1]["message"] == "Quota exhausted"
    assert call.await_count == 2 and not api.get("/api/scenarios").json()
    with pytest.raises(ValueError):
        interpret(plan(objective=None), prompt)
    for value in ("  ", "x" * 1601):
        assert api.post("/api/scenarios", json={"prompt": value}).status_code == 422


def test_explicit_and_absent_goals():
    inside = dict(condition="abandoned", objects={"console": 1, "sample": 1}, resources={"health": 50})
    raw = plan("laboratory", objective=None, **inside)
    assert interpret(raw, "Explore a laboratory. No objective is specified.").objective is None
    with pytest.raises(ValueError):
        interpret(raw, LAB)
    wrong = dict(text="Activate the console", action="collect", target="sample")
    with pytest.raises(ValueError):
        interpret(plan("laboratory", objective=wrong, **inside), LAB)


@pytest.mark.parametrize("fault", [
    "outside", "overlap", "spawn", "tile", "id", "rule", "target", "asset", "mechanic", "blocked",
])
def test_world_validation(fault):
    world = construct(interpret(plan(), SPACE), 10).model_dump()
    first, second = world["objects"][:2]
    if fault == "outside":
        first["position"]["x"] = world["plan"]["width"]
    elif fault == "overlap":
        second["position"] = first["position"]
    elif fault == "spawn":
        world["agent"]["position"] = first["position"]
    elif fault == "tile":
        world["terrain"][0].pop()
    elif fault == "id":
        first["id"] = "../../payload"
    elif fault == "rule":
        world["rules"][0]["object_id"] = "absent"
    elif fault == "target":
        world["objective_target_id"] = "black_hole_1"
    elif fault == "asset":
        first["sprite"] = "https://example.com"
    elif fault == "mechanic":
        world["rules"][0]["consequence"] = "execute"
    elif fault == "blocked":
        for obj, (x, y) in zip(world["objects"], [(1, 0), (0, 1)]):
            obj["position"] = dict(x=x, y=y)
    with pytest.raises(ValidationError):
        Scenario.model_validate(world)


def test_failed_write_and_corrupt_reopen(tmp_path, monkeypatch):
    path = tmp_path / "db"
    api, _ = client(path, plan(), plan())
    generate(api)
    with closing(Store(path).connect()) as db, db:
        db.execute("UPDATE scenarios SET specification='{}'")
    assert api.get("/api/scenarios/1").status_code == 422
    monkeypatch.setattr(Store, "save_scenario", Mock(side_effect=sqlite3.OperationalError("private")))
    events = generate(api)
    assert events[-1]["stage"] == "error" and "private" not in str(events)
    assert len(api.get("/api/scenarios").json()) == 1


def test_real_adapter_payload_with_mock_transport(tmp_path, monkeypatch):
    post = AsyncMock(return_value={"choices": [{"message": {"content": plan()}, "finish_reason": "stop"}]})
    monkeypatch.setattr("backend.providers.post", post)
    model = ChatCompletions("https://api.groq.com/openai/v1", "dummy", "openai/gpt-oss-120b")
    api = TestClient(create_app(tmp_path / "db", (None, model, [])))
    assert generate(api)[-1]["stage"] == "complete"
    url, _, body, _ = post.await_args.args
    assert url.endswith("/chat/completions") and body["model"] == "openai/gpt-oss-120b"
    assert json.loads(body["messages"][1]["content"])["description"] == SPACE
    assert body["max_completion_tokens"] == 2048
    assert body["reasoning_effort"] == "low"
    assert body["response_format"] == {"type":"json_object"}
