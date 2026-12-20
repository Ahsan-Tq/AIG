import os
from pathlib import Path

from dotenv import dotenv_values
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from .providers import configured_providers
from .research import respond
from .store import Store

ROOT = Path(__file__).resolve().parents[1]


class Question(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=400)
    force_research: bool = Field(default=False, strict=True)


def settings():
    # Read a fresh snapshot per startup. Never copy file secrets into os.environ.
    local = dotenv_values(ROOT / ".env", encoding="utf-8-sig", interpolate=False)
    names = ("AIG_DB", "LLM_API_KEY", "LLM_MODEL", "LLM_BASE_URL", "TAVILY_API_KEY", "TAVILY_URL")
    return {
        name: os.getenv(name, "").strip() or (local.get(name) or "").strip()
        for name in names
    }


def create_app(db_path: Path | None = None, providers=None):
    config = settings()
    store = Store(db_path or ROOT / (config["AIG_DB"] or "data/aig.sqlite3"))
    app = FastAPI(title="AIG")
    search, model, missing = providers or configured_providers(config)

    @app.get("/api/health")
    def health():
        return {"status": "online", "missing": missing}

    @app.post("/api/research")
    def investigate(body: Question):
        # Resolve the local result in FastAPI's worker thread before committing HTTP headers.
        saved = None if body.force_research else store.recall(body.question)
        if saved is None and missing:
            reason = "New research requested." if body.force_research else "No matching knowledge found."
            raise HTTPException(503, f"{reason} Set {', '.join(missing)} in .env and restart the backend.")
        return StreamingResponse(
            respond(body.question, store, search, model, saved, body.force_research),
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
