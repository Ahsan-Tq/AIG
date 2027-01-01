# AI assistance and evaluation

## Submission release

Claude reviewed the project, fixed the defects listed in the changelog, added regression tests and wrote the start scripts. The backend suite reports 167 passed and 1 skipped on Python 3.11, 3.12 and 3.13. The skipped test needs the local MiniLM weights, which were not available in that environment. All 11 frontend tests and the production build passed. Browser checks covered every page on an empty database and on a copy of a real one, at desktop and phone widths. Search, model replies and embeddings were simulated in those checks, so they do not show live Groq or Tavily behaviour.

## Submission preparation

Codex revised the demonstration guide and AI concept explanations, then checked the source archive and ran regression tests. Provider tests use fixtures.

## Phase 5.3

Codex implemented the confirmed reset and tested it with temporary SQLite files and fixture providers. The browser check verified the backup notice and zero counters.

## Phase 5.2

Codex connected the existing Groq adapter, research pipeline, graph, semantic retrieval and provenance-aware SQLite storage to the Sandbox. A model interprets scenarios and narrates fictional consequences. Local rules enforce available actions, resource consumption and step limits. Tests use fixture providers.

## Phase 5.1

Codex implemented the Sandbox interface and local particle motion previews.

## Phase 5.0 cleanup

Codex separated reusable conversation and memory helpers from the retired simulation.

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

## AIG v1.0

ChatGPT and Codex assisted with the research, graph and conversational experiment implementation. Claude reviewed the project and supplied the December 31 regression fixes. Codex independently tested that archive, exercised the live providers and adjusted the structured scenario request after reproducing a failure. See RELEASE_VERIFICATION.md for the evidence.
