# AIG — AI That Grows

AIG is a local university AI Theory project. Ask a question, follow the research activity and reopen a saved explanation with its supporting excerpts. A fresh database contains zero entries. Phase 1 implements this acquisition loop. Concept learning, recall in future answers and simulations are on the [roadmap](ROADMAP.md).

## Run locally

Use Python 3.12 and Node.js 22.12+ or 24. Run these commands in PowerShell at the repository root. If the dependencies and build already exist, skip to the last command.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm.cmd ci --prefix frontend
npm.cmd run build --prefix frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -m uvicorn backend.main:create_app --factory --host 127.0.0.1 --port 8010
```

Open [AIG](http://127.0.0.1:8010/) or the [API docs](http://127.0.0.1:8010/docs). Press Ctrl+C in the server terminal to stop it. On macOS or Linux use `python3.12`, `.venv/bin/python`, `npm` and `cp -n .env.example .env` for the corresponding commands.

FastAPI mounts the built interface at startup. Build before starting the server. For hot reload, run the backend on port 8000 with `--reload` and run `npm.cmd run dev --prefix frontend` in a second terminal. Open the Vite URL. Vite proxies /api to port 8000.

## Enable research

Edit the root .env file and restart the backend. Existing process environment variables take priority. Provider settings in the top right show which keys are missing. “API online” means the local backend responded. Only a research request tests the keys.

| Variable | Purpose |
| --- | --- |
| TAVILY_API_KEY | Key for [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search) |
| LLM_API_KEY | Key for your [Chat Completions](https://platform.openai.com/docs/api-reference/chat/create) provider |
| LLM_BASE_URL | Trusted API base including the version path, default https://api.openai.com/v1 |
| LLM_MODEL | Model ID offered by your provider, default gpt-4o-mini |
| TAVILY_URL | Full search endpoint, default https://api.tavily.com/search |
| AIG_DB | SQLite file relative to the repository root or absolute, default data/aig.sqlite3 |

Keep keys server-side. The configured services receive their respective bearer keys. Search receives the question. The model receives the question and bounded excerpts. Requests may incur provider charges. Avoid private data. Keep the unauthenticated server on loopback.

## Verify

```powershell
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd run build --prefix frontend
```

Tests use temporary databases and controlled provider responses. No credentials are needed. For a live smoke test, configure both keys, submit “Why is the sky blue?”, check each numbered claim against the expanded excerpts, then restart the server and reopen the entry under Knowledge. Without keys, expect an actionable error and an unchanged count.

## API

- GET /api/health reports availability and missing variable names.
- POST /api/research accepts `{"question":"Why is the sky blue?"}` with 1–400 trimmed characters. Missing credentials return 503 and invalid input returns 422. A started request streams newline-delimited JSON. Read through the terminal `complete` or `error` event, even for HTTP 200. A closed stream without either event leaves the result uncertain. Refresh Knowledge before retrying.
- GET /api/knowledge lists entries newest first and reports total entries and unique cited URLs.
- GET /api/knowledge/{id} returns an explanation and numbered sources, or 404.

See [project goals](PROJECT.md), [technical decisions](DECISIONS.md), [contributor guidance](AGENTS.md) and [AI disclosure](AI_USAGE.md).
