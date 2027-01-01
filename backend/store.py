import json
import re
import sqlite3
import unicodedata
from contextlib import closing, contextmanager
from contextvars import ContextVar
from threading import Lock
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

import networkx as nx

from .taxonomy import DOMAINS, classify, tree
from .entities import predicate_label, resolve, valid_endpoints


def question_key(text: str) -> str:
    """Preserve internal punctuation and operators such as C++ and C#."""
    folded = unicodedata.normalize("NFC", text.casefold())
    compact = " ".join(folded.split())
    key = compact
    while key and key[-1] in " ?!.？。！":
        # A factorial such as 5! or n! is part of the question, not emphasis.
        if key[-1] == "!" and re.search(r"(?:\d|\)|(?<!\w)[b-hj-z])!$", key):
            break
        key = key[:-1]
    return key or compact


# Words that say nothing about the subject of a memory.
STOPWORDS = frozenset("""a about am an and any are as at be been but by can could did do does for from had has
have he her him his how i if in into is it its just like many me more most much my no not of on or our please
she should so some tell than that the their them then there these they this those to up us was we were what when
where which who why will with would you your""".split())


def content_words(text):
    """Whole, lightly singularized words. Substrings never count as matches."""
    words = re.findall(r"\w+", text.casefold())
    return {w[:-1] if len(w) > 3 and w.endswith("s") and not w.endswith("ss") else w
            for w in words if w not in STOPWORDS}


@dataclass(frozen=True)
class Source:
    title: str
    url: str
    excerpt: str
    original: tuple[int, int] | None = None


