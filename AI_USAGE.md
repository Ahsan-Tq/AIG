# AI assistance and evaluation

## Development assistance

The project owner supplied the university project goal, scope, stack, seven-day target and design direction. OpenAI Codex assisted with implementation, documentation, tests and local verification.

- **Phase 1.** Codex generated the initial backend, frontend, provider adapters, SQLite storage, tests, logo and procedural particle animation.
- **Phase 2A.** Codex implemented normalized recall, versioned refresh, configuration fixes, citation validation and correction, activity events and regression tests.
- **Phase 2B.** Codex implemented local vector indexing, candidate ranking, conservative intent matching, evidence reuse, citation lineage, interface updates and tests.
- **Documentation review.** Codex inspected the milestone commits, reran the suite and build, checked restart behavior and documented the implemented concepts and remaining work. This review changed documentation only.

## AI during operation

The pinned all-MiniLM-L6-v2 model embeds questions and answers locally on CPU. AIG stores vectors and evidence in SQLite. No model weights are trained or updated. A direct recall uses neither hosted provider.

For a related question, the configured language model can receive the question and saved excerpts. When more information is needed, Tavily receives the question and the model receives numbered excerpts. A correction request may include the draft. The default chat endpoint is Groq with `openai/gpt-oss-120b`. The user should avoid submitting private material and check source support before relying on an explanation.

## What was verified

| Check | Evidence | Boundary |
| --- | --- | --- |
| Phase 2B review | 55 backend tests passed, zero failed. TypeScript and the Vite production build passed. One Starlette TestClient deprecation warning remains. | Tests use temporary SQLite files and mocked external providers. |
| Real local retrieval | Three equivalent, four related and three unrelated cases matched their labels on three synthetic entries. | This development set is too small to estimate general accuracy. |
| Restart during review | A temporary copy of an indexed database was reopened with provider access disabled. Exact and paraphrased questions returned identical saved records and citations with unchanged counts and zero provider calls. | This checks reuse and persistence. It does not grade the answer. |
| Earlier browser verification | The built React app and local FastAPI server displayed direct recall, saved-evidence synthesis, hybrid research, citation lineage and explicit refresh. | External HTTP was blocked. Scripted providers exercised the new-research paths. |

In the earlier browser fixtures, direct recall used zero provider calls, synthesis used one model call, and filling an evidence gap used two model calls and one search. These are example traces. A citation correction can add a model call.

This review made no live Groq or Tavily requests. It did not assess hosted model accuracy, source reliability or billing status. The project owner should review AI-assisted work and follow the course's disclosure requirements. See [AI concepts](AI_CONCEPTS.md) for the tests and limitations of each capability.
