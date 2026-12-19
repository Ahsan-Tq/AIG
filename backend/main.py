import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from .providers import configured_providers
from .research import research
from .store import Store

ROOT = Path(__file__).resolve().parents[1]


class Question(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=400)


def create_app(db_path: Path | None = None, providers=None):
    load_dotenv(ROOT / ".env", interpolate=False)
    store = Store(db_path or ROOT / os.getenv("AIG_DB", "data/aig.sqlite3"))
    app = FastAPI(title="AIG")
    search, model, missing = providers or configured_providers()

    @app.get("/api/health")
    def health():
        return {"status": "online", "missing": missing}

    @app.post("/api/research")
    async def investigate(body: Question):
        if missing:
            raise HTTPException(503, f"Set {', '.join(missing)} in .env and restart the backend.")
        return StreamingResponse(
            research(body.question, store, search, model),
            media_type="application/x-ndjson",
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
        )

    @app.get("/api/knowledge")
    def knowledge():
        return store.library()

    @app.get("/api/knowledge/{entry_id}")
    def entry(entry_id: int):
        result = store.get(entry_id)
        if result is None:
            raise HTTPException(404, "Entry not found.")
        return result

    dist = ROOT / "frontend" / "dist"
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True))
    return app
