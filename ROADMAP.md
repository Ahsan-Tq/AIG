# AIG roadmap

The original seven-day project plan is organized here by milestone. A completed milestone has running code and a repeatable check. The remaining milestones describe proposed work.

## Completed

| Milestone | Delivered | Evidence |
| --- | --- | --- |
| Phase 1 — Research foundation | React workspace, streamed FastAPI research, provider adapters and transactional SQLite storage | Mocked acquisition, citation and rollback tests |
| Phase 2A — Persistent memory | Normalized recall, offline reads, versioned refresh, citation correction and configuration fixes | Restart, unchanged counts, zero provider calls on repeats, invalid citation rejection and failed refresh tests |
| Phase 2B — Semantic retrieval | Local MiniLM vectors, cosine ranking, narrow intent checks, saved-evidence synthesis and source lineage | Ten labeled retrieval cases, backfill and provenance tests, browser checks of match scores and answer origin |
| Phase 2C — Evidence-backed network | Groq proposes triples, SQLite preserves evidence and NetworkX supports traversal. Knowledge displays explicit claims, related concepts and possible conflicts. | 32 graph tests and a browser exercise covering acquisition, backfill, navigation and original sources |
| Phase 2C refinement — Entity resolution | Canonical names, stored aliases, advisory local similarity, backed-up graph upgrade and labeled arrows with evidence | 28 additional resolution and migration cases, repeated startup, a verified local upgrade and browser inspection |
| Hierarchical memory | Eight roots, incremental classification, local category ranking and expandable branches | 15 taxonomy cases plus browser checks of focus, evidence and reset |
| Monochrome workspace and spatial memory | Interactive research portrait, 3D branch navigation and accessible 2D fallback | Five layout tests, live browser inspection, simulated WebGL outage and RTX 3060 camera timing |
| Graph synchronization and navigation | Cited topic mentions, automatic local reconciliation, recovery controls and reversible camera navigation | Seven synchronization cases, four camera and breadcrumb tests, two-tab browser check and SQLite comparison after migration |
| Phase 3 — Autonomous Sandbox | One seeded isometric habitat, utility policy, A*, local trial learning, real-time observation and editing | Eight sandbox tests, repeated 120-step trials and browser checks of playback, retention, camera and edits |

The latest review ran 148 backend tests with no failures and a successful production build. Search and generation used test doubles. See the [changelog](CHANGELOG.md) and [AI concepts](AI_CONCEPTS.md) for implementation details and limits.

## Planned

| Milestone | Proposed work | Acceptance check |
| --- | --- | --- |
| Evidence quality | Measure missed aliases and false merges on labeled terms. Evaluate stale evidence and conflicts beyond explicit negation and single-value checks. | Test a fixed set of conflicting claims and inspect supporting excerpts. |
| Evaluation and delivery | Expand paraphrase and near-miss cases, measure latency and provider usage, and rehearse installation. | Reproduce results from a clean checkout and report failed cases alongside successes. |

Phase 2C delivers the graph milestone formerly proposed for Phase 3. The next milestone is a labeled evaluation of extraction quality and conflict handling. Formal logical inference and autonomous topic selection remain future work.
