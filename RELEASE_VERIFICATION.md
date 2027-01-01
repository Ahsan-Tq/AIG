# AIG v1.0 release verification

Integration used the 457,624-byte December 31 archive from Downloads. SHA-256 was 743DFAFA7859ACAC91AF87DCE138CAB5825616EE6303797EA05DA804845BFBF6. The handoff checkout was preserved in a local Git bundle and its pending document copied separately. Integration used an independent checkout descending from that history.

| Check | Method and expectation | Actual result | Status |
| --- | --- | --- | --- |
| Backend | Full Pytest suite in Python 3.12 against temporary databases | Original archive 168 passed. Final candidate 169 passed, one Starlette deprecation warning | PASS |
| Frontend | Locked install, all Node tests, TypeScript and Vite | 11 tests passed and production build succeeded | PASS |
| Fresh Research | Ask the actual app about black holes with configured Groq and Tavily and isolated SQLite | Retrieved five web sources and committed a cited answer | PASS |
| Semantic retrieval | Ask about an event horizon and paraphrase | MiniLM matched saved questions. Both turns synthesized three saved excerpts and committed answers | PASS |
| Graph | Verify indexing, evidence, taxonomy, duplicate handling and graph traversal | Fixture assertions passed. Optional model review was deferred during live astronomy research. A specific new factual edge was not verified live | PASS with fixtures |
| Conversation | Live awakening and follow-up | Both returned speech | PASS |
| Scenario | Live spacecraft scenario followed by another decision | Initial run reproduced HTTP 502. Intermediate run returned speech without a plan. Final run after fixes returned two applied actions, rule outcomes and new memories. Experimental evidence was readable by ID | PASS |
| Persistence and failure handling | Restart, stale writes, missing keys, malformed output, quota accounting, daily and temporary rate limits | Regression assertions passed | PASS with fixtures |
| Reset | Isolated API reset and browser confirmation with disposable data | Knowledge count and source count zero. UI disabled reset until confirmation and returned HTTP 200 when confirmed | PASS |
| Learn after reset | Live research in isolated database | First probe saved zero entries without capturing its error. Independent repeat retrieved five sources and stored one new entry | PASS on repeat |
| Browser | Headless Edge navigation, responsive layout, browser history, settings and graph views | All three routes loaded. Back, Forward, reload, 2D and 3D controls worked. Mobile document width 390px at 390px viewport. No application console errors in navigation run | PASS for exercised controls |
| Exhaustive interface checks | Every data-dependent control and populated graph gesture | Camera behavior covered by unit tests. Exhaustive manual checks outstanding | NOT TESTED in full |
| Startup | Local FastAPI server and rebuilt production assets | Browser successfully loaded the served application | PASS |
| Privacy | Scan both configured key values, common credential patterns, private key markers and sensitive filenames | Zero findings in input archive and 283 blobs of previously unpushed history | PASS for scanned patterns |
| Real local reset | Back up outside Git, reset, restart and verify counters | Automatic approval review blocked execution pending separate confirmation. Private data remains untouched | BLOCKED |

## Reproduced failure and fix

The model adapter previously combined malformed and unfinished completions into one generic error. The original provider finish reason was not recorded. The Groq GPT-OSS conversational path now requests low reasoning effort, allows 1,800 completion tokens and specifies the exact nested scenario and action structure. A truncated response produces a specific error before persistence. The additional regression verifies truncated content is rejected after one request. A successful two-turn live rerun does not guarantee future provider availability.

## Limits

Active conversations use process memory. Completed experimental evidence persists in SQLite. AIG performs bounded scenario decisions and labels fictional consequences. No live model retraining occurs. The real database is separate from all release fixtures, screenshots and distributable files.

Additional checks used mocked HTTP 502, a transport error and malformed provider JSON. All three produced safe provider errors. The final versioned checkout passed a fresh npm install, its 11 frontend tests and its production build. A separate empty database was selected for the demonstration server. An integrity-checked backup of the real database was created outside Git. A scan of all 70 release files found neither configured API key nor a matching credential marker.

The Windows start.bat first-run check also passed using Python 3.12 on PATH, an isolated database, an existing model cache and the archive build. It installed dependencies and served HTTP 200 on its health endpoint. The in-app browser displayed API ONLINE, 0 entries and 0 sources on the separate demonstration service. The submitted source ZIP is generated from Git and its extracted files are checked against Git blob IDs.
