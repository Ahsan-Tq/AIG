import json
import os

import httpx
import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.providers import configured_providers


@pytest.fixture
def root(tmp_path, monkeypatch):
    for name in ("LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL", "TAVILY_API_KEY", "TAVILY_URL", "AIG_DB"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(main, "ROOT", tmp_path)
    elsewhere = tmp_path / "unrelated"
    elsewhere.mkdir()
    (elsewhere / ".env").write_text("LLM_API_KEY=wrong-file", encoding="utf-8")
    monkeypatch.chdir(elsewhere)
    return tmp_path


def test_config_precedence_and_restart(root, monkeypatch):
    env = root / ".env"
    env.write_text("LLM_API_KEY=\nTAVILY_API_KEY=\n", encoding="utf-8")
    old = TestClient(main.create_app())
    assert old.get("/api/health").json()["missing"] == ["TAVILY_API_KEY", "LLM_API_KEY"]
    assert old.post("/api/research", json={"question": "Test"}).status_code == 503
    env.write_text("LLM_API_KEY=from-file\nTAVILY_API_KEY=from-search\n", encoding="utf-8-sig")
    monkeypatch.setenv("LLM_API_KEY", "  ")
    monkeypatch.setenv("TAVILY_API_KEY", "")
    monkeypatch.setenv("LLM_MODEL", " ")
    search, model, missing = configured_providers(main.settings())
    assert not missing and search.key == "from-search" and model.key == "from-file"
    assert model.model == "openai/gpt-oss-120b"
    assert model.url == "https://api.groq.com/openai/v1/chat/completions"
    assert search.url == "https://api.tavily.com/search"
    assert os.environ["TAVILY_API_KEY"] == ""
    assert TestClient(main.create_app()).get("/api/health").json()["missing"] == []
    monkeypatch.setenv("LLM_API_KEY", "override")
    assert main.settings()["LLM_API_KEY"] == "override"


@pytest.mark.parametrize("failure", [None, ("search", 432), ("search", 433), ("model", 429)])
def test_groq_pipeline(root, monkeypatch, caplog, capsys, failure):
    (root / ".env").write_text(
        "LLM_API_KEY=synthetic-model-key\nTAVILY_API_KEY=synthetic-search-key\n"
        "LLM_BASE_URL=https://api.groq.com/openai/v1/\nLLM_MODEL=openai/gpt-oss-120b\n"
        "TAVILY_URL=https://api.tavily.com/search\nAIG_DB=local.sqlite3\n",
        encoding="utf-8",
    )
    calls = []

    async def respond(self, request):
        body = json.loads(request.content)
        if str(request.url) == "https://api.tavily.com/search":
            service = "search"
            assert body["query"] == "What scatters light?"
            data = {"results": [{"title": "Sky", "url": "https://example.org/sky",
                                 "content": "Air molecules scatter light."}]}
        else:
            service = "model"
            assert str(request.url) == "https://api.groq.com/openai/v1/chat/completions"
            assert set(body) == {"model", "messages"}
            assert body["model"] == "openai/gpt-oss-120b"
            system, user = body["messages"]
            assert system["role"] == "system" and user["role"] == "user"
            assert json.loads(user["content"])["evidence"] == [
                {"id": 1, "excerpt": "Air molecules scatter light."}
            ]
            data = {"choices": [{"finish_reason": "stop", "message": {
                "role": "assistant", "reasoning": "internal-fixture",
                "content": "Air molecules scatter light [1].",
            }}]}
        calls.append(service)
        assert request.headers["authorization"] == f"Bearer synthetic-{service}-key"
        assert "synthetic-" not in request.content.decode()
        if failure and failure[0] == service:
            return httpx.Response(failure[1], json={"error": request.headers["authorization"]})
        return httpx.Response(200, json=data)

    monkeypatch.setattr(httpx.AsyncHTTPTransport, "handle_async_request", respond)
    caplog.set_level("DEBUG")
    api = TestClient(main.create_app())
    health = api.get("/api/health")
    assert health.json() == {"status": "online", "missing": []}
    response = api.post("/api/research", json={"question": "What scatters light?"})
    events = [json.loads(line) for line in response.iter_lines()]
    assert calls == (["search"] if failure and failure[0] == "search" else ["search", "model"])
    assert (root / "local.sqlite3").is_file()
    reopened = TestClient(main.create_app())
    library = reopened.get("/api/knowledge")
    if failure:
        assert events[-1]["stage"] == "error"
        assert "quota" in events[-1]["message"]
        assert library.json()["count"] == 0
    else:
        assert events[-1]["stage"] == "complete"
        assert library.json()["count"] == library.json()["unique_sources"] == 1
        saved = reopened.get("/api/knowledge/1").json()
        assert saved == events[-1]["entry"]
        assert saved["answer"] == "Air molecules scatter light [1]."
        assert saved["sources"][0]["url"] == "https://example.org/sky"
    captured = capsys.readouterr()
    output = health.text + response.text + library.text + caplog.text + captured.out + captured.err
    assert "synthetic-" not in output
    assert "internal-fixture" not in output
