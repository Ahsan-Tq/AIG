# AIG — AI That Grows

AIG is a university AI Theory project that answers questions from a growing SQLite library. It starts with zero saved entries. Research adds explanations and cited excerpts. The language and embedding models keep their original weights.

**Phase 2C adds an interactive knowledge graph.** Phase 2A introduced persistent recall and Phase 2B added local semantic retrieval. AIG can now organize explicit claims from cited excerpts into a directed network. Research still starts with a user question. Autonomous web research remains planned.

[AI concepts and tests](AI_CONCEPTS.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Architecture decisions](DECISIONS.md) · [AI disclosure](AI_USAGE.md)

## Isometric Sandbox

Open **Sandbox**, describe a setting and role in English and choose **Generate Environment**. Try “You are a scientist piloting a spacecraft near a black hole. Your objective is to escape.” For open exploration, try “You are a student in a school hallway with lockers and classrooms, and you are just wandering.”

Try “You are a gardener walking down a mountain through which a river flows.” Open **Specification** to compare required features, optional scenery, equipment and spatial checks with the saved map. For a crossing, try “An explorer crossing a forest using a wooden bridge over a river.”

New version 3 worlds store elevation per cell. The builder can combine one landform (mountain, hill or valley), one water body (river, lake or coast) and one road or trail. A river can cross high ground. Wood and stone bridges require a river and a route. Downhill paths can cross a river on a level bridge. Simple English downhill descriptions with a river and trees, flowers or a bridge can run locally without Groq. Islands have their own shoreline. Multiple rivers, shoreline-following roads, tunnels and waterfalls are outside this vocabulary. Some constrained or crowded layouts can fail validation. The server requests at most one correction before rejecting an invalid plan.

The place name can come directly from the prompt. AIG combines an indoor or outdoor space with surfaces, conditions, a layout and named props. It can also use the six original presets.

| Family | Settings | Example components |
| --- | --- | --- |
| Natural | Forest, island | Trees, springs, berries, thorns, shelter |
| Space | Open space, spacecraft interior | Asteroids and black holes outside, consoles and crates inside |
| Constructed | Laboratory, room | Samples, cabinets, spills, exits |
| Composed indoors | School hallway, house, pottery studio | Lockers, classroom doors, furniture, urns |
| Composed outdoors | Street, park, flea market | Parked cars, benches, signs, stalls |

Use one clearly named place and at most one simple goal. No objective is needed. For a hallway, the aisle layout keeps the center clear and puts fixtures along the long sides. Connected interiors support up to six rooms on one floor with open thresholds to a central corridor. Buildings outdoors share a structure sprite. There is no travel between scenes, walking, traffic or conversation. You can inspect a named prop, but its artwork is shared by type. For example, a ceramic urn uses a generic object icon. Its material is listed in the inspector.

The progress line reports backend events. A successful save opens a Phaser view of that exact snapshot. Choose any **Saved scenarios** entry to reopen it without sending another prompt. AIG starts at the recorded cell. The gold diamond marks an objective target when one exists.

- Drag to pan. Scroll or use **+** and **−** to zoom. With the viewport focused, the arrow keys pan and Home fits the world. The corner frame button also restores the fitted view.
- Click an object or use **Inspect** to locate it, even behind a taller sprite. Inspect shows its saved ID, cell, hazard flags and declared interaction. Use the pin button to locate the objective. Escape clears selection.
- **Specification** opens the original inspector. Expand **Objects and rules** or **World specification · JSON** for details. **Scenario generator** returns to the prompt and saved list.

This view shows initial conditions. AIG stays at its spawn and interactions have no gameplay effect. Pink placeholders identify missing artwork. When updating, install dependencies with `npm.cmd ci --prefix frontend`, build again, restart the backend and reload the page. Version 1 and 2 saves retain their original layouts. Submit their descriptions again to create separate version 3 scenes with terrain and equipment.

