import asyncio
import httpx
import pytest

from backend import providers
from backend.providers import ChatCompletions
from backend.quota import Limited


def adapter(monkeypatch, replies):
    calls = []

    async def send(self, url, *, headers, json):
        calls.append(json)
        code, limits, content = replies.pop(0)
        return httpx.Response(code, headers=limits, json=content, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx.AsyncClient, "post", send)
    return ChatCompletions("https://api.groq.com/openai/v1", "dummy", "openai/gpt-oss-120b"), calls


def test_daily_quota_blocks_research(monkeypatch):
    model, calls = adapter(monkeypatch, [(429, {"retry-after":"5","x-ratelimit-reset-tokens":"9s"},
                                         {"error":{"message":"tokens per day (TPD) private"}})])
    with pytest.raises(Limited, match="Daily"):
        asyncio.run(model.explain("question", []))
    assert model.quota.retry_after==5
    assert len(calls)==1


def test_reset_later_than_retry_after_is_respected(monkeypatch):
    model, calls = adapter(monkeypatch, [(429, {"retry-after":"2","x-ratelimit-reset-tokens":"1m4s"},
                                         {"error":{"message":"tokens per minute"}})])
    with pytest.raises(Limited, match="64s") as err:
        asyncio.run(model.explain("question", []))
    assert not err.value.queueable and len(calls)==1


BUSY = (429, {"retry-after": "1"}, {"error": {"message": "tokens per minute (TPM)"}})
DONE = (200, {}, {"choices": [{"message": {"content": "Answer [1]."}}]})


@pytest.fixture
def clock(monkeypatch):
    """Advance time instead of sleeping."""
    now, waits = [1000.0], []

    async def sleep(seconds):
        waits.append(seconds)
        now[0] += seconds

    class Time:
        monotonic = staticmethod(lambda: now[0])
        time = staticmethod(lambda: now[0])

    class Loop:
        Lock = asyncio.Lock
    Loop.sleep = staticmethod(sleep)
    monkeypatch.setattr(providers, "time", Time)
    monkeypatch.setattr(providers, "asyncio", Loop)
    monkeypatch.setattr("backend.quota.time", Time)
    return waits


def test_short_limit_waits_and_then_answers(monkeypatch, clock):
    model, calls = adapter(monkeypatch, [BUSY, BUSY, DONE])
    assert asyncio.run(model.explain("question", [])) == "Answer [1]."
    assert len(calls) == 3 and clock == [1, 3]


def test_repeated_limits_stop_within_bounds(monkeypatch, clock):
    model, calls = adapter(monkeypatch, [BUSY] * 9)
    with pytest.raises(Limited, match="Temporary"):
        asyncio.run(model.explain("question", []))
    assert len(calls) == providers.MAX_RETRIES + 1 and sum(clock) <= providers.MAX_WAIT


def test_known_empty_budget_waits_without_spending_a_request(monkeypatch, clock):
    empty = (200, {"x-ratelimit-remaining-tokens": "10", "x-ratelimit-reset-tokens": "7s"}, DONE[2])
    model, calls = adapter(monkeypatch, [empty, DONE])

    async def twice():
        await model.explain("first", [])
        return await model.explain("second", [])
    assert asyncio.run(twice()) == "Answer [1]."
    assert len(calls) == 2 and clock == [7]


def test_truncated_scenario_does_not_return_partial_content(monkeypatch):
    truncated = (200, {}, {"choices": [{"message": {"content": "partial"}, "finish_reason": "length"}]})
    model, calls = adapter(monkeypatch, [truncated])
    with pytest.raises(providers.ResearchError, match="length limit"):
        asyncio.run(model.conversation({"turn": "scenario"}))
    assert len(calls) == 1