class Store:
    def __init__(self, path: Path):
        self.generation = 0
        self.request_generation = ContextVar("memory_generation", default=None)
        self.writer = Lock()
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self.connect()) as db:
            db.execute("BEGIN IMMEDIATE")
            tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            legacy = "concepts" in tables and "concept_aliases" not in tables
            upgrade = "concepts" in tables and "categories" not in tables
            if legacy or upgrade or ("entries" in tables and "topic_scans" not in tables):
                self._backup()
            if legacy:
                for table in ("concepts", "relationships", "relationship_evidence"):
                    db.execute(f"ALTER TABLE {table} RENAME TO legacy_{table}")
            # executescript implicitly commits an open transaction. Keep schema and
            # consolidation in a single transaction so a failed migration rolls back.
            schema = """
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
                    name TEXT NOT NULL,
                    kind TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS concept_aliases (
                    concept_id INTEGER NOT NULL REFERENCES concepts(id),
                    alias TEXT NOT NULL,
                    PRIMARY KEY (concept_id, alias)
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
                CREATE TABLE IF NOT EXISTS categories (
                    id INTEGER PRIMARY KEY,
                    parent INTEGER REFERENCES categories(id),
                    name TEXT NOT NULL,
                    UNIQUE(parent, name COLLATE NOCASE)
                );
                CREATE UNIQUE INDEX IF NOT EXISTS domain_name ON categories(name) WHERE parent IS NULL;
                CREATE TABLE IF NOT EXISTS belongs_to (
                    concept INTEGER NOT NULL REFERENCES concepts(id),
                    category INTEGER NOT NULL REFERENCES categories(id),
                    PRIMARY KEY(concept, category)
                );
                CREATE TABLE IF NOT EXISTS topic_scans (
                    entry_id INTEGER PRIMARY KEY REFERENCES entries(id)
                );
                CREATE TABLE IF NOT EXISTS topic_evidence (
                    owner INTEGER NOT NULL REFERENCES entries(id),
                    concept INTEGER NOT NULL REFERENCES concepts(id),
                    entry_id INTEGER NOT NULL,
                    number INTEGER NOT NULL,
                    quote TEXT NOT NULL,
                    PRIMARY KEY(owner, concept, entry_id, number),
                    FOREIGN KEY(entry_id, number) REFERENCES sources(entry_id, number)
                );
                CREATE TABLE IF NOT EXISTS local_graph_reviews (
                    entry_id INTEGER PRIMARY KEY REFERENCES entries(id)
                );
                CREATE TABLE IF NOT EXISTS graph_reviews (
                    entry_id INTEGER PRIMARY KEY REFERENCES entries(id)
                );
            """
            for statement in schema.split(";"):
                if statement.strip():
                    db.execute(statement)
            if legacy:
                self._consolidate(db)
            if "categories" not in tables:
                db.executemany("INSERT INTO categories(name) VALUES (?)", [(d,) for d in DOMAINS])
                for row in db.execute("SELECT id FROM relationships ORDER BY id"):
                    self._organize(db, row[0])
            db.commit()

    @staticmethod
    def _organize(db, edge):
        row = db.execute("""
            SELECT s.id, o.id, s.name, r.predicate, o.name, r.negated
            FROM relationships r JOIN concepts s ON s.id=r.subject
            JOIN concepts o ON o.id=r.object WHERE r.id=?
        """, (edge,)).fetchone()
        for concept, paths in zip(tuple(row)[:2], classify(*tuple(row)[2:])):
            Store._categorize(db, concept, paths)

    @staticmethod
    def _categorize(db, concept, paths):
        for path in sorted(paths):
            parent = None
            for name in path:
                match = db.execute("SELECT id FROM categories WHERE parent IS ? AND name=? COLLATE NOCASE",
                                   (parent, name)).fetchone()
                parent = match[0] if match else db.execute(
                    "INSERT INTO categories(parent,name) VALUES (?,?)", (parent, name)).lastrowid
            db.execute("INSERT OR IGNORE INTO belongs_to VALUES (?,?)", (concept, parent))

    def hierarchy(self):
        with closing(self.connect()) as db:
            db.execute("BEGIN")
            return tree(db.execute("SELECT id,parent,name FROM categories ORDER BY id"),
                        db.execute("SELECT category,concept FROM belongs_to"))

    def entry_topics(self):
        with closing(self.connect()) as db:
            return db.execute("""
                WITH RECURSIVE ancestors(concept,category) AS (
                    SELECT concept,category FROM belongs_to
                    UNION
                    SELECT a.concept,c.parent FROM ancestors a JOIN categories c ON c.id=a.category
                    WHERE c.parent IS NOT NULL
                )
                SELECT DISTINCT e.entry_id, c.name, n.name
                FROM ancestors a JOIN categories c ON c.id=a.category
                JOIN concepts n ON n.id=a.concept
                JOIN relationships r ON a.concept IN (r.subject,r.object)
                JOIN relationship_evidence e ON e.relationship_id=r.id
                WHERE c.parent IS NOT NULL
            """).fetchall()

    def _backup(self, reason="graph-upgrade"):
        folder = self.path.parent / "backups"
        folder.mkdir(exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        target = folder / f"{self.path.stem}-before-{reason}-{stamp}.sqlite3"
        target.touch(exist_ok=False)
        # The caller holds a reserved writer lock. Read the pre-migration snapshot
        # through a separate connection before any schema changes.
        with closing(self.connect()) as src, closing(sqlite3.connect(target)) as dest:
            src.backup(dest)
            if (dest.execute("PRAGMA integrity_check").fetchall() != [("ok",)]
                    or dest.execute("PRAGMA foreign_key_check").fetchone()):
                raise sqlite3.IntegrityError("Graph backup failed verification")

        return target

    @contextmanager
    def write(self):
        with self.writer, closing(self.connect()) as db, db:
            generation = self.request_generation.get()
            if generation is not None and generation != self.generation:
                raise sqlite3.OperationalError("Memory reset cancelled this write.")
            yield db

    def reset(self):
        with self.writer, closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            present = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            backup = self._backup("memory-reset")
            try:
                # Children first. Upgraded databases also hold archives from retired
                # versions. The legacy evidence still references saved sources.
                for table in ("legacy_relationship_evidence", "legacy_relationships", "legacy_concepts",
                              "episodes", "experiment", "scenarios",
                              "chamber_memory", "relationship_evidence", "topic_evidence",
                              "topic_scans", "graph_reviews", "local_graph_reviews", "belongs_to",
                              "relationships", "concept_aliases", "concepts", "source_lineage",
                              "memory_vectors", "sources", "entries"):
                    if table in present:
                        db.execute("DELETE FROM " + table)
                db.execute("DELETE FROM categories WHERE parent IS NOT NULL")
                if db.execute("PRAGMA foreign_key_check").fetchone():
                    raise sqlite3.IntegrityError("Invalid reset")
                db.commit()
            except sqlite3.Error:
                # Nothing was deleted, so the extra copy has no purpose.
                db.rollback()
                backup.unlink(missing_ok=True)
                raise
            self.generation += 1
            return backup.name

    @staticmethod
    def _node(db, alias):
        key, name, kind = resolve(alias)
        db.execute("""
            INSERT INTO concepts(canonical,name,kind) VALUES (?,?,?)
            ON CONFLICT(canonical) DO NOTHING
        """, (key, name, kind))
        node = db.execute("SELECT id FROM concepts WHERE canonical=?", (key,)).fetchone()[0]
        db.execute("INSERT OR IGNORE INTO concept_aliases VALUES (?,?)", (node, alias))
        return node

    @staticmethod
    def _edge(db, subject, predicate, obj, negated):
        kind = db.execute("SELECT kind FROM concepts WHERE id=?", (obj,)).fetchone()[0]
        values = (subject, predicate_label(predicate, kind), obj, negated)
        db.execute("""
            INSERT INTO relationships(subject,predicate,object,negated) VALUES (?,?,?,?)
            ON CONFLICT(subject,predicate,object,negated) DO NOTHING
        """, values)
        return db.execute("""
            SELECT id FROM relationships WHERE subject=? AND predicate=? AND object=? AND negated=?
        """, values).fetchone()[0]

    @classmethod
    def _consolidate(cls, db):
        """Retain the old graph verbatim and materialize its canonical equivalent once."""
        aliases = {row["id"]: row["name"] for row in
                   db.execute("SELECT id,name FROM legacy_concepts ORDER BY id")}
        for row in db.execute("SELECT * FROM legacy_relationships ORDER BY id"):
            left, right = aliases[row["subject"]], aliases[row["object"]]
            if not valid_endpoints(left, row["predicate"], right):
                continue
            subject, obj = cls._node(db, left), cls._node(db, right)
            if subject == obj:
                # The historical triple and its quotes remain in the legacy tables.
                continue
            edge = cls._edge(db, subject, row["predicate"], obj, row["negated"])
            db.execute("""
                INSERT OR IGNORE INTO relationship_evidence
                SELECT ?,entry_id,number,quote FROM legacy_relationship_evidence
                WHERE relationship_id=?
            """, (edge, row["id"]))
        if db.execute("PRAGMA foreign_key_check").fetchone():
            raise sqlite3.IntegrityError("Invalid evidence in graph migration")

    def connect(self):
        db = sqlite3.connect(self.path)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        return db

    def save(self, question: str, answer: str, sources: dict[int, Source], vectors=None) -> dict:
        with self.write() as db:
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
        with self.write() as db:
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
        table = "topic_scans" if local else "graph_reviews"
        with closing(self.connect()) as db:
            rows = db.execute(f"""
                SELECT id FROM entries LEFT JOIN {table} ON entry_id=id
                WHERE entry_id IS NULL ORDER BY id LIMIT ?
            """, (limit,)).fetchall()
            return [self._entry(db, row["id"]) for row in rows]

    def sync_status(self):
        with closing(self.connect()) as db:
            return [dict(r) for r in db.execute("""
                SELECT e.id, e.question,
                    (SELECT min(t.concept) FROM topic_evidence t WHERE t.owner=e.id) AS concept,
                    EXISTS(SELECT 1 FROM graph_reviews g WHERE g.entry_id=e.id) AS reviewed,
                    CASE
                    WHEN s.entry_id IS NULL THEN 'pending'
                    WHEN EXISTS(SELECT 1 FROM topic_evidence t WHERE t.owner=e.id) THEN 'indexed'
                    WHEN EXISTS(SELECT 1 FROM relationship_evidence v WHERE v.entry_id=e.id) THEN 'claims'
                    ELSE 'unresolved' END AS status
                FROM entries e LEFT JOIN topic_scans s ON s.entry_id=e.id ORDER BY e.id DESC
            """)]

    def topic_sources(self, node):
        with closing(self.connect()) as db:
            return [dict(r) for r in db.execute("""
                SELECT DISTINCT entry_id, number, quote, title, url, excerpt
                FROM topic_evidence JOIN sources USING(entry_id, number)
                WHERE concept=? ORDER BY entry_id,number
            """, (node,))]

    def save_relationships(self, reviewed, claims, *, local=False, mentions=()):
        """Append verified claims, original evidence and review markers atomically."""
        with self.write() as db:
            for claim in claims:
                original = db.execute(
                    "SELECT excerpt FROM sources WHERE entry_id=? AND number=?", claim.reference
                ).fetchone()
                if not original or claim.quote not in original["excerpt"]:
                    raise sqlite3.IntegrityError("Graph quote missing from original source")
                subject = self._node(db, claim.subject[1])
                obj = self._node(db, claim.object[1])
                if subject == obj:
                    raise ValueError("A relationship must have distinct endpoints")
                edge = self._edge(db, subject, claim.predicate, obj, claim.negated)
                self._organize(db, edge)
                db.execute("""
                    INSERT INTO relationship_evidence VALUES (?,?,?,?) ON CONFLICT DO NOTHING
                """, (edge, *claim.reference, claim.quote))
            for owner, alias, reference, quote, paths in mentions:
                source = db.execute("SELECT excerpt FROM sources WHERE entry_id=? AND number=?", reference).fetchone()
                if not source or quote not in source[0] or resolve(quote)[0] != resolve(alias)[0]:
                    raise sqlite3.IntegrityError("Topic absent from original source")
                concept = self._node(db, quote)
                self._node(db, alias)
                db.execute("INSERT OR IGNORE INTO topic_evidence VALUES (?,?,?,?,?)",
                           (owner, concept, *reference, quote))
                if paths or not db.execute("SELECT 1 FROM belongs_to WHERE concept=?", (concept,)).fetchone():
                    self._categorize(db, concept, paths or {(DOMAINS[7], "General Topics")})
            if local:
                db.executemany("INSERT OR IGNORE INTO topic_scans VALUES (?)", [(i,) for i in reviewed])
            table = "local_graph_reviews" if local else "graph_reviews"
            db.executemany(f"INSERT OR IGNORE INTO {table} VALUES (?)", [(i,) for i in reviewed])

    def graph_delta(self, after):
        with closing(self.connect()) as db:
            db.execute("BEGIN")
            rows = db.execute("""
                SELECT r.*, s.name AS subject_name, o.name AS object_name,
                       s.kind AS subject_kind, o.kind AS object_kind
                FROM relationships r JOIN concepts s ON s.id=r.subject JOIN concepts o ON o.id=r.object
                WHERE r.id>? ORDER BY r.id
            """, (after,)).fetchall()
            pending = db.execute("SELECT (SELECT count(*) FROM entries) - (SELECT count(*) FROM graph_reviews)")
            topics = db.execute("""
                SELECT id, name, kind FROM concepts c
                WHERE EXISTS (SELECT 1 FROM topic_evidence t WHERE t.concept=c.id)
            """).fetchall()
            return rows, pending.fetchone()[0], topics

    def aliases(self, node):
        with closing(self.connect()) as db:
            return [row[0] for row in db.execute(
                "SELECT alias FROM concept_aliases WHERE concept_id=? ORDER BY alias", (node,)
            )]

    def concept_evidence(self, concept):
        with closing(self.connect()) as db:
            return [dict(row) for row in db.execute("""
                SELECT relationship_id, e.entry_id, e.number, quote, title, url, excerpt
                FROM relationship_evidence e JOIN sources USING(entry_id,number)
                JOIN relationships r ON r.id=relationship_id
                WHERE r.subject=? OR r.object=? ORDER BY relationship_id, e.entry_id, e.number
            """, (concept, concept))]

    def chamber_concepts(self, query):
        query = " ".join(re.findall(r"[\w+#'’-]+", query))
        with closing(self.connect()) as db:
            return [dict(r) for r in db.execute("""
                SELECT DISTINCT c.id,c.name FROM concepts c JOIN concept_aliases a ON c.id=a.concept_id
                WHERE instr(' '||lower(?)||' ', ' '||lower(a.alias)||' ')>0
                ORDER BY length(c.name) DESC LIMIT 3""",(query,))]

    def chamber_evidence(self, concept=None, memory_id=None):
        with closing(self.connect()) as db:
            return [dict(r) for r in db.execute("""SELECT m.* FROM chamber_memory m
                JOIN relationships r ON r.id=m.relationship WHERE
                (m.id=? OR (r.subject=? OR r.object=?)) ORDER BY m.id DESC LIMIT 30""",
                (memory_id,concept,concept))]

    def chamber_schema(self):
        with self.write() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS chamber_memory(
                id INTEGER PRIMARY KEY, experiment TEXT NOT NULL, instance TEXT,
                topic TEXT NOT NULL, action TEXT NOT NULL, finding TEXT NOT NULL,
                source TEXT NOT NULL, observed TEXT NOT NULL, relationship INTEGER REFERENCES relationships(id),
                created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(topic,action,finding,source))""")

    def chamber_save(self, experiment, instance, topic, action, finding, source, observation, *, origin="Observation Chamber"):
        with self.write() as db:
            row=db.execute("""INSERT INTO chamber_memory(experiment,instance,topic,action,finding,source,observed)
                VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id""",
                (experiment,instance,topic,action,finding,source,json.dumps(observation))).fetchone()
            if not row:return None
            subject=self._node(db,origin)
            obj=self._node(db,topic)
            edge=self._edge(db,subject,"records user testimony about" if source=="USER_TAUGHT" else "records simulated observations of",obj,False)
            self._organize(db,edge)
            db.execute("UPDATE chamber_memory SET relationship=? WHERE id=?",(edge,row[0]))
            return row[0]

    def chamber_recall(self, query, limit=5):
        """Rank memories by shared subject words. Topic matches count double."""
        terms = content_words(query)
        if not terms:
            return []
        ranked = []
        for row in self.chamber_recent(None):
            score = 2*len(terms & content_words(row["topic"])) + len(terms & content_words(row["finding"]))
            if score:
                ranked.append((score, row["id"], row))
        ranked.sort(key=lambda item: item[:2], reverse=True)
        return [row for _, _, row in ranked[:limit]]

    def chamber_recent(self, limit=3):
        with closing(self.connect()) as db:
            return [dict(r) for r in db.execute(
                "SELECT id,topic,action,finding,source,relationship,created_at FROM chamber_memory "
                "ORDER BY id DESC LIMIT ?", (-1 if limit is None else limit,))]
