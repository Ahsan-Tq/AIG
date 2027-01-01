# AIG changelog

## Submission release

Fixed after a full review. The features and visual design are unchanged.

- Reset now works on databases upgraded from earlier versions and removes the leftover backup if it fails.
- The Sandbox conversation survives page changes. An expired experiment returns to Dormant. Failed research no longer consumes the single request.
- Memory recall in the Sandbox ignores filler words, so unrelated memories no longer appear.
- “5!” and “5” are separate questions. Very large IDs and malformed text return a validation error. Requests from other websites cannot change data.
- A short Groq rate limit (HTTP 429) no longer interrupts a reply. AIG waits and retries within set bounds.
- An incomplete model download is reported as unavailable instead of crashing.
- The 3D camera stays in place when knowledge arrives. Zoom buttons and dragging ease. The 2D map uses the available width, zooms towards the pointer and animates.
- Pages, entries and answers have addresses for Back, Forward and reload. Evidence opens in the page instead of raw JSON.
- Added `start.bat`, `start.sh` and `start.py` for a one-step start.

## Phase 5.0 cleanup

Retired the physical simulation and retained experimental evidence.

## Observation Chamber

Added an observer-controlled chamber with 50 local objects, autonomous structured decisions and source-tagged memories linked to the knowledge graph.

## Final Sandbox reset

Retired the archipelago, navigation mechanics and artwork. The shared Sandbox tab opens an empty workspace. Recovery tag: `sandbox-final-before-reset`.

Milestones follow the Git history. Phase 2A is the persistent recall milestone previously called Phase 2. The commit links identify the implementation reviewed for each phase.

## Scenario generation reliability

- Added local recognition for more conversational descriptions, compatible spelling variants and open exploration. Added deterministic repair of model plans and safe validation errors.
- Added village lanes, central wells, windows and palm trees. Unsupported live mechanics can offer an editable static description.
- Verified five consecutive offline scenarios and kept provider-path regression coverage independent of the local parser.

## Free-tier quota handling

- Shared model cooldowns across Research and Sandbox, rejected concurrent duplicate prompts and added a cancellable countdown for short waits.
- Reduced the scenario completion budget and shortened instructions. Reuse validated version 3 snapshots and vary their layouts offline.
- Added mocked tests for recovery, daily exhaustion, missing headers, cancellation, duplicate submissions and cache persistence.

## Phase 3.2 refinement · Terrain and spatial constraints

- Added version 3 scenario snapshots with explicit requirements, equipment, elevation, water and route geometry, room bounds and checked object placement. Preserved version 1 and 2 readers.
- Added layered isometric slopes, exposed faces, riverbanks, wood and stone crossings, connected rooms, weathered lab floors and modular role accessories. The inspector shows the features and spatial checks.
- Verified the five requested scenes using mocked Groq plans and the production Phaser viewer. The build passed along with 240 Python and 32 Node tests. No live model requests or simulation behavior were added.

## Compositional Sandbox