For other descriptions, generation sends up to 1,600 characters to the configured language model (Groq GPT-OSS 120B by default). It requires only `LLM_API_KEY` and may use one extra call to correct an invalid plan. Keep sensitive information out of prompts. SQLite stores the description and validated specification locally, separate from research memory. **Saved scenarios** reopens the original version offline. Resubmitting an identical trimmed prompt reopens its latest valid version 3 snapshot. Open a saved version 3 scene and go back to **Scenario generator** for **Vary layout locally**. This regenerates geometry with a fresh seed, validates it and saves a separate record. Fixed layouts may look similar. Legacy worlds remain accessible by ID.

### How Sandbox handles descriptions

AIG tries a bounded English parser before spending model quota. It recognizes school hallways with fixtures, downhill river walks, desert villages with narrow streets and a central well, abandoned laboratory exploration and piloting near a black hole. Try “You are a traveller exploring a small desert village containing sandstone houses, narrow streets, palm trees and a water well at its centre.” The local parser uses a small spelling and synonym list. Unmatched details send the whole request to the configured model.

Groq GPT-OSS requests JSON object output. AIG repairs common formatting and naming errors, then checks both the proposed plan and the built world. Python assigns coordinates. Unknown interactive behavior, conflicting references and missing required components can still prevent saving. For recognizable unsupported requests, **Use this description** copies a simplified suggestion for editing. Only **Generate Environment** submits it. Scene previews remain static.

### Free-tier limits

Research, graph extraction and Sandbox share a serialized model adapter per backend process. It tracks remaining requests and tokens, reset durations and Retry-After. Short known cooldowns (up to 60 seconds) allow one cancellable Sandbox wait. Cancel keeps the description. Daily exhaustion, unknown timing and longer waits return an error without an automatic retry. Research reports the cooldown immediately. A simultaneous duplicate receives HTTP 409. The cache and local variations work without a key.

Reset estimates depend on provider headers. Restarting clears in-memory cooldowns. AIG cannot increase your free allowance or verify the account billing tier. Use a free account. No fallback provider is configured.

## How a question is answered

1. FastAPI checks for a normalized repeat in SQLite. A hit skips embedding and provider calls.
2. On a miss with saved entries, MiniLM ranks candidates locally. A close rewrite can reuse the answer when the question score and the intent rules both qualify.
3. For a related question, Groq checks saved source excerpts first. If they are insufficient, AIG can search once with Tavily. A miss with no candidates or **Research again** starts with web search.
4. AIG validates the citation numbers against the supplied excerpts before saving a new explanation. Expand the sources to check factual support yourself. Valid numbers alone cannot establish that a claim is true.

## Browse hierarchical memory

Open **Knowledge → Browse domains**. Expand any of the eight organizational roots, then a category or subcategory. Counts include distinct concepts below each branch. A concept may appear in several domains. Select **Focus** to move into a branch. **All knowledge** restores the complete map. Header totals always refer to the whole graph.

On upgrade, rebuild the frontend and restart the server. Refresh any cached page. SQLite verifies a backup beside the existing database under `backups/` before classifying the saved graph once. New verified triples extend the hierarchy in the same transaction. Classification uses local topic cues and supported definitions. Unrecognized topics fall under Everyday & General Knowledge. Answers with no supported triples remain searchable without creating placeholder nodes.

## Explore the graph

**Knowledge** opens the 3D memory network. Each glowing point represents one canonical concept. Solid lines connect recorded claims. Wire outlines show organizational groups and dashed empty outlines contain no acquired knowledge. Shared concepts move into the chosen branch. Hover to highlight, select a domain to move closer and select a point to inspect evidence. Zoom in for finer labels. **Inspect concept** provides a list when points overlap.

Click a domain and then its child labels to move deeper. The floating arrow and Escape return one level and restore the previous camera view. Click an ancestor in the breadcrumb to jump back. **All domains**, Home or a click on empty canvas clears focus and returns to the eight roots. Focus and return use the same 700 ms easing.

Drag to orbit, right-drag to pan and scroll to zoom. With the 3D canvas focused, use the arrow keys to rotate, Shift with arrows to pan, plus or minus to zoom and Home to reset. Use **Browse domains** with Tab and Enter for branch access. Reduced motion preferences suppress the portrait animation and camera transitions.

