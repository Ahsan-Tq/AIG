import asyncio
import logging
import mimetypes
import os
import sqlite3
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import urlsplit

from dotenv import dotenv_values
from fastapi import FastAPI, HTTPException, Path as PathParam, Query
from fastapi.exceptions import RequestValidationError
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from .graph import KnowledgeGraph, evidence_for, index_claims, index_local
from .providers import ResearchError, configured_providers
from .research import respond
from .semantic import EmbeddingUnavailable, Memory, encode
from .store import Store

ROOT = Path(__file__).resolve().parents[1]
MAX_ID = 2**63 - 1  # SQLite integer limit
RecordId = Annotated[int, PathParam(le=MAX_ID)]
# Some Windows registries map .js to text/plain, which browsers refuse to run as a module.
mimetypes.add_type("text/javascript", ".js")


def trusted_origin(request):
    """Browsers name the calling page on writes. Only this app and local tools may write."""
    origin = request.headers.get("origin")
    if request.method in ("GET", "HEAD", "OPTIONS") or not origin:
        return True
    try:
        parts = urlsplit(origin)
        return (parts.hostname in ("localhost", "127.0.0.1", "::1")
                or bool(parts.netloc) and parts.netloc == request.headers.get("host"))
    except ValueError:
        return False


class ResetConfirmation(BaseModel):
    confirmation: Literal["RESET AIG MEMORY"]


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
    graph = KnowledgeGraph(store, encoder)
    backfill_lock = asyncio.Lock()
    app = FastAPI(title="AIG")
    search, model, missing = providers or configured_providers(config)

    from .experiments import install
    install(app, store, memory, model, search, missing)
    store.chamber_schema()
    @app.get("/api/chamber/memory/{memory_id}")
    def experience(memory_id: RecordId):
        rows=store.chamber_evidence(memory_id=memory_id)
        if not rows:raise HTTPException(404,"Unknown chamber memory.")
        return rows[0]

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request, exc):
        # Never echo the input. It can hold text that cannot be encoded in a reply.
        return JSONResponse({"detail": [{k: e[k] for k in ("type", "loc", "msg")} for e in exc.errors()]}, 422)

    @app.middleware("http")
    async def bind_generation(request, call_next):
        if not trusted_origin(request):
            return JSONResponse({"detail": "Requests from other websites are not allowed."}, 403)
        # Streaming responses and worker threads inherit the request context.
        token = store.request_generation.set(store.generation)
        try:
            return await call_next(request)
        finally:
            store.request_generation.reset(token)

    @app.post("/api/memory/reset")
    async def reset_memory(body: ResetConfirmation):
        try:
            backup = graph.reset()
        except (OSError, sqlite3.Error):
            raise HTTPException(503, "Reset failed. Existing memory was retained.") from None
        app.state.terminate_experiments()
        return {"backup": backup}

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
    def entry(entry_id: RecordId):
        result = store.get(entry_id)
        if result is None:
            raise HTTPException(404, "Entry not found.")
        return result

    @app.get("/api/graph/hierarchy")
    def hierarchy():
        return {"relation": "belongs_to", "roots": store.hierarchy()}

    @app.get("/api/graph")
    def overview():
        return graph.overview()

    @app.get("/api/graph/concepts/{concept_id}")
    def neighborhood(concept_id: RecordId, depth: int = Query(2, ge=1, le=3),
                     direction: Literal["in", "out", "both"] = "both"):
        result = graph.neighborhood(concept_id, depth, direction)
        if result is None:
            raise HTTPException(404, "Concept not found.")
        result["experiences"] = store.chamber_evidence(concept=concept_id)
        return result

    @app.get("/api/graph/concepts/{concept_id}/similar")
    def similar(concept_id: RecordId):
        try:
            candidates = graph.similar(concept_id)
        except EmbeddingUnavailable:
            raise HTTPException(503, "Local name comparison unavailable.") from None
        if candidates is None:
            raise HTTPException(404, "Concept not found.")
        return candidates

    @app.get("/api/graph/status")
    def graph_status():
        return store.sync_status()

    @app.post("/api/graph/local")
    def local_graph(entry_id: int | None = Query(None, ge=1, le=MAX_ID)):
        entry = store.get(entry_id) if entry_id is not None else None
        if entry_id is not None and entry is None:
            raise HTTPException(404, "Entry not found.")
        return index_local(store, entry)

    @app.post("/api/graph/backfill")
    async def backfill(limit: int = Query(3, ge=1, le=3),
                       entry_id: int | None = Query(None, ge=1, le=MAX_ID)):
        if backfill_lock.locked():
            raise HTTPException(409, "Graph indexing is already running.")
        async with backfill_lock:
            if entry_id is None:
                entries = await run_in_threadpool(store.pending_graph, limit)
            else:
                saved = await run_in_threadpool(store.get, entry_id)
                if saved is None:
                    raise HTTPException(404, "Entry not found.")
                entries = [saved]
            if not entries:
                return {"reviewed": 0, "claims": 0}
            if "LLM_API_KEY" in missing:
                raise HTTPException(503, "Set LLM_API_KEY and restart AIG to index saved evidence.")
            # Dense, batch-local IDs keep identical citation numbers in different entries isolated.
            evidence = {}
            for entry in entries:
                for source in entry["sources"][:5]:
                    reference, excerpt = evidence_for(entry, source)
                    evidence[len(evidence) + 1] = (reference, excerpt)
            payload = [{"id": i, "excerpt": text[:1000]} for i, (_, text) in evidence.items()]
            try:
                proposed = await model.extract(payload) if payload else []
                count = await run_in_threadpool(index_claims, store, entries, evidence, proposed)
            except ResearchError as exc:
                raise HTTPException(502, str(exc)) from None
            except (ValueError, sqlite3.Error):
                raise HTTPException(502, "Could not verify the graph response. Entries remain pending.") from None
            return {"reviewed": len(entries), "claims": count}

    dist = ROOT / "frontend" / "dist"
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True))
    return app