- [82713bc](https://github.com/Ahsan-Tq/AIG/commit/82713bc) added composed indoor and outdoor sites, named props with checked attributes, an aisle layout and version 2 validation alongside the original reader.
- [643cb5b](https://github.com/Ahsan-Tq/AIG/commit/643cb5b) added nine reusable prop illustrations, four surface materials, a character sprite, inspector details and everyday location fixtures.
- The viewer explains its static limits. Wandering can remain open-ended. All 206 Python and 25 Node tests passed, and the production frontend built successfully.

## Phase 3.2 · Scenario rendering and world construction

- [3ed02e9](https://github.com/Ahsan-Tq/AIG/commit/3ed02e9) added a lazy Phaser renderer with original tile and sprite registries, isometric placement, depth ordering, condition effects and saved-world tests.
- [14d3459](https://github.com/Ahsan-Tq/AIG/commit/14d3459) connected generated and reopened scenarios to the viewer. Added camera controls, object inspection, an objective locator and a secondary debug inspector.
- The production build succeeded. All 175 backend and 18 frontend tests passed. Browser verification used six isolated worlds. No changes to research, memory, graph storage or the version 1 scenario schema.

## Phase 3.1 · Scenario generation engine

- [5a424bd](https://github.com/Ahsan-Tq/AIG/commit/5a424bd) added Groq plan interpretation, a reusable component registry, Pydantic validation, seeded construction, SQLite snapshots and generation and retrieval endpoints. Invalid plans get at most one correction.
- [07e0488](https://github.com/Ahsan-Tq/AIG/commit/07e0488) added the monochrome Sandbox composer, live progress, saved list and world inspector. Rendering and simulation remain future work.
- All 175 Python tests and nine Node tests passed. The frontend build succeeded. Browser checks used mocked generation and real local recall.

## Phase 3.0 · Clean Sandbox foundation

- Kept the Sandbox tab and cleared the workspace. Removed Meadow Island, its agent, simulation controls, telemetry, procedural assets, Phaser dependency and API endpoints.
- Preserved the prior implementation at [a5d5152](https://github.com/Ahsan-Tq/AIG/tree/a5d5152). Existing research and experimental tables remain intact.
- Documented the prompt-driven roadmap through Phase 3.7. The production build and all 140 remaining backend and nine frontend tests passed. Eight tests belonged to the retired simulation.

## Archived Phase 3 · Autonomous isometric Sandbox

- `3888b31` adds seeded world rules, partial perception, A* routes, utility scoring, online outcome averages, episodic storage and revision-checked FastAPI controls.
- `13a2cc7` adds the Phaser island, original pixel sprites, playback, camera and editing controls, live telemetry and experimental memory management.
- All 148 backend and nine frontend tests passed. A retained-memory run avoided two unsuccessful interactions observed on the first run. The production build passed with a size warning for the lazy-loaded Phaser bundle.

## Topic synchronization and hierarchy navigation

- `3f429d6` indexes cited topic mentions separately from factual relationships. The local pass now recognizes supported definitions with relative clauses and can revisit historical zero-match entries. Verified names reuse the existing canonical identity.
- `8de113e` adds the topic index, per-entry recovery controls, automatic updates, hierarchical label filtering and 700 ms camera transitions. Escape, Back, breadcrumbs and canvas reset work without scrolling out.
- Verification passed with 140 backend tests, nine frontend tests and a production build. Browser checks covered the recovered Polo Ralph Lauren citation, hierarchy navigation and two-tab updates using isolated mocked research.

## Monochrome workspace and spatial memory

- `6370853` introduced the local IBM Plex Mono interface, interactive research portrait, Three.js memory view and keyboard-accessible SVG fallback. This version included the original Sandbox placeholder.
- `09006e7` added particle placement tests and local diagnostic pages for render timing and WebGL availability.
- Refresh dependencies with `npm.cmd ci --prefix frontend`, rebuild and reload the page. The database and provider settings are unchanged.

## Hierarchical semantic memory

- `6d0ef13` added eight organizational roots, local incremental classification, backed-up migration, hierarchical retrieval and 15 tests.
- `c5fc414` added expandable domain navigation and a focused graph with original evidence.
- 133 backend tests passed. The production build and browser verification passed. Refresh the page after restarting the upgraded backend.

## Phase 2C refinement — Graph quality

- [5503da5](https://github.com/Ahsan-Tq/AIG/commit/5503da5d5f1daf662a38b22b3e012e2dfd21c408) added bounded local recovery from saved citations on opening Knowledge.
- [d7dea31](https://github.com/Ahsan-Tq/AIG/commit/d7dea313ed5dcc032ba7823010c4abff6d69508c) added canonical names, stored aliases, local duplicate suggestions, stricter extraction and transactional consolidation. A verified SQLite backup precedes the upgrade. Original graph tables remain available for auditing.
- [71d04d5](https://github.com/Ahsan-Tq/AIG/commit/71d04d58e7cdc5fd48675d41cf171badc90ff2e3) added layered navigation, typed nodes, labeled arrows and direct evidence selection.

**Verification.** 118 backend tests passed and the production build succeeded. Browser checks covered stored claims and evidence. See [upgrade guidance](README.md#names-and-graph-upgrades) before restarting older installations.

## Phase 2C — Semantic network and knowledge graph

- [590a063](https://github.com/Ahsan-Tq/AIG/commit/590a063e8abfbc3b2609f14bdbe6c7b4ba4e53e5) added extraction in the answer response, persistent triples, original evidence references, a directed NetworkX multigraph, bounded traversal, conflict flags and manual backfill.
- [8e25d83](https://github.com/Ahsan-Tq/AIG/commit/8e25d83b4994b95c26b0ba8b5f549eb99e885096) added checks against original source text and supported definitions below headings or before a restrictive clause.
- [d302e95](https://github.com/Ahsan-Tq/AIG/commit/d302e9575f0aeb6b3ed4fc99ecf7d5844f08e1ee) added the interactive Knowledge map with pan, zoom, concept selection, evidence inspection and indexing controls.

**Upgrade.** Rebuild the frontend and restart FastAPI. The existing dependencies and provider configuration still apply. SQLite adds four tables without rewriting entries, citations or vectors. Select the indexing action in Knowledge to process earlier entries in batches of up to three. Each batch can use Groq quota.

**Verification.** 87 backend tests passed, zero failed and one existing deprecation warning remained. The frontend built successfully. Browser checks used isolated data and mocked providers. See [AI usage](AI_USAGE.md) for scope.

## Phase 2B — Semantic memory and evidence reuse

[6eb72bb](https://github.com/Ahsan-Tq/AIG/commit/6eb72bb118b2768ada14692228ac4eddddcb9406)

- Added CPU-only MiniLM inference, versioned question and answer embeddings in SQLite and incremental backfill for older records.
- Kept normalized recall first. Ranked up to three candidates using cosine similarity and added a separate intent check for direct reuse.
- Added synthesis from saved excerpts and a single web search when the model declares a gap. Reused citations retain their original entry and source number.
- Displayed similarity scores, source lineage and distinct labels for direct recall, synthesis, combined evidence and new research.
- Added tests covering ranking, offline reuse, restarts, evidence gaps, provenance and the ten-question MiniLM evaluation.

**Upgrade.** Install the Python dependencies and cache the pinned model once using the [setup guide](README.md#installation-and-local-execution-commands). The default candidate threshold is 0.55. Startup adds two tables and fills missing vectors. Existing entries and sources stay intact.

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

## AIG v1.0

Integrated the December 31 regression fixes for legacy reset, experimental memory, subject matching, tab persistence, quota accounting, factorial keys, camera continuity, unavailable embeddings, write origins and identifier bounds. Included hash navigation, in-page evidence, launcher scripts and bounded Groq waits. Clarified scenario JSON and increased its completion budget.