**2D** offers labeled arrows, direct keyboard selection with Enter or Space, pan and zoom. It activates automatically if WebGL 2 is unavailable. Follow connected concepts and two-hop neighbors in the inspector. A path indicates connectivity only.

Select a labeled arrow to open its evidence, or expand **Evidence** in the inspector to read the matched words. **Original excerpt** shows the surrounding text. The entry button opens the saved answer with the original citation number. An exclamation mark on a 2D link and a conflict notice in the inspector flag disputed claims. A dashed arrow and a NOT label indicate explicit negation. AIG retains both claims without choosing a winner.

New generated answers request up to 12 candidate triples in the existing Groq response. AIG accepts only supported sentence patterns from the sources actually cited. A valid answer may yield no relationships. Direct recall, graph viewing and traversal make zero external calls.

### Names and graph upgrades

The inspector identifies entities, concepts, properties and events. Selecting a node highlights its immediate neighbors. The inspector lists other recorded spellings. For example, “A black hole” and “Black holes” share the name **Black Hole**. AIG preserves modifiers such as “supermassive”. **Similar names** appears when the installed local MiniLM model finds same-category candidates with cosine similarity of at least 0.78. A score alone never merges records.

For an existing Phase 2C installation, stop the old server, rebuild the frontend and start the updated backend using the commands below. On first startup AIG saves and verifies a full SQLite copy under `backups/` beside the database. It archives the original graph in three `legacy_*` tables and consolidates the working graph in one transaction. An error stops the upgrade. Check write permissions and available disk space before retrying. Keep backups private. Older graph IDs can change, so refresh open tabs. Answers, citation numbers, research history and memory vectors survive the upgrade. Later restarts skip consolidation.

### Index earlier answers

AIG scans the cited excerpts locally after saving each answer. On upgrade it backs up SQLite before adding the topic index. Opening **Knowledge** automatically reconciles earlier entries in batches of three, including older scans that found no matches. While open, Knowledge checks for changes every five seconds. Local indexing uses no provider quota.

Open **Topic index** below the graph to jump from a saved question to its concept. **Topic mentions** show where the name occurs. A mention can support a standalone concept even when the excerpt supplies no supported relationship. The inspector lists factual claims separately.

Unlinked entries appear first. **Pending** means the scan has yet to finish. **Claims only** means a relationship was found but the topic itself remains unverified. **No verified topic** means local extraction could not establish a match. Try **Retry locally** or explicitly request **Review with Groq** for candidate relationships. Neither operation guarantees that the source contains enough evidence.

**Review entries** is optional. It sends the first 1,000 characters of up to five cited excerpts per entry to the configured language model. Each click covers up to three entries in one Groq request and uses no Tavily calls. Local scans and Groq reviews are tracked separately. The equivalent PowerShell request for a one-entry Groq review is below.

```powershell
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8010/api/graph/backfill?limit=1'
```

An empty extraction marks a batch as reviewed. Malformed or wholly unsupported nonempty output leaves it pending. A mixed batch keeps only accepted claims and marks those entries reviewed. The counts describe distinct concepts and relationships. Repeated evidence for a claim need not increase either count.

## Recall a question

Submit a saved question with **Research**. AIG ignores case, repeated whitespace and trailing question marks, periods and exclamation marks. The newest matching answer appears with **Recalled from memory**. The original question, timestamp, explanation and source numbers remain intact. Recall works without provider keys as long as the local backend is running.

MiniLM compares changed wording with saved questions and explanations. The feed shows up to three matching entries and their cosine scores. A score measures similarity, never confidence in an answer.

| Result | What happened | External calls |
| --- | --- | --- |
| Recalled from memory | Exact repeat or conservative same-intent paraphrase. Existing entry and citations returned unchanged. | None |
| From saved evidence | A new answer cites only previously saved excerpts. | Groq |
| Memory + new research | Saved evidence had a gap. The answer cites both saved and newly retrieved excerpts. | Groq and Tavily |
| New research | Only new sources were cited. | Tavily and Groq |

Expand a reused source to see its original entry and citation number. Every newly written answer adds one entry. **Research again** bypasses memory for the submitted wording, or the saved question when used in Knowledge. A successful refresh adds a separate version. Earlier versions remain available even if a refresh fails.

