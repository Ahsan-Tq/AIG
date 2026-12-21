import sqlite3
import unicodedata
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path

import networkx as nx


def question_key(text: str) -> str:
    """Preserve internal punctuation and operators such as C++ and C#."""
    folded = unicodedata.normalize("NFC", text.casefold())
    compact = " ".join(folded.split())
    return compact.rstrip(" ?!.？。！") or compact


@dataclass(frozen=True)
class Source:
    title: str
    url: str
    excerpt: str
    original: tuple[int, int] | None = None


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
                CREATE TABLE IF NOT EXISTS memory_vectors (
                    entry_id INTEGER NOT NULL REFERENCES entries(id),
                    model TEXT NOT NULL,
                    question_vector BLOB NOT NULL,
                    answer_vector BLOB NOT NULL,
                    PRIMARY KEY (entry_id, model)
                );
                CREATE TABLE IF NOT EXISTS source_lineage (
                    entry_id INTEGER NOT NULL,
                    number INTEGER NOT NULL,
                    original_entry INTEGER NOT NULL,
                    original_number INTEGER NOT NULL,
                    PRIMARY KEY (entry_id, number),
                    FOREIGN KEY (entry_id, number) REFERENCES sources(entry_id, number),
                    FOREIGN KEY (original_entry, original_number) REFERENCES sources(entry_id, number)
                );
                CREATE TABLE IF NOT EXISTS concepts (
                    id INTEGER PRIMARY KEY,
                    canonical TEXT NOT NULL UNIQUE,
                    name TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS relationships (
                    id INTEGER PRIMARY KEY,
                    subject INTEGER NOT NULL REFERENCES concepts(id),
                    predicate TEXT NOT NULL,
                    object INTEGER NOT NULL REFERENCES concepts(id),
                    negated INTEGER NOT NULL CHECK(negated IN (0, 1)),
                    CHECK(subject != object),
                    UNIQUE(subject, predicate, object, negated)
                );
                CREATE TABLE IF NOT EXISTS relationship_evidence (
                    relationship_id INTEGER NOT NULL REFERENCES relationships(id),
                    entry_id INTEGER NOT NULL,
                    number INTEGER NOT NULL,
                    quote TEXT NOT NULL,
                    PRIMARY KEY (relationship_id, entry_id, number, quote),
                    FOREIGN KEY (entry_id, number) REFERENCES sources(entry_id, number)
                );
                CREATE TABLE IF NOT EXISTS local_graph_reviews (
                    entry_id INTEGER PRIMARY KEY REFERENCES entries(id)
                );
                CREATE TABLE IF NOT EXISTS graph_reviews (
                    entry_id INTEGER PRIMARY KEY REFERENCES entries(id)
                );
            """)

    def connect(self):
        db = sqlite3.connect(self.path)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        return db

    def save(self, question: str, answer: str, sources: dict[int, Source], vectors=None) -> dict:
        with closing(self.connect()) as db, db:
            entry_id = db.execute(
                "INSERT INTO entries (question, answer) VALUES (?, ?)", (question, answer)
            ).lastrowid
            db.executemany(
                "INSERT INTO sources VALUES (?, ?, ?, ?, ?)",
                [(entry_id, n, s.title, s.url, s.excerpt) for n, s in sources.items()],
            )
            db.executemany(
                "INSERT INTO source_lineage VALUES (?, ?, ?, ?)",
                [(entry_id, n, *s.original) for n, s in sources.items() if s.original],
            )
            if vectors is not None:
                db.execute("INSERT INTO memory_vectors VALUES (?, ?, ?, ?)", (entry_id, *vectors))
            return self._entry(db, entry_id)

    def has_entries(self):
        with closing(self.connect()) as db:
            return db.execute("SELECT 1 FROM entries LIMIT 1").fetchone() is not None

    def unindexed(self, model):
        with closing(self.connect()) as db:
            return db.execute("""
                SELECT id, question, answer FROM entries e
                WHERE NOT EXISTS (SELECT 1 FROM memory_vectors v
                                  WHERE v.entry_id=e.id AND v.model=?)
                ORDER BY id LIMIT 16
            """, (model,)).fetchall()

    def add_vectors(self, rows):
        with closing(self.connect()) as db, db:
            db.executemany("INSERT OR IGNORE INTO memory_vectors VALUES (?, ?, ?, ?)", rows)

    def vectors(self, model):
        with closing(self.connect()) as db:
            return db.execute("""
                SELECT e.id, e.question, v.question_vector, v.answer_vector
                FROM entries e JOIN memory_vectors v ON v.entry_id=e.id
                WHERE v.model=? ORDER BY e.id DESC
            """, (model,)).fetchall()

    @staticmethod
    def _entry(db, entry_id):
        row = db.execute("SELECT * FROM entries WHERE id = ?", (entry_id,)).fetchone()
        if row is None:
            return None
        sources = db.execute(
            """SELECT number, title, url, excerpt, original_entry, original_number
               FROM sources LEFT JOIN source_lineage USING(entry_id, number)
               WHERE entry_id = ? ORDER BY number""",
            (entry_id,),
        )
        return {**row, "sources": [{k: s[k] for k in s.keys() if s[k] is not None} for s in sources]}

    def get(self, entry_id: int):
        with closing(self.connect()) as db:
            return self._entry(db, entry_id)

    def recall(self, question: str) -> dict | None:
        # Compare original questions on read so pre-Phase 2 rows need no migration.
        with closing(self.connect()) as db:
            db.create_function("question_key", 1, question_key, deterministic=True)
            row = db.execute(
                "SELECT id FROM entries WHERE question_key(question) = ? ORDER BY id DESC LIMIT 1",
                (question_key(question),),
            ).fetchone()
            return self._entry(db, row["id"]) if row else None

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

    def pending_graph(self, limit, *, local=False):
        table = "local_graph_reviews" if local else "graph_reviews"
        with closing(self.connect()) as db:
            rows = db.execute(f"""
                SELECT id FROM entries LEFT JOIN {table} ON entry_id=id
                WHERE entry_id IS NULL ORDER BY id LIMIT ?
            """, (limit,)).fetchall()
            return [self._entry(db, row["id"]) for row in rows]

    def save_relationships(self, reviewed, claims, *, local=False):
        """Append verified claims, original evidence and review markers atomically."""
        with closing(self.connect()) as db, db:
            for claim in claims:
                original = db.execute(
                    "SELECT excerpt FROM sources WHERE entry_id=? AND number=?", claim.reference
                ).fetchone()
                if not original or claim.quote not in original["excerpt"]:
                    raise sqlite3.IntegrityError("Graph quote missing from original source")
                nodes = []
                for key, name in (claim.subject, claim.object):
                    db.execute("INSERT OR IGNORE INTO concepts(canonical,name) VALUES (?,?)", (key, name))
                    nodes.append(db.execute("SELECT id FROM concepts WHERE canonical=?", (key,)).fetchone()[0])
                values = (nodes[0], claim.predicate, nodes[1], claim.negated)
                db.execute("""
                    INSERT INTO relationships(subject,predicate,object,negated) VALUES (?,?,?,?)
                    ON CONFLICT(subject,predicate,object,negated) DO NOTHING
                """, values)
                edge = db.execute("""
                    SELECT id FROM relationships WHERE subject=? AND predicate=? AND object=? AND negated=?
                """, values).fetchone()[0]
                db.execute("""
                    INSERT INTO relationship_evidence VALUES (?,?,?,?) ON CONFLICT DO NOTHING
                """, (edge, *claim.reference, claim.quote))
            table = "local_graph_reviews" if local else "graph_reviews"
            db.executemany(f"INSERT OR IGNORE INTO {table} VALUES (?)", [(i,) for i in reviewed])

    def graph_delta(self, after):
        with closing(self.connect()) as db:
            db.execute("BEGIN")
            rows = db.execute("""
                SELECT r.*, s.name AS subject_name, o.name AS object_name
                FROM relationships r JOIN concepts s ON s.id=r.subject JOIN concepts o ON o.id=r.object
                WHERE r.id>? ORDER BY r.id
            """, (after,)).fetchall()
            pending = db.execute("SELECT (SELECT count(*) FROM entries) - (SELECT count(*) FROM graph_reviews)")
            return rows, pending.fetchone()[0]

    def concept_evidence(self, concept):
        with closing(self.connect()) as db:
            return [dict(row) for row in db.execute("""
                SELECT relationship_id, e.entry_id, e.number, quote, title, url, excerpt
                FROM relationship_evidence e JOIN sources USING(entry_id,number)
                JOIN relationships r ON r.id=relationship_id
                WHERE r.subject=? OR r.object=? ORDER BY relationship_id, e.entry_id, e.number
            """, (concept, concept))]
