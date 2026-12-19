# AI assistance disclosure

The project owner supplied the vision, stack, seven-day target, Phase 1 requirements and design direction. OpenAI Codex generated the initial backend, frontend, tests, documentation, logo and procedural particle animation, and ran local build and verification steps.

## Verification boundary

- Pytest exercises the HTTP adapters with controlled responses and uses temporary SQLite files. It checks events, validation, missing keys, provider failures, transaction rollback and persistence when the app is recreated.
- Browser checks covered the real local API without credentials. A separate temporary server used clearly labeled test responses to exercise rendering, progress, citations and reopening an entry. These examples were isolated from the main database.
- Live search and model quality have not been evaluated with paid or authenticated services. No generated research findings are presented as experimental evidence.

## During use

A configured external model writes explanations from retrieved excerpts. The project owner should review source support, reproduce the tests, document further assistance and follow the course's submission rules. Record actual provider, model, inputs and outcomes for later experiments without recording secrets.