## Run locally

Use Python 3.12 and Node.js 22.12+ or 24. Run these commands in PowerShell at the repository root. If the dependencies, model cache and build already exist, run the last command with the Python interpreter from that environment.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.6,<2.10"
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -c "from huggingface_hub import snapshot_download; from backend.semantic import MODEL, REVISION; snapshot_download(MODEL, revision=REVISION, allow_patterns=['*.json','model.safetensors','vocab.txt'])"
npm.cmd ci --prefix frontend
npm.cmd run build --prefix frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -m uvicorn backend.main:create_app --factory --host 127.0.0.1 --port 8010
```

Open [AIG](http://127.0.0.1:8010/) or the [API docs](http://127.0.0.1:8010/docs). Press Ctrl+C in the server terminal to stop it. On macOS or Linux use `python3.12`, `.venv/bin/python`, `npm` and `cp -n .env.example .env` for the corresponding commands. On macOS use the default pip index for PyTorch.

The one-time model setup fetches a pinned all-MiniLM-L6-v2 snapshot with a single ~90 MB weights file. Skip that command if already cached for this user. AIG uses the CPU and loads only local files. Startup fills missing vectors in batches without editing saved entries. If the cache is missing, exact recall still works. Install the model and restart to enable semantic comparison. AIG stops on an unavailable comparison instead of silently sending the question to the web.

FastAPI mounts the built interface at startup. Build before starting the server. For hot reload, run the backend on port 8000 with `--reload` and run `npm.cmd run dev --prefix frontend` in a second terminal. Open the Vite URL. Vite proxies /api to port 8000.

## Enable research

Save the repository-root .env file as UTF-8 and restart the backend. Each setting uses the first nonblank value from the process environment, the root file and the defaults below. The working directory does not affect file lookup. Provider settings show which keys are missing. “API online” means the local backend responded. Only a provider request tests the corresponding key.

| Variable | Purpose |
| --- | --- |
| TAVILY_API_KEY | Key for [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search) |
| LLM_API_KEY | [Groq](https://console.groq.com/docs/openai) key, stored as LLM_API_KEY |
| LLM_BASE_URL | Trusted API base including the version path, default https://api.groq.com/openai/v1 |
| LLM_MODEL | Default openai/gpt-oss-120b, hosted by Groq |
| TAVILY_URL | Full search endpoint, default https://api.tavily.com/search |
| AIG_DB | SQLite file relative to the repository root or absolute, default data/aig.sqlite3 |
| AIG_SIMILARITY_THRESHOLD | Minimum cosine score for candidates, default 0.55. Use a value above 0 and at most 1. Restart after changing it. |

Use free-tier Groq and Tavily accounts with paid usage disabled. Check the endpoints when upgrading an older .env. AIG cannot determine account billing status. It stops on quota errors without retries or fallback models. Keep keys server-side. The configured services receive their respective bearer keys. Search receives the question. The model receives the question and bounded excerpts. Avoid private data. Keep the unauthenticated server on loopback.

## Verify

Use Node 24 for the frontend tests below. For optional local diagnostics, build the frontend and run `node frontend/check-rendering.mjs`. Open [the fallback check](http://127.0.0.1:8010/no-webgl.html) and select Knowledge. Expect the 2D map. Open [the timing check](http://127.0.0.1:8010/frame-check.html), select Knowledge and click a domain. The footer measures intervals between render submissions during movement. Rebuild to remove the diagnostic pages before distributing the app.

For the scenario repair update, **259 backend tests and 32 frontend tests passed, 0 failed**. The production build succeeded with a size warning for the lazy Phaser chunk. One Starlette TestClient deprecation warning remains. The local MiniLM model matched 10 of 10 development labels across three synthetic entries. External search and generation used mocks. These checks measure retrieval and routing on a small fixture set.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd run build --prefix frontend
```

Tests use temporary databases and mocked external providers. No credentials are needed. The labeled retrieval test requires the local model. To print its ten examples and scores, run the following command.

```powershell
.\.venv\Scripts\python.exe -m pytest -q -s backend/tests/test_semantic.py::test_minilm_labeled_retrieval
```

