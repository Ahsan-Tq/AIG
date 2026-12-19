import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

from .store import Store

ROOT = Path(__file__).resolve().parents[1]


def create_app(db_path: Path | None = None):
    load_dotenv(ROOT / ".env", interpolate=False)
    store = Store(db_path or ROOT / os.getenv("AIG_DB", "data/aig.sqlite3"))
    app = FastAPI(title="AIG")

    @app.get("/api/health")
    def health():
        return {"status": "online"}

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
