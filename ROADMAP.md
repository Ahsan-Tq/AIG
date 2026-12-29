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
| Phase 3.0 — Clean Sandbox foundation | Empty workspace under the existing navigation, with the earlier experiment archived in Git | Verified empty tab, research recall, graph display and SQLite preservation |
| Phase 3.1 — Scenario generation | Groq plans, validated seeded grids, reusable components, streamed progress and a saved-world inspector | 35 scenario cases across six settings and browser checks of generation, reopening and rejection |
| Phase 3.2 — Isometric world viewer | Phaser displays the saved grid, spawn, objects and objective. Pan, zoom, fit and inspect without simulation. | Nine renderer tests with reopened SQLite worlds, six settings in the browser, responsive inspection and repeated scene changes |
| Compositional Sandbox | Combine named locations, terrain, generic props and aisle placement. Preserve existing worlds. | 31 composition tests, 12 reopened renderer fixtures and a browser exercise using a school hallway and five other everyday locations |
| Phase 3.2 refinement | Check requested features against seeded terrain, waterways, crossings, multi-room plans and role equipment. Preserve earlier saves. | Five browser captures, 17 reopened renderer fixtures, geometry corruption tests and a 360-world seed sweep |
| Phase 3.4.1 — World 01, School | Handcrafted campus, player-directed actions, 13 residents, timetable, weather, incidents, camera and local telemetry | 10 school tests including all routes, state transitions, seeded replay and an offline run. Browser checks covered object interaction, pause, navigation and camera controls. |
| Phase 3.5.1 — Ten selectable worlds | Responsive previews, shared navigation, linked interiors, vehicles, local incidents and nine additional maps | [World checks](SANDBOX_PROGRESS.md) |

The ten-world review ran 259 backend and 52 frontend tests with no failures. The frontend production build passed. Provider tests used fixtures.

## Planned

| Milestone | Proposed work | Acceptance check |
| --- | --- | --- |
| Evidence quality | Measure missed aliases and false merges on labeled terms. Evaluate stale evidence and conflicts beyond explicit negation and single-value checks. | Test a fixed set of conflicting claims and inspect supporting excerpts. |
| Evaluation and delivery | Expand paraphrase and near-miss cases, measure latency and provider usage, and rehearse installation. | Reproduce results from a clean checkout and report failed cases alongside successes. |

## Sandbox work awaiting approval

The live world selector supersedes the procedural generator. All ten worlds are ready for manual testing. User review of these worlds precedes work on agent behaviour. Agent intelligence remains outside this milestone. The earlier phase numbers below describe proposed work, regardless of the World 01 milestone number.

| Phase | Scope | Acceptance check |
| --- | --- | --- |
| 3.3 | Agent perception | Expose only observations available through the agent's sensors. Test hidden and newly visible objects. |
| 3.4 | Autonomous decision-making and knowledge retrieval | Choose feasible actions and trace how recalled evidence and observations influenced each choice. |
| 3.5 | Agent observation telemetry beyond the current world event log | Show actions, state changes and outcomes that can be checked against recorded events. |
| 3.6 | Persistent experiential learning | Revisit a scenario and compare decisions with and without retained experience. Keep simulated results separate from researched facts. |
| 3.7 | Visual refinement and evaluation | Refine pixel art and motion, then evaluate readability, performance and reproducibility. |