To verify in a browser without spending provider quota, use a question already in Knowledge.

1. Record the entry count, source count and citation numbers. Restart the backend using the command above and reload the page.
2. Submit the same question from Research with different capitalization or spacing. Expect “Knowledge found” and “Recalled from memory”, identical citations and unchanged counts.
3. To verify without keys, start a separate local test instance from the repo root using the same virtual environment. This command uses the existing database and disables provider access for this process only. It leaves .env untouched.

```powershell
.\.venv\Scripts\python.exe -c "import uvicorn; from backend.main import create_app; uvicorn.run(create_app(providers=(None,None,['LLM_API_KEY','TAVILY_API_KEY'])),host='127.0.0.1',port=8012)"
```

4. At [the offline test instance](http://127.0.0.1:8012/) repeat step 2. If Knowledge contains “What are black holes?”, submit “Define black holes.” with the default threshold. Expect a scored match and the same answer and counts. “How do black holes form?” requires evidence review if only the definition is saved. Without keys that request should stop. **Research again** should also report missing keys. Stop the test instance with Ctrl+C.

### Sandbox checks without provider quota

After building the frontend, run the following in PowerShell from the repository root. The last command starts a separate test server with 17 saved scenarios in temporary SQLite.

```powershell
$env:PYTHON = (Resolve-Path .\.venv\Scripts\python.exe).Path
node --test frontend/constellation.test.mjs frontend/navigation.test.mjs frontend/world.test.mjs
& $env:PYTHON -m backend.tests.render_fixtures --serve
```

Open [the isolated library](http://127.0.0.1:8019/), choose **Sandbox** and select each saved scenario. Compare a sprite's position and interaction with **Specification**. Switch back to the generator, keep the saved prompt and generate again to test automatic opening. This test server accepts only its 17 fixture prompts and discards its library when stopped with Ctrl+C.

Run `.\.venv\Scripts\python.exe -m pytest -q backend/tests/test_scenarios.py backend/tests/test_composition.py backend/tests/test_geography.py` in PowerShell to exercise both legacy and current scenarios. If a scenario is already saved, use the offline test instance above. Open it from **Sandbox → Saved scenarios**, compare the seed and target after reloading, and confirm that an attempt to generate reports the missing key.

### Graph checks without provider quota

```powershell
.\.venv\Scripts\python.exe -m pytest -q backend/tests/test_graph.py backend/tests/test_resolution.py backend/tests/test_taxonomy.py backend/tests/test_sync.py
Invoke-RestMethod -Uri 'http://127.0.0.1:8010/api/graph'
```

The first command runs the isolated graph regression cases. The second reads the running server and returns nodes, edges and the pending entry count. A fresh database returns empty lists and zero pending entries.

## API

- POST /api/scenarios accepts `{"prompt":"Explore a forest as a botanist."}`. Empty or oversized descriptions return 422 and a missing model key returns 503 for uncached model-dependent prompts. Add `"vary":true` to rebuild a cached version 3 plan locally. Read newline-delimited JSON through `error` or `complete`. Only the latter includes a committed `scenario` with id, prompt and world.
- GET /api/scenarios lists saved summaries newest first. GET /api/scenarios/{id} revalidates the saved specification, returning 404 for a missing record or 422 for invalid data.

- GET /api/graph/hierarchy returns the eight nested roots with direct and descendant concept IDs and organizational relation type `belongs_to`.
- GET /api/graph returns concept IDs, names and display categories, explicit edges with polarity and conflict IDs, and the pending count.
- GET /api/graph/concepts/{id}?depth=2&direction=both returns aliases, hop distances and original evidence for incident edges. Depth accepts 1–3 and direction accepts `in`, `out` or `both`. Direction filters traversal. The evidence inspector always covers all direct claims.
- GET /api/graph/concepts/{id}/similar returns at most three local name matches. An unavailable encoder can return 503 without blocking graph inspection.
- GET /api/graph/status returns each saved question, its topic concept ID if verified, local status and model review flag.
- Add `?entry_id=N` to either graph POST endpoint below to recheck a specific saved entry. An unknown ID returns 404.
- POST /api/graph/local scans the next three locally unchecked entries and returns the number scanned, supported matches and whether more remain.
- POST /api/graph/backfill?limit=3 processes one batch of 1–3 pending entries. Missing credentials, a busy indexer and extraction failure return 503, 409 and 502 respectively.

- GET /api/health reports availability and missing variable names.
- POST /api/research accepts `{"question":"Why is the sky blue?","force_research":false}` with 1–400 trimmed characters. Omit the flag for normal recall or set it to true to bypass recall. Invalid input returns 422. Missing required credentials detected before streaming return 503. Missing Tavily credentials discovered after evidence review produce a streamed error. Read newline-delimited JSON through the terminal `complete` or `error` event, even for HTTP 200. Each `match` includes `entry_id`, `score` and `equivalent`. Successful responses include `entry` and `origin` (`memory`, `synthesis`, `hybrid` or `research`). If the stream closes early, refresh Knowledge before retrying.
- GET /api/knowledge lists entries newest first and reports total entries and unique cited URLs.
- GET /api/knowledge/{id} returns an explanation and numbered sources, or 404.

## Code map

| File | Responsibility |
| --- | --- |
| [backend/scenario_registry.py](backend/scenario_registry.py) | Supported settings, terrain, objects and interaction effects |
| [backend/repair.py](backend/repair.py) | Normalize new proposals and resolve unambiguous object references before strict validation |
| [backend/intent.py](backend/intent.py) | Structured scene requirements, supported relations and explicit prompt checks |
| [backend/geography.py](backend/geography.py) | Heightmaps, connected waterways and paths, room plans, placement and geometry checks |
| [frontend/src/sandbox/landscape.ts](frontend/src/sandbox/landscape.ts) | Sloped tiles, banks, crossing materials and layered terrain |
| [backend/scenarios.py](backend/scenarios.py) | Plan validation, seeded construction, structural checks and progress |
| [frontend/src/sandbox/WorldView.tsx](frontend/src/sandbox/WorldView.tsx) | Camera controls, read-only selection and viewer lifecycle |
| [frontend/src/sandbox/scene.ts](frontend/src/sandbox/scene.ts) | Phaser scene assembly, sprite picking, object layers and markers |
| [frontend/src/sandbox/world.ts](frontend/src/sandbox/world.ts) | World types, projection, depth, fit and cursor-relative zoom |
| [frontend/src/sandbox/terrain.ts](frontend/src/sandbox/terrain.ts) and [sprites.ts](frontend/src/sandbox/sprites.ts) | Original material and sprite registries |
| [frontend/src/Scenarios.tsx](frontend/src/Scenarios.tsx) | Prompt entry, saved scenarios and specification inspector |
| [backend/main.py](backend/main.py) | Configuration, FastAPI routes, local lookup and provider preflight |
| [backend/store.py](backend/store.py) | SQLite records, transactions, lineage, vectors and distinct URL counts |
| [backend/entities.py](backend/entities.py) | Canonical names, reviewed aliases, types and predicate labels |
| [frontend/src/graphLayout.ts](frontend/src/graphLayout.ts) | Component layout and edge label placement |
| [backend/graph.py](backend/graph.py) | Triple validation, directed NetworkX graph, conflict detection and bounded traversal |
| [frontend/src/Graph.tsx](frontend/src/Graph.tsx) | Interactive map, evidence inspector and indexing control |
| [backend/semantic.py](backend/semantic.py) | Offline MiniLM, normalization, ranking and intent checks |
| [backend/research.py](backend/research.py) | Retrieval decisions, evidence selection, validation and streamed events |
| [backend/providers.py](backend/providers.py) | Tavily and chat completions adapters, error handling and prompts |
| [frontend/src/api.ts](frontend/src/api.ts) | Typed requests and newline-delimited event parsing |
| [frontend/src/main.tsx](frontend/src/main.tsx) and [Panels.tsx](frontend/src/Panels.tsx) | Research and Knowledge views, refresh controls, matches and citations |

See [project goals](PROJECT.md), [technical decisions](DECISIONS.md), [contributor guidance](AGENTS.md) and [AI disclosure](AI_USAGE.md).
