# AIG handoff

Written by Claude Code on 31 December 2026 for the next assistant (ChatGPT/Codex) working on this project. It covers one afternoon of work. Check it against Git and the files before relying on it.

## Read this first

There are two versions of AIG on the owner's computer, and neither contains everything.

| | Version A: this Git repository | Version B: the submission zip |
| --- | --- | --- |
| Where | The `AIG` project folder | `AIG_University_Submission.zip` in Downloads, saved 22:48, about 457 KB |
| Contains | Commit `a9d5a4d`, then branch `handoff-and-rate-limit-fix` with documentation edits and the rate limit fix | The same base, the same rate limit fix and a further round of bug fixes |
| Missing | The extra bug fixes, new tests and start scripts in B | Git history, a few documentation edits made only in A, and this file |
| Tests | 150 backend, 9 frontend | 168 backend, 11 frontend |

**Version B is the newer code and the one intended for submission.** At the time of writing, the running site uses version A.

Two other copies are out of date and should not be submitted or used as a source:

- `AIG_University_Submission.zip` inside the project folder (about 158 KB). It was built before the rate limit fix.
- The older project in `Documents/ChatGPT/AIG`. Do not delete that folder: the server currently runs with its `.venv`.

## What the owner asked for

1. Get the site running in a browser so they can click through it and record a video.
2. Make it submission ready: fix bugs, smooth the transitions and maps, and test it.
3. Prepare a clean submission package with complete documentation and no credentials or private data.
4. Fix the Groq error "Temporary model rate limit (HTTP 429)".
5. Write this handoff.

Two Claude sessions shared the work. One worked on this computer. The other worked on a separate copy and produced version B.

## What was done on this computer (version A)

- **Setup.** Confirmed this folder was the current version, reused the existing Python 3.12 environment, built the frontend and started the server on `127.0.0.1:8010`. The computer's default Python is 3.11.
- **Backup.** Saved the database as `data/backups/aig-before-recording-20261231.sqlite3` before the first start.
- **Documentation.** README gained an introduction, architecture overview, table of the eight AI Theory concepts, clearer API setup and the missing Sandbox routes. AI_CONCEPTS gained an index. ROADMAP's broken table and PROJECT's outdated scope notes were corrected. Some README, AI_CONCEPTS, AI_USAGE and ROADMAP edits were already uncommitted from an earlier Codex session and were kept.
- **Rate limit fix.** `ChatCompletions._complete` in `backend/providers.py` now waits for short limits and retries up to 4 times within about 75 seconds. Daily, unknown and longer limits still stop at once. The message in `backend/quota.py` no longer mentions "saved environments". Version B has the same fix.

## What the other session did (version B)

This comes from B's changelog and a comparison of the code. The session on this computer did not write it.

- Reset works on databases upgraded from earlier versions.
- The Sandbox conversation survives page changes. Failed research no longer uses up the single request.
- Sandbox recall ignores filler words, so unrelated memories no longer appear.
- "5!" and "5" count as different questions. Oversized IDs and malformed text return a validation error. Other websites cannot send writes to the local API.
- The 3D camera stays in place when knowledge arrives. Zoom and dragging ease. The 2D map uses the full width.
- Pages and entries have addresses, so Back, Forward and reload work. Evidence opens in the page.
- Added `start.bat`, `start.sh`, `start.py`, `Evidence.tsx`, `route.ts` and new regression tests.

## What was verified

| Check | Version A | Version B |
| --- | --- | --- |
| Backend tests, with MiniLM installed | 150 passed | 168 passed |
| Frontend tests | 9 passed | 11 passed |
| Production build | Passed | Passed |
| Browser check on this computer | Research, Knowledge, Sandbox and settings opened. Map focus, 2D view and a saved answer worked. | Not done |
| Rate limit retry | A local stand-in for Groq refused twice, then a reply arrived after 16 seconds | Covered by its own tests |

Claude made no live Groq or Tavily requests. After the fix, the server log showed the owner's own use of the live site: seven Sandbox turns and two research requests returned HTTP 200, and one Sandbox turn failed (see below).

## Open items

1. **Combine the versions.** Bring B's code into this repository, keep the better documentation from each, then rerun every check. Compare file by file. PROJECT, README and AI_CONCEPTS differ, and version A's PROJECT scope notes are newer.
2. **One Sandbox turn returned HTTP 502 after the rate limit fix.** The log does not record why. The code returns 502 when the model reply is unusable or a provider request fails. It has not been investigated. Version B handles these cases the same way.
3. **Rebuild the submission zip** if anything changes after version B, and scan it again for credentials.
4. **GitHub is behind.** Local `main` was 35 commits ahead of `origin/main` before this work. This work is committed locally on `handoff-and-rate-limit-fix`. Nothing was pushed when this file was written.
5. **For the owner.** Check that AI_USAGE.md meets the course's AI rules, and add a name, student ID and course if required.

## Rules to keep

- Never commit, print or package `.env`, the `data` folder or API keys.
- Do not reset memory or replace the owner's database. Back it up first if a change touches it.
- Avoid test questions that spend the owner's Groq or Tavily quota. Use fixtures.
- Follow AGENTS.md. Tests and commands are in README.md under Verify.

## Run it

From the project folder in PowerShell, using the environment that already exists:

```powershell
& "$HOME\Documents\ChatGPT\AIG\.venv\Scripts\python.exe" -m uvicorn backend.main:create_app --factory --host 127.0.0.1 --port 8010
```

Then open http://127.0.0.1:8010/. Rebuild with `npm.cmd run build --prefix frontend` after any frontend change, and restart after any backend change.

## Message to paste into ChatGPT

> Read HANDOFF.md, AGENTS.md and README.md in the AIG project before changing anything. Check the current Git status and branch. Compare the project folder with the newer AIG_University_Submission.zip in Downloads, then tell me how you would combine them. Do not touch .env or the data folder, and do not push to GitHub until I approve.
