from fastapi.testclient import TestClient
from backend.chamber import parse_reply, retrieve
from backend.main import create_app
from backend.store import Store


def test_conversation_accepts_nullable_fields():
    reply = parse_reply('{"speech":"Hello","query":null,"memories":null}')
    assert reply.speech == "Hello" and reply.memories == []


def test_historical_experience_survives_restart(tmp_path):
    path = tmp_path / "memory.db"
    store = Store(path)
    store.chamber_schema()
    mid = store.chamber_save("old", "o1", "Magnet", "inspect", "Observed poles", "EXPERIMENTAL", {})
    app = create_app(path, (None, None, []))
    with TestClient(app) as client:
        assert client.get(f"/api/chamber/memory/{mid}").json()["finding"] == "Observed poles"
        assert client.get("/api/chamber/catalog").status_code == 404
        assert client.post("/api/chamber").status_code in (404, 405)
        assert client.get("/api/graph").json()["edges"]
    assert "Observed poles" in retrieve(store, None, "magnet")[f"E{mid}"]
