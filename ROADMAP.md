# AIG roadmap

The original seven-day project plan is organized here by milestone. A completed milestone has running code and a repeatable check. The remaining milestones describe proposed work.

## Completed

| Milestone | Delivered | Evidence |
| --- | --- | --- |
| Phase 1 — Research foundation | React workspace, streamed FastAPI research, provider adapters and transactional SQLite storage | Mocked acquisition, citation and rollback tests |
| Phase 2A — Persistent memory | Normalized recall, offline reads, versioned refresh, citation correction and configuration fixes | Restart, unchanged counts, zero provider calls on repeats, invalid citation rejection and failed refresh tests |
| Phase 2B — Semantic retrieval | Local MiniLM vectors, cosine ranking, narrow intent checks, saved-evidence synthesis and source lineage | Ten labeled retrieval cases, backfill and provenance tests, browser checks of match scores and answer origin |

The review ran 55 backend tests with no failures and a successful production build. Search and generation used test doubles. See the [changelog](CHANGELOG.md) and [AI concepts](AI_CONCEPTS.md) for implementation details and limits.

## Planned

| Milestone | Proposed work | Acceptance check |
| --- | --- | --- |
| Phase 3 — Evidence-linked concept graph | Define a small vocabulary of concepts and typed relationships. Store evidence for each edge. | Rebuild the same graph after restart. Follow an edge to its original excerpt and reject unsupported links. |
| Evidence quality | Evaluate stale or conflicting sources and show unresolved disagreements. | Test a fixed set of conflicting claims and inspect supporting excerpts. |
| Sandbox | Build one small deterministic task where a prior observation can affect a decision. | Compare runs with and without access to prior knowledge and explain each choice. |
| Evaluation and delivery | Expand paraphrase and near-miss cases, measure latency and provider usage, and rehearse installation. | Reproduce results from a clean checkout and report failed cases alongside successes. |

The current NetworkX graph only connects saved entries to source URLs. Concept visualization and autonomous topic selection remain future work. The Sandbox navigation item opens a placeholder.
