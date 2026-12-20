import logging
import os
from pathlib import Path

from dotenv import dotenv_values
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from .providers import configured_providers
from .research import respond
from .semantic import EmbeddingUnavailable, Memory, encode
from .store import Store

ROOT = Path(__file__).resolve().parents[1]


class Question(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=400)
    force_research: bool = Field(default=False, strict=True)


def settings():
    # Read a fresh snapshot per startup. Never copy file secrets into os.environ.
    local = dotenv_values(ROOT / ".env", encoding="utf-8-sig", interpolate=False)
    names = ("AIG_DB", "AIG_SIMILARITY_THRESHOLD", "LLM_API_KEY", "LLM_MODEL",
             "LLM_BASE_URL", "TAVILY_API_KEY", "TAVILY_URL")
    return {
        name: os.getenv(name, "").strip() or (local.get(name) or "").strip()
        for name in names
    }


def create_app(db_path: Path | None = None, providers=None, *, encoder=encode):
    config = settings()
    store = Store(db_path or ROOT / (config["AIG_DB"] or "data/aig.sqlite3"))
    memory = Memory(store, float(config["AIG_SIMILARITY_THRESHOLD"] or "0.55"), encoder)
    try:
        memory.backfill()
    except EmbeddingUnavailable:
        logging.getLogger(__name__).warning("Install the local MiniLM model and restart to index memory.")
        memory = None
    app = FastAPI(title="AIG")
    search, model, missing = providers or configured_providers(config)

    @app.get("/api/health")
    def health():
        return {"status": "online", "missing": missing}

    @app.post("/api/research")
    def investigate(body: Question):
        # Resolve the local result in FastAPI's worker thread before committing HTTP headers.
        saved = None if body.force_research else store.recall(body.question)
        compare = not body.force_research and saved is None and store.has_entries()
        matches = None
        if saved is None and missing:
            # Only preflight ranking when needed to decide whether HTTP 503 applies.
            if compare and memory:
                try:
                    matches = memory.rank(body.question)
                except EmbeddingUnavailable:
                    raise HTTPException(503, "Install the local MiniLM model and restart AIG.") from None
            if not matches or ("LLM_API_KEY" in missing and not any(m.equivalent for m in matches)):
                reason = "New research requested." if body.force_research else "No directly reusable answer."
                raise HTTPException(503, f"{reason} Set {', '.join(missing)} in .env and restart the backend.")
        return StreamingResponse(
            respond(body.question, store, None if "TAVILY_API_KEY" in missing else search, model,
                    saved, body.force_research, memory, compare, matches),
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
