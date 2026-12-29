# AI assistance and evaluation

## Phase 3.5.1 — World selection and exploration

Codex reused the school and existing map drafts, extended the local engine and pixel artwork, and added the gallery and Node tests. Verification included the local production build in a browser, all ten manual travel flows, mobile layout checks and automated fixture tests. See [Sandbox progress](SANDBOX_PROGRESS.md) for coverage and limits. No live provider was used to create worlds or choose actions. Experiments and gravity are simplified simulation rules. The active personality model remains unset.

## Phase 3.4.1 — World 01

Codex assisted with the school floor plan, original pixel drawing code, local simulation, commands, interface, tests and documentation. Existing AIG sprite primitives are reused. No hosted model interprets commands or decides how residents move. The personality schema is inactive.

The verification used Node tests, backend fixtures and a temporary local FastAPI database with external providers disabled. Browser checks included a locker interaction and a trip to the library during a power outage. These checks do not measure learning, model quality or performance on a specific GPU.

## Scenario repair and offline generation

Codex added proposal normalization, improved local parsing, safe diagnostics and procedural sprites. The five prompts in [test_repair.py](backend/tests/test_repair.py) ran consecutively without credentials in a temporary SQLite library. All five were inspected in the production Phaser viewer, including the central well and school fixtures. The unsupported-action suggestion was checked without auto-submission. Provider-specific tests use mocks so live Groq accuracy and JSON mode availability remain unverified.

## Groq quota handling

Codex added the shared quota manager, cancellation, cache lookup and local variations. The scenario instructions shrank from 6,878 to 6,196 characters. Groq GPT-OSS scenario requests use low reasoning effort and a 2,048 completion-token cap (previously 3,000). Research settings are unchanged. Mocked responses validate payloads, geometry, cooldowns and concurrency. Browser checks used a temporary library. No live provider calls measured token savings, truncation rates or model accuracy.

## Local downhill scenes

Codex added a limited English grammar for downhill river scenes with vegetation or a bridge. These bypass Groq and use the same validator. Other prompts still depend on provider availability.

## Phase 3.2 refinement

Codex extended the existing Groq prompt and Pydantic plan, wrote the seeded terrain builder and spatial checks, refined local Phaser graphics and added regression fixtures. Runtime model output stays untrusted. Only Python constructs the geometry. No new model, external image service or visual reference search was used.

The 240 Python and 32 Node tests used mocked external providers. A separate sweep constructed 360 worlds across three landforms, eight feature combinations and 15 seeds. It exposed a lost riverbank and an overly narrow valley check. Both were corrected and the sweep repeated. Six existing SQLite scenarios matched their original JSON under read-only validation.

Browser screenshots used the production build with the five requested descriptions, supplied model responses, real generation and temporary SQLite. Inspection caught a locker hiding the student and tree canopies masking a bridge. Both views were checked again after reserving foreground cells. These checks do not establish how often live Groq recognizes every feature.

## Compositional Sandbox

Codex diagnosed the keyword and component restrictions, revised the model instructions, added site and prop validation, extended the local Phaser artwork and tested both snapshot versions. The runtime still uses the configured language model for interpretation. No model training or new service was added.

Verification used mocked model plans, real FastAPI generation, temporary SQLite persistence and the production frontend. The exact school hallway prompt opened a goal-free scene with ten lockers, four classroom doors and the student role. Inspecting a locker showed its storage type, blue color and metal material. House, street, park, pottery studio and flea market fixtures opened without missing artwork. The four existing local snapshots passed a separate read-only comparison with the updated validator.

All 206 Python and 25 Node tests passed. The production build passed with the existing lazy Phaser size warning. No live provider requests were made. Results measure the pipeline with supplied plans and leave live model interpretation unverified.

## Phase 3.2 rendering

Codex implemented the Phaser viewer and original pixel drawing routines from the written brief. The supplied attachment contained text only. No game art was imported. The renderer performs no model calls. The test helper uses mocked plan responses with real Python construction, validation, temporary SQLite persistence and reopening.

All 175 Python tests and 18 Node tests passed. Vite built the frontend with a lazy chunk size warning. Browser checks covered six stored settings, automatic opening after mocked generation, pan, zoom, fit, direct selection, objective focus, raw inspection and narrow-screen layout. Twelve successive switches showed zero canvases in the generator and one in each loaded viewer with no browser warnings or errors. This checks lifecycle behavior without measuring long-term heap usage.

