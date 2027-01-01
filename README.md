# AIG — AI That Grows

**University release v1.0** · [Verification report](RELEASE_VERIFICATION.md)

## Project introduction

AIG is a university AI Theory project that answers questions from a growing SQLite library. It starts with zero saved entries. Research adds explanations and cited excerpts. The language and embedding models keep their original weights.

Growth here means new evidence, new relationships and later reuse that you can inspect. [PROJECT.md](PROJECT.md) states the research question and the agent loop.

## Features

- **Research** streams progress and cited explanations. SQLite stores answers and source excerpts together. Exact recall works offline. Local MiniLM ranks related entries before Groq considers saved evidence or Tavily searches the web.
- **Knowledge** reconstructs a directed NetworkX graph from SQLite. Explore the eight organizational domains, inspect supporting excerpts and review conflicting claims. The Three.js view has a keyboard-accessible 2D alternative.
- **Sandbox** combines recent dialogue, retrieved evidence and an optional scenario. The model proposes actions and narrates fictional consequences. The local engine checks available actions, resource use and the step budget.
- **Provider settings** show which keys are missing and offer a confirmed memory reset with a verified backup.

## Technical architecture

The React and TypeScript frontend uses Vite and serves three workspaces through a single FastAPI process. The browser talks to the local API. Python handles provider calls, retrieval, validation and storage.

```mermaid
flowchart TD
  UI["Research · Knowledge · Sandbox"] --> API["FastAPI"]
  API --> R["Research and citation validation"]
  API --> G["NetworkX graph and taxonomy"]
  API --> E["Bounded experiment sessions"]
  E --> M["MiniLM and evidence retrieval"]
  R --> M
  R --> T["Tavily Search"]
  R --> L["Groq"]
  E --> L
  M --> DB[(SQLite)]
  G --> DB
  R --> DB
  E --> DB
```

| Layer | Technology |
| --- | --- |
| Interface | React, TypeScript, Vite, Three.js |
| API and agent logic | Python, FastAPI, Pydantic, HTTPX |
| Semantic retrieval | Sentence Transformers, all-MiniLM-L6-v2 on the CPU |
| Knowledge graph | NetworkX |
| Storage | SQLite |
| External services | Tavily Search, and Groq through an OpenAI-compatible API |

## AI Theory concepts

Each concept is explained with its code, checks and limits in [AI_CONCEPTS.md](AI_CONCEPTS.md).

| Concept | In AIG | Code |
| --- | --- | --- |
| Intelligent agents | Perceives a question or scenario, then recalls, reviews evidence, searches or stops | [research.py](backend/research.py) |
| Knowledge representation | Answers, cited excerpts, signed claims and their origin | [store.py](backend/store.py) |
| Semantic networks | Concepts joined by labeled, directed relationships with evidence | [graph.py](backend/graph.py) |
| Retrieval-augmented generation | Retrieved excerpts ground each new answer, and its citations are checked | [research.py](backend/research.py), [providers.py](backend/providers.py) |
| Persistent memory | Entries, embeddings and claims survive a restart and are reused | [store.py](backend/store.py), [semantic.py](backend/semantic.py) |
| Decision-making | Actions are proposed by the model and checked against rules, resources and a budget | [experiments.py](backend/experiments.py) |
| Experiential learning | Outcomes and taught facts are stored with their source type and retrieved later | [chamber.py](backend/chamber.py), [store.py](backend/store.py) |
| Simulated behavioural expression | A labeled expression selects the particle motion. It is not evidence of emotion. | [Formation.tsx](frontend/src/Formation.tsx) |

[AI concepts and tests](AI_CONCEPTS.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Architecture decisions](DECISIONS.md) · [AI disclosure](AI_USAGE.md)

## Quick start

