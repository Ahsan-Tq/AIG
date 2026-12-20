# AIG — AI That Grows

AIG is a local university AI Theory project. Phase 2 searches persistent memory before searching the web. A fresh SQLite database contains zero entries. Each stored answer keeps its own numbered citations and excerpts.

## Recall a question

Submit a saved question with **Research**. AIG ignores case, repeated whitespace and trailing question marks, periods and exclamation marks. The newest matching answer appears with **Recalled from memory**. The original question, timestamp, explanation and source numbers remain intact. Recall works without provider keys as long as the local backend is running.

If the wording changes, AIG may need web research. **Research again** on a result or in Knowledge explicitly requests a fresh web search using the saved question. A successful refresh adds a separate version. Earlier entries remain in Knowledge. If a refresh fails, the previous version is still available.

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

Save the repository-root .env file as UTF-8 and restart the backend. Each setting uses the first nonblank value from the process environment, the root file and the defaults below. The working directory does not affect file lookup. Provider settings show which keys are missing. “API online” means the local backend responded. Only a research request tests the keys.

| Variable | Purpose |
| --- | --- |
| TAVILY_API_KEY | Key for [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search) |
| LLM_API_KEY | [Groq](https://console.groq.com/docs/openai) key, stored as LLM_API_KEY |
| LLM_BASE_URL | Trusted API base including the version path, default https://api.groq.com/openai/v1 |
| LLM_MODEL | Default openai/gpt-oss-120b, hosted by Groq |
| TAVILY_URL | Full search endpoint, default https://api.tavily.com/search |
| AIG_DB | SQLite file relative to the repository root or absolute, default data/aig.sqlite3 |

Use free-tier Groq and Tavily accounts with paid usage disabled. Check the endpoints when upgrading an older .env. AIG cannot determine account billing status. It stops on quota errors without retries or fallback models. Keep keys server-side. The configured services receive their respective bearer keys. Search receives the question. The model receives the question and bounded excerpts. Avoid private data. Keep the unauthenticated server on loopback.

## Verify

```powershell
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd run build --prefix frontend
```

Tests use temporary databases and mocked providers. No credentials are needed. The tests count search and model requests, verify persistence after reopening the app and exercise failed and successful refreshes.

To verify in a browser without spending provider quota, use a question already in Knowledge.

1. Record the entry count, source count and citation numbers. Restart the backend using the command above and reload the page.
2. Submit the same question from Research with different capitalization or spacing. Expect “Knowledge found” and “Recalled from memory”, identical citations and unchanged counts.
3. To verify without keys, start a separate local test instance from the repo root with the virtual environment active. This command uses the existing database and disables provider access for this process only. It leaves .env untouched.

```powershell
python -c "import uvicorn; from backend.main import create_app; uvicorn.run(create_app(providers=(None,None,['LLM_API_KEY','TAVILY_API_KEY'])),host='127.0.0.1',port=8012)"
```

4. At [the offline test instance](http://127.0.0.1:8012/) repeat step 2. **Research again** should report missing keys. Resubmit normally to confirm the earlier answer is still available. Stop the test instance with Ctrl+C.

## API

- GET /api/health reports availability and missing variable names.
- POST /api/research accepts `{"question":"Why is the sky blue?","force_research":false}` with 1–400 trimmed characters. Omit the flag for normal recall or set it to true to bypass recall. Missing credentials return 503 only when new research is needed. Invalid input returns 422. A started request streams newline-delimited JSON. Read through the terminal `complete` or `error` event, even for HTTP 200. Successful responses include `entry` and `origin` (`memory` or `research`). A closed stream without either event leaves the result uncertain. Refresh Knowledge before retrying.
- GET /api/knowledge lists entries newest first and reports total entries and unique cited URLs.
- GET /api/knowledge/{id} returns an explanation and numbered sources, or 404.

See [project goals](PROJECT.md), [technical decisions](DECISIONS.md), [contributor guidance](AGENTS.md) and [AI disclosure](AI_USAGE.md).
