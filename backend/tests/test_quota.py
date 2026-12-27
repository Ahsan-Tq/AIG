import asyncio
import json
from unittest.mock import AsyncMock, Mock

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.main import create_app
from backend.providers import ChatCompletions
from backend.quota import Limited, duration
from backend.scenarios import generate as stream
from backend.tests.test_scenarios import SPACE, client, generate, plan


def adapter(monkeypatch, replies):
    calls = []

    async def send(self, url, *, headers, json):
        calls.append(json)
        code, limits, content = replies.pop(0)
        return httpx.Response(code, headers=limits, json=content, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx.AsyncClient, "post", send)
    return ChatCompletions("https://api.groq.com/openai/v1", "dummy", "openai/gpt-oss-120b"), calls


OK = (200, {"x-ratelimit-remaining-requests":"40", "x-ratelimit-remaining-tokens":"8900",
            "x-ratelimit-reset-tokens":"2.5s", "x-ratelimit-reset-requests":"1h2m3s"},
      {"choices":[{"message":{"content":plan()}}]})
WAIT = (429, {"retry-after":"0.1", "x-ratelimit-remaining-tokens":"0",
              "x-ratelimit-reset-tokens":"120ms"}, {"error":{"message":"tokens per minute"}})


def test_cooldown_recovers_once_and_captures_headers(tmp_path, monkeypatch):
    model, calls = adapter(monkeypatch, [WAIT, OK])
    api = TestClient(create_app(tmp_path/"db", (None, model, [])))
    events = generate(api)
    assert [e["seconds"] for e in events if e["stage"]=="waiting"] == [1]
    assert events[-1]["stage"] == "complete" and len(calls)==2
    assert model.quota.remaining == {"tokens":8900,"requests":40}
    assert model.quota.reset == {"tokens":2.5,"requests":3723}
    assert duration("1m200ms")==60.2 and duration("invalid") is None


def test_daily_quota_shared_between_research_and_sandbox(tmp_path, monkeypatch):
    model, calls = adapter(monkeypatch, [(429, {"retry-after":"5","x-ratelimit-reset-tokens":"9s"},
                                         {"error":{"message":"tokens per day (TPD) private"}})])
    with pytest.raises(Limited, match="Daily"):
        asyncio.run(model.explain("question", []))
    assert model.quota.retry_after==5
    events = generate(TestClient(create_app(tmp_path/"db", (None,model,[]))))
    assert events[-1]["stage"]=="error" and "Daily" in events[-1]["message"]
    assert "private" not in str(events) and len(calls)==1
    assert not any(e["stage"]=="waiting" for e in events)


def test_success_with_zero_requests_blocks_next_call(monkeypatch):
    model, calls = adapter(monkeypatch, [(200, {"x-ratelimit-remaining-requests":"0",
        "x-ratelimit-reset-requests":"2m"}, OK[2])])
    asyncio.run(model.scenario("scene", "place", None))
    with pytest.raises(Limited, match="120s"):
        asyncio.run(model.extract([]))
    assert len(calls)==1


def test_no_loop_after_second_limit(tmp_path, monkeypatch):
    model, calls = adapter(monkeypatch, [WAIT, WAIT])
    api = TestClient(create_app(tmp_path/"db", (None,model,[])))
    assert generate(api)[-1]["stage"]=="error"
    assert len(calls)==2 and not api.get("/api/scenarios").json()


def test_disconnect_abandons_wait(monkeypatch):
    model, calls = adapter(monkeypatch,[WAIT])
    async def run():
        return [json.loads(s) async for s in stream(SPACE, None, model,
            disconnected=AsyncMock(side_effect=[False, False, True]))]
    assert asyncio.run(run())[-1]["stage"]=="waiting"
    assert len(calls)==1


def test_cache_reopen_and_seed_variation_without_key(tmp_path):
    path = tmp_path/"db"
    api, call = client(path, plan())
    saved = generate(api)[-1]["scenario"]
    assert generate(api)[-1]["scenario"] == saved and call.await_count==1
    offline, never = client(path, missing=["LLM_API_KEY"])
    assert generate(offline)[-1]["scenario"] == saved
    response = offline.post("/api/scenarios", json={"prompt":SPACE, "vary":True})
    another = json.loads(response.text.splitlines()[-1])["scenario"]
    assert another["world"]["plan"] == saved["world"]["plan"]
    assert another["world"]["seed"] != saved["world"]["seed"]
    assert another["id"] != saved["id"]
    never.assert_not_awaited()


def test_simultaneous_duplicate(tmp_path):
    async def run():
        entered, release = asyncio.Event(), asyncio.Event()
        async def respond(*args):
            entered.set()
            await release.wait()
            return plan()
        model = Mock(scenario=AsyncMock(side_effect=respond))
        app = create_app(tmp_path/"db", (None,model,[]))
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as api:
            first = asyncio.create_task(api.post("/api/scenarios", json={"prompt":SPACE}))
            await asyncio.wait_for(entered.wait(), 3)
            duplicate = await api.post("/api/scenarios", json={"prompt":SPACE.upper()})
            release.set()
            assert duplicate.status_code==409
            assert "complete" in (await first).text
            model.scenario.assert_awaited_once()
    asyncio.run(run())

def test_small_remaining_budget_defers_generation(monkeypatch):
    model, calls = adapter(monkeypatch, [(200, {"x-ratelimit-remaining-tokens":"100",
        "x-ratelimit-reset-tokens":"8s"}, OK[2])])
    asyncio.run(model.extract([]))
    with pytest.raises(Limited, match="8s"):
        asyncio.run(model.scenario("scene", "place", None))
    assert len(calls)==1

def test_unknown_timing_does_not_retry(tmp_path, monkeypatch):
    model, calls = adapter(monkeypatch, [(429, {}, {"error":{"message":"slow down"}})])
    api = TestClient(create_app(tmp_path/"db", (None,model,[])))
    for _ in range(2):
        events = generate(api)
        assert events[-1]["stage"] == "error" and "429" in events[-1]["message"]
        assert not any(e["stage"] == "waiting" for e in events)
    assert len(calls)==1


def test_reset_later_than_retry_after_is_respected(monkeypatch):
    model, calls = adapter(monkeypatch, [(429, {"retry-after":"2","x-ratelimit-reset-tokens":"1m4s"},
                                         {"error":{"message":"tokens per minute"}})])
    with pytest.raises(Limited, match="64s") as err:
        asyncio.run(model.scenario("scene", "place", None))
    assert not err.value.queueable and len(calls)==1
