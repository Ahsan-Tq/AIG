# AI assistance disclosure

The project owner supplied the vision, stack, seven-day target, Phase 1 requirements and design direction. OpenAI Codex generated the initial backend, frontend, tests, documentation, logo and procedural particle animation, and ran local build and verification steps.

## Verification boundary

Codex implemented the Phase 2 SQLite lookup, activity events, origin labels, refresh controls and regression tests. Browser checks used the built React app against local FastAPI servers with outbound provider HTTP blocked. One temporary database exercised first research, normalized recall, forced refresh and latest-version recall. Another used a snapshot of existing knowledge with both keys disabled. The counters recorded zero search and model calls for recall. These checks measure reuse and preservation of citations, not the quality of the underlying answer.

- Pytest exercises the HTTP adapters with controlled responses and uses temporary SQLite files. It checks events, validation, missing keys, provider failures, transaction rollback and persistence when the app is recreated.
- Browser checks covered the real local API without credentials. A separate temporary server used clearly labeled test responses to exercise rendering, progress, citations and reopening an entry. These examples were isolated from the main database.
- Live search and model quality have not been evaluated with paid or authenticated services. No generated research findings are presented as experimental evidence.

## During use

A configured external model writes explanations from retrieved excerpts. The project owner should review source support, reproduce the tests, document further assistance and follow the course's submission rules. Record actual provider, model, inputs and outcomes for later experiments without recording secrets.
