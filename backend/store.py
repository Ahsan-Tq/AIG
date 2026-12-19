import sqlite3
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path

import networkx as nx


@dataclass(frozen=True)
class Source:
    title: str
    url: str
    excerpt: str


class Store:
    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self.connect()) as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS entries (
                    id INTEGER PRIMARY KEY,
                    question TEXT NOT NULL,
                    answer TEXT NOT NULL,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS sources (
                    entry_id INTEGER NOT NULL REFERENCES entries(id),
                    number INTEGER NOT NULL,
                    title TEXT NOT NULL,
                    url TEXT NOT NULL,
                    excerpt TEXT NOT NULL,
                    PRIMARY KEY (entry_id, number)
                );
            """)

    def connect(self):
        db = sqlite3.connect(self.path)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        return db

    def save(self, question: str, answer: str, sources: dict[int, Source]) -> dict:
        with closing(self.connect()) as db, db:
            entry_id = db.execute(
                "INSERT INTO entries (question, answer) VALUES (?, ?)", (question, answer)
            ).lastrowid
            db.executemany(
                "INSERT INTO sources VALUES (?, ?, ?, ?, ?)",
                [(entry_id, n, s.title, s.url, s.excerpt) for n, s in sources.items()],
            )
            return self._entry(db, entry_id)

    @staticmethod
    def _entry(db, entry_id):
        row = db.execute("SELECT * FROM entries WHERE id = ?", (entry_id,)).fetchone()
        if row is None:
            return None
        sources = db.execute(
            "SELECT number, title, url, excerpt FROM sources WHERE entry_id = ? ORDER BY number",
            (entry_id,),
        )
        return {**row, "sources": [dict(s) for s in sources]}

    def get(self, entry_id: int):
        with closing(self.connect()) as db:
            return self._entry(db, entry_id)

    def library(self):
        # Project provenance from the durable rows, keeping full answers out of the list.
        with closing(self.connect()) as db:
            db.execute("BEGIN")
            entries = db.execute(
                "SELECT id, question, created_at FROM entries ORDER BY id DESC"
            ).fetchall()
            graph = nx.Graph()
            graph.add_edges_from(db.execute("SELECT entry_id, url FROM sources"))
            return {
                "count": len(entries),
                "unique_sources": sum(isinstance(n, str) for n in graph),
                "entries": [dict(e) for e in entries],
            }