The local application still recalled a saved answer with citations and displayed 22 concepts and 11 relationships. No live generation, web search or paid service was used for this verification.

## Phase 3.1 scenario generation

Codex implemented the registry, schema, builder, storage, UI and regression tests. At runtime the configured Groq model interprets descriptions as compact plans. AIG executes only its own construction and validation code. No model was trained. Critically review the role, conditions, requested objects and goal in the inspector since structural validation cannot prove a faithful interpretation.

The run passed 175 Python tests including 35 scenario cases and nine Node tests. The production build succeeded. A browser check used a temporary SQLite database and mocked Groq responses for the black-hole example and an unsupported courtroom request. It verified progress, object rules, JSON, reopening after reload and rejection without a second save. There were no live Groq or Tavily requests. Model reliability and latency remain unmeasured.

On the local server the existing question returned from memory with citations. Knowledge displayed 22 concepts and 11 relationships. All rows in the 19 pre-existing tables matched a verified backup after the new scenarios table was added.

## Phase 3.0 cleanup

Codex removed the previous simulation and checked exact recall, the Knowledge graph and the empty Sandbox in the running app. The research regression tests use mocked external providers. The active database checksum matched the value recorded when the old server stopped.

## Archived Phase 3 verification

Codex implemented the deterministic simulation, procedural pixel artwork, Phaser viewer, observation terminal and evaluation tests. The simulation ran on local Python rules and learned statistics. It sent zero requests to Groq or Tavily.

The full run passed 148 Python tests and nine Node layout and navigation tests. The production build succeeded with a Phaser chunk size warning. Starlette reported its existing TestClient deprecation warning. The Sandbox tests used temporary SQLite files. A separate two-run seed 42 comparison measured 147 then 153 observed tiles and seven then six beacons over 120 steps per run.

A disposable server exercised step, playback at 4×, pause, retained reset, placing and removing a rock and reopening the page with six retained trials. The live server was checked at step zero. The browser displayed the existing graph and the new island, including camera zoom and fit. A SQLite backup comparison found all previous research records preserved. These observations cover one browser and a small local library.

## Graph synchronization verification

Codex traced a missing concept through saved citations, local extraction markers, the graph API and the viewer. It rehearsed reconciliation on a database copy and compared the upgraded database against its SQLite backup. All prior rows were retained. The local browser showed 12 linked entries, 15 concepts and seven relationships after restart. The inspector exposed the original citation in the Fashion Brands branch.

An isolated browser exercise used mocked providers, a test encoder and a temporary database. Research in one tab updated the other tab automatically. Explicit repeat research increased the evidence count from one to two without changing the two nodes or single edge. Normal recall kept the two saved versions. No live Groq or Tavily requests were used. The production build, 140 backend tests and nine frontend tests passed.

## Development assistance

The project owner supplied the university project goal, scope, stack, seven-day target and design direction. OpenAI Codex assisted with implementation, documentation, tests and local verification.

- **Phase 1.** Codex generated the initial backend, frontend, provider adapters, SQLite storage, tests, logo and procedural particle animation.
- **Phase 2A.** Codex implemented normalized recall, versioned refresh, configuration fixes, citation validation and correction, activity events and regression tests.
- **Phase 2B.** Codex implemented local vector indexing, candidate ranking, conservative intent matching, evidence reuse, citation lineage, interface updates and tests.
- **Phase 2C.** Codex implemented batched evidence extraction, normalized triples, SQLite provenance, directed NetworkX traversal, conflict flags, the interactive Knowledge page and graph tests. Codex also updated the documentation and checked the production build and browser flows.
- **Earlier Phase 2B documentation review.** Codex inspected the milestone commits, reran the suite and build, checked restart behavior and documented the implemented concepts and remaining work. This review changed documentation only.

## AI during operation

The pinned all-MiniLM-L6-v2 model embeds questions and answers locally on CPU. AIG stores vectors and evidence in SQLite. No model weights are trained or updated. A direct recall uses neither hosted provider.

For a related question, the configured language model can receive the question and saved excerpts. When more information is needed, Tavily receives the question and the model receives numbered excerpts. A correction request may include the draft. The default chat endpoint is Groq with `openai/gpt-oss-120b`. The user should avoid submitting private material and check source support before relying on an explanation.

## Visual redesign

Codex implemented the monochrome identity, procedural portrait, Three.js navigation, fallback and rendering checks from the written brief. The portrait contains decorative particles. The memory view uses recorded nodes and relationships. No hosted generation is needed to draw either view.

