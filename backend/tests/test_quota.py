import asyncio
import httpx
import pytest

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
