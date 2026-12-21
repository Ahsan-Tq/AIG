# AIG changelog

Milestones follow the Git history. Phase 2A is the persistent recall milestone previously called Phase 2. The commit links identify the implementation reviewed for each phase.

## Phase 2B — Semantic memory and evidence reuse

[6eb72bb](https://github.com/Ahsan-Tq/AIG/commit/6eb72bb118b2768ada14692228ac4eddddcb9406)

- Added CPU-only MiniLM inference, versioned question and answer embeddings in SQLite and incremental backfill for older records.
- Kept normalized recall first. Ranked up to three candidates using cosine similarity and added a separate intent check for direct reuse.
- Added synthesis from saved excerpts and a single web search when the model declares a gap. Reused citations retain their original entry and source number.
- Displayed similarity scores, source lineage and distinct labels for direct recall, synthesis, combined evidence and new research.
- Added tests covering ranking, offline reuse, restarts, evidence gaps, provenance and the ten-question MiniLM evaluation.

**Upgrade.** Install the Python dependencies and cache the pinned model once using the [setup guide](README.md#run-locally). The default candidate threshold is 0.55. Startup adds two tables and fills missing vectors. Existing entries and sources stay intact.

## Phase 2A — Persistent memory and recall

[100f553](https://github.com/Ahsan-Tq/AIG/commit/100f553b4161d7486cfc3295072e1764e8be6e95)

- Added normalized question lookup before provider checks. A repeat returns the latest saved answer and original citations without creating a record or using providers.
- Added **Research again** and retained previous versions after successful and failed refresh attempts.
- Resolved configuration relative to the repository root, handled blank process variables and added tests for Groq-compatible requests and quota errors.
- Normalized individual, grouped and range citations, rejected unknown IDs and allowed one correction with the same evidence.

## Phase 1 — Research foundation

- `ad03776` initialized FastAPI, SQLite and the Vite toolchain.
- `300a144` added streamed web research, citation checks and durable writes.
- `9c8a287` added the React workspace, activity feed and cited knowledge browser.
- `715d835` documented the setup, scope and project plan.

## Verification through Phase 2B

The review of `6eb72bb` ran 55 backend tests with zero failures and one Starlette TestClient deprecation warning. TypeScript and the Vite production build passed. The real local MiniLM model matched all ten development labels. External search and generation were mocked. The [roadmap](ROADMAP.md) tracks unimplemented work.