1. Install [Python 3.12](https://www.python.org/downloads/). The launcher accepts Python 3.11 through 3.13. Release verification used Python 3.12.
2. Double-click `start.bat` on Windows, or run `./start.sh` on macOS and Linux.
3. The first start creates `.venv`, installs the packages, downloads the local MiniLM model and creates `.env`. Later starts skip the installation. The browser opens at http://127.0.0.1:8010/ when AIG is ready.
4. For new research and Sandbox conversation, add your keys to `.env` and restart. See [API configuration](#api-configuration). Saved answers and maps work without keys.

Install Node.js 24 before first launch so the startup script can build the frontend from the locked dependencies. A new copy starts with an empty memory. To carry over an existing one, stop AIG and copy its `.env` and `data` folder into the new folder before starting. Set `AIG_PORT` to use another port.

## Sandbox

The Sandbox supports local conversation and scenario sessions with a Canvas portrait. Initiation and each turn use the configured chat provider and local memory. Scenario runs are limited to five actions, with up to three per continuation. Research is explicitly requested once per session, and a failed attempt does not use up the request. A conversation stays open while you visit other pages. Historical experimental evidence remains accessible through Knowledge.

## Reset AIG Memory

Open Provider settings, expand Reset AIG Memory and type the exact confirmation phrase shown. The local server verifies a SQLite backup in the database directory's backups folder before clearing learned records, including tables kept from earlier versions. The reset ends all experiments, invalidates older writes and reloads open tabs. The eight taxonomy roots and provider configuration remain. This assumes one backend process.

To recover, stop the server and point AIG_DB at a copy of the named backup in a fresh directory, then restart. Keep the original backup intact. Backups contain the prior research and experimental data.

## How a question is answered

1. FastAPI checks for a normalized repeat in SQLite. Case, spacing and final punctuation do not matter, but a factorial such as “5!” stays distinct from “5”. A hit skips embedding and provider calls.
2. On a miss with saved entries, MiniLM ranks candidates locally. A close rewrite can reuse the answer when the question score and the intent rules both qualify.
3. For a related question, Groq checks saved source excerpts first. If they are insufficient, AIG can search once with Tavily. A miss with no candidates or **Research again** starts with web search.
4. AIG validates the citation numbers against the supplied excerpts before saving a new explanation. Expand the sources to check factual support yourself. Valid numbers alone cannot establish that a claim is true.

## Browse hierarchical memory

Open **Knowledge → Browse domains**. Expand any of the eight organizational roots, then a category or subcategory. Counts include distinct concepts below each branch. A concept may appear in several domains. Select **Focus** to move into a branch. **All knowledge** restores the complete map. Header totals always refer to the whole graph.

On upgrade, rebuild the frontend and restart the server. Refresh any cached page. SQLite verifies a backup beside the existing database under `backups/` before classifying the saved graph once. New verified triples extend the hierarchy in the same transaction. Classification uses local topic cues and supported definitions. Unrecognized topics fall under Everyday & General Knowledge. Answers with no supported triples remain searchable without creating placeholder nodes.

## Explore the graph

**Knowledge** opens the 3D memory network. Each glowing point represents one canonical concept. Solid lines connect recorded claims. Wire outlines show organizational groups and dashed empty outlines contain no acquired knowledge. Shared concepts move into the chosen branch. Hover to highlight, select a domain to move closer and select a point to inspect evidence. Zoom in for finer labels. **Inspect concept** provides a list when points overlap.

Click a domain and then its child labels to move deeper. The floating arrow and Escape return one level and restore the previous camera view. Click an ancestor in the breadcrumb to jump back. **All domains**, Home or a click on empty canvas clears focus and returns to the eight roots. Focus and return use the same 700 ms easing. New knowledge appears without moving the camera.

Drag to orbit, right-drag to pan and scroll to zoom. With the 3D canvas focused, use the arrow keys to rotate, Shift with arrows to pan, plus or minus to zoom and Home to reset. Use **Browse domains** with Tab and Enter for branch access. Reduced motion preferences suppress the portrait animation and camera transitions.

**2D** offers labeled arrows, direct keyboard selection with Enter or Space, pan and zoom towards the pointer. It activates automatically if WebGL 2 is unavailable. Follow connected concepts and two-hop neighbors in the inspector. A path indicates connectivity only.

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

## Installation and local execution commands

The [quick start](#quick-start) runs these steps for you. Use Python 3.12 and Node.js 22.12+ or 24. Run these commands in PowerShell at the repository root. If the dependencies, model cache and build already exist, run the last command with the Python interpreter from that environment.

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

Each page and saved entry has its own address, so Back, Forward and reload keep your place. Open [AIG](http://127.0.0.1:8010/) or the [API docs](http://127.0.0.1:8010/docs). Press Ctrl+C in the server terminal to stop it. On macOS or Linux use `python3.12`, `.venv/bin/python`, `npm` and `cp -n .env.example .env` for the corresponding commands. On macOS use the default pip index for PyTorch.

The one-time model setup fetches a pinned all-MiniLM-L6-v2 snapshot with a single ~90 MB weights file. Skip that command if already cached for this user. AIG uses the CPU and loads only local files. Startup fills missing vectors in batches without editing saved entries. If the cache is missing, exact recall still works. Install the model and restart to enable semantic comparison. AIG stops on an unavailable comparison instead of silently sending the question to the web.

FastAPI mounts the built interface at startup. Build before starting the server. For hot reload, run the backend on port 8000 with `--reload` and run `npm.cmd run dev --prefix frontend` in a second terminal. Open the Vite URL. Vite proxies /api to port 8000.

## API configuration

Fill in the blank LLM_API_KEY and TAVILY_API_KEY values in the repository-root .env file. Save it as UTF-8 and restart the backend. Each setting uses the first nonblank value from the process environment, the root file and the defaults below. The working directory does not affect file lookup. Provider settings show which keys are missing. “API online” means the local backend responded. Only a provider request tests the corresponding key.

| Variable | Purpose |
| --- | --- |
| TAVILY_API_KEY | Key for [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search) |
| LLM_API_KEY | [Groq](https://console.groq.com/docs/openai) key, stored as LLM_API_KEY |
| LLM_BASE_URL | Trusted API base including the version path, default https://api.groq.com/openai/v1 |
| LLM_MODEL | Default openai/gpt-oss-120b, hosted by Groq |
| TAVILY_URL | Full search endpoint, default https://api.tavily.com/search |
| AIG_DB | SQLite file relative to the repository root or absolute, default data/aig.sqlite3 |
| AIG_SIMILARITY_THRESHOLD | Minimum cosine score for candidates, default 0.55. Use a value above 0 and at most 1. Restart after changing it. |

Use free-tier Groq and Tavily accounts with paid usage disabled. Check the endpoints when upgrading an older .env. AIG cannot determine account billing status. When Groq asks for a short pause, AIG waits and retries up to four times within 75 seconds. It stops on longer or daily limits and never switches to another model. Keep keys server-side. The configured services receive their respective bearer keys. Search receives the question. The model receives the question and bounded excerpts. Avoid private data. Keep the unauthenticated server on loopback. Requests that change data are refused when they come from another website.

## Demonstration

1. Start with a fresh database. In PowerShell set `$env:AIG_DB = "data/demo.sqlite3"` before launching the server. Use a new filename for a clean run. Confirm zero entries and sources.
2. In Research ask “What is a black hole?” Inspect the cited excerpts. Repeat the question with different capitalization and check that counts stay fixed.
3. Open Knowledge and inspect the topic index and any supported relationships. If no relationship appears, compare the wording of the sources with the proposed claim.
4. In Sandbox choose **Initiate Experiment** and ask about black holes. Check the activity feed for retrieved evidence. Select **Introduce scenario** and describe a spacecraft approaching a black hole with an escape objective. Compare the selected action, rule outcome and fictional narrative. Use **Next step** or **Run up to 3 steps**.
5. Terminate the experiment, restart the backend with the same database and reopen Knowledge. Check saved experimental evidence. For a clean demonstration, use the confirmed reset only on the intended database.

## Known limitations

- The model may misinterpret a prompt. Citation validation checks references, and extraction accepts limited language patterns. Inspect the evidence before relying on a claim.
- Semantic matching depends on the local MiniLM cache. The small labeled evaluation does not establish general accuracy.
- Scenario rules track actions and single-use resources. The model generates narrative consequences without a physics engine. Expressions are simulated. Sessions and dialogue are temporary. Explicit testimony and eligible outcomes persist separately.
- New research and conversation require configured services and available quota. Sandbox research is limited to one explicit request per session. The local server assumes one trusted user and one process.

## Verify

Use Node 24 for the frontend tests. Run the following from the project root.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
node --experimental-strip-types --test frontend/*.test.mjs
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

### Graph checks without provider quota

```powershell
.\.venv\Scripts\python.exe -m pytest -q backend/tests/test_graph.py backend/tests/test_resolution.py backend/tests/test_taxonomy.py backend/tests/test_sync.py
Invoke-RestMethod -Uri 'http://127.0.0.1:8010/api/graph'
```

The first command runs the isolated graph regression cases. The second reads the running server and returns nodes, edges and the pending entry count. A fresh database returns empty lists and zero pending entries.

## API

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
- POST /api/experiments starts a Sandbox session and returns its key. POST /api/experiments/{key}/control/{operation} suspends, resumes or terminates it. GET /api/experiments/{key}/phase reports progress.
- POST /api/experiments/{key}/turn accepts `{"kind":"message","text":"Hello"}`. The kinds are `awaken`, `message`, `scenario`, `step`, `teach` and `research`. An expired session returns 404.
- GET /api/chamber/memory/{id} returns one saved experimental finding or taught fact.
- POST /api/memory/reset requires the exact confirmation phrase, saves a backup and clears learned records.

## Code map

| File | Responsibility |
| --- | --- |
| [backend/main.py](backend/main.py) | Configuration, FastAPI routes, local lookup and provider preflight |
| [backend/store.py](backend/store.py) | SQLite records, transactions, lineage, vectors and distinct URL counts |
| [backend/entities.py](backend/entities.py) | Canonical names, reviewed aliases, types and predicate labels |
| [frontend/src/graphLayout.ts](frontend/src/graphLayout.ts) | Component layout and edge label placement |
| [backend/graph.py](backend/graph.py) | Triple validation, directed NetworkX graph, conflict detection and bounded traversal |
| [frontend/src/Graph.tsx](frontend/src/Graph.tsx) | Interactive map, evidence inspector and indexing control |
| [backend/semantic.py](backend/semantic.py) | Offline MiniLM, normalization, ranking and intent checks |
| [backend/research.py](backend/research.py) | Retrieval decisions, evidence selection, validation and streamed events |
| [backend/providers.py](backend/providers.py) | Tavily and chat completions adapters, error handling and prompts |
| [backend/experiments.py](backend/experiments.py) and [chamber.py](backend/chamber.py) | Sandbox sessions, scenario rules and experimental memory |
| [frontend/src/Sandbox.tsx](frontend/src/Sandbox.tsx) | Conversation, scenario controls and activity feed |
| [frontend/src/Space.tsx](frontend/src/Space.tsx) | 3D map and camera |
| [start.py](start.py) | First-run setup and launch |
| [frontend/src/api.ts](frontend/src/api.ts) | Typed requests and newline-delimited event parsing |
| [frontend/src/main.tsx](frontend/src/main.tsx) and [Panels.tsx](frontend/src/Panels.tsx) | Research and Knowledge views, refresh controls, matches and citations |

See [project goals](PROJECT.md), [technical decisions](DECISIONS.md), [contributor guidance](AGENTS.md) and [AI disclosure](AI_USAGE.md).

## Release views

![Research workspace on a fresh installation](docs/Research.png)

![Knowledge workspace on a fresh installation](docs/Knowledge.png)

![Sandbox workspace on a fresh installation](docs/Sandbox.png)

## Future development

Measure retrieval quality on a larger labeled corpus and evaluate scenario consistency across repeated runs.

## Verified release checks

169 backend tests and 11 frontend tests passed. TypeScript and the Vite production build passed. Live provider, browser and reset results are recorded in [RELEASE_VERIFICATION.md](RELEASE_VERIFICATION.md).