A local RTX 3060 check used 10 concepts and six relationships at a drawing buffer of 1189 × 460. During one domain transition, 50 render submissions had a median interval of 16.6 ms and a 95th percentile of 17.2 ms. These are browser submission timings for one small graph. They cannot measure display latency or predict performance for large databases. Verification included desktop and narrow views, actual local recall, keyboard evidence inspection and simulated WebGL unavailability. The production build, 133 backend cases and five frontend layout cases passed. Hosted providers were mocked for tests.

## Graph refinement

Codex implemented normalization, curated equivalences, candidate ranking, evidence consolidation, graph layout and regression tests. The extraction instructions ask Groq to preserve modifiers and polarity and skip fragments. The local validator enforces a limited grammar. MiniLM compares names locally. Neither model has authority to join two records based on similarity. Review changes to alias rules against examples and counterexamples before expanding them.

## Graph extraction

For newly generated explanations, Groq is asked to append at most 12 structured candidate claims to the same response. Direct recall and graph traversal stay local. Codex added a local fallback for saved answers missing graph metadata. New answers are scanned locally after saving. Opening Knowledge checks older entries in batches of three. Only the optional Groq review sends those excerpts to the configured language model. Each click covers up to three entries in one request. AIG validates candidate text and original references before storing edges. Humans should review disputed evidence and decide whether a source is reliable.

## What was verified

| Check | Evidence | Boundary |
| --- | --- | --- |
| Hierarchical memory | Codex implemented and tested local classification, migration, traversal, ranking and branch controls. 133 tests passed and the production build succeeded. | External providers were mocked. A local database comparison and browser exercise checked real stored data, branch focus, original evidence and reset. No live search or generation was requested. |
| Graph refinement | 118 backend tests passed, zero failed. TypeScript and Vite built successfully. One existing Starlette TestClient warning remains. | Mocked search and generation. Temporary databases tested rollback, repeat startup, signed claims, aliases and deliberately identical vectors. |
| Local upgrade and browser | Compared the upgraded research, citations, lineage, vectors and archived graph with the SQLite backup. Inspected a merged edge with five evidence records and tested selection, zoom and fit. | Used saved local research and the installed MiniLM model. No live Groq or Tavily calls. This checks preservation and interaction, without evaluating provider accuracy. |
| Local indexing fix | 90 backend tests passed and the production build passed. Browser checks confirmed that previously unindexed citations appeared as selectable relationships. | Local extraction used stored excerpts without external provider calls. Matching a quote does not verify that the source is correct. |
| Phase 2C suite | 87 backend tests passed, including 32 graph cases. TypeScript and the production build passed. | Real local MiniLM and mock external providers. One Starlette TestClient deprecation warning remains. |
| Phase 2C browser | An isolated fixture showed four concepts and three edges after fresh research and seven of each after one backfill. Pan, zoom, fit, selection, conflict labels, original citations and two-hop navigation were exercised. | Synthetic statements included deliberate contradictions. A mismatched proposal was withheld from the graph while the separately citation-validated answer remained available. These checks do not evaluate factual accuracy. |
| Phase 2B review | 55 backend tests passed, zero failed. TypeScript and the Vite production build passed. One Starlette TestClient deprecation warning remains. | Tests use temporary SQLite files and mocked external providers. |
| Real local retrieval | Three equivalent, four related and three unrelated cases matched their labels on three synthetic entries. | This development set is too small to estimate general accuracy. |
| Restart during review | A temporary copy of an indexed database was reopened with provider access disabled. Exact and paraphrased questions returned identical saved records and citations with unchanged counts and zero provider calls. | This checks reuse and persistence. It does not grade the answer. |
| Earlier browser verification | The built React app and local FastAPI server displayed direct recall, saved-evidence synthesis, hybrid research, citation lineage and explicit refresh. | External HTTP was blocked. Scripted providers exercised the new-research paths. |

In the earlier browser fixtures, direct recall used zero provider calls, synthesis used one model call, and filling an evidence gap used two model calls and one search. These are example traces. A citation correction can add a model call.

Phase 2C verification made no live Groq or Tavily requests. It did not assess hosted model accuracy, source reliability or billing status. The project owner should review AI-assisted work and follow the course's disclosure requirements. See [AI concepts](AI_CONCEPTS.md) for the tests and limitations of each capability.
