# Seven-day delivery plan

The scope is one local agent, one research path and one small repeatable simulation. Each day ends with a demonstrable result.

| Day | Milestone | Acceptance check |
| --- | --- | --- |
| 1 | Phase 1 foundation | Build the app, test acquisition and restart, reject missing credentials. Live provider verification needs keys. |
| 2 | Persistent memory and recall (implemented) | Normalized repeats reuse the latest answer and citations without provider requests. Explicit refresh keeps history. |
| 2B | Semantic memory (implemented) | Rank local question and answer vectors, distinguish rewrites from related questions, reuse cited evidence and search for gaps. Verify recall and provenance after restart. |
| 3 | Build a concept graph | Extract a small set of evidence-linked concepts. Rebuild NetworkX edges from SQLite after restart. |
| 4 | Evaluate evidence conflicts | Review follow-up answers for contradictory claims and stale evidence. Keep disagreements visible. |
| 5 | Implement one Sandbox task | Use an explicit rule learned from evidence to choose a move in a small deterministic environment. Record the decision. |
| 6 | Evaluate and harden | Replay a fixed set with memory disabled and enabled. Check decisions, citation support, provider failures and latency. |
| 7 | Package and rehearse | Reproduce installation from a clean checkout. Prepare a short demo, limitations, results and AI disclosure. |

If time is tight, keep exact-match recall, a small hand-reviewed concept vocabulary and one environment. Defer broad autonomous exploration and graph visualization. Keep live results separate from labeled fixtures.
