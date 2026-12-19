# Phase 1 decisions

## Keep the runtime small

FastAPI serves Vite's compiled React app and /api from one origin. A local demo needs one running process. Developers can use Vite's proxy for hot reload. The app assumes a trusted, single-user machine and has no authentication or tenant boundaries.

## Store evidence with each answer

SQLite owns the records. Entry IDs are integer graph nodes and URLs are string nodes. NetworkX builds a temporary graph from citation rows to count shared sources. Only cited excerpts are stored. Rebuilding avoids a second persistent store that can drift, at the cost of scanning all edges on each library request. Pagination and incremental indexing can follow if the library grows.

The save transaction inserts the question, explanation and numbered excerpts together. A failed insert rolls back the entire entry. A new request creates a new observation even if the question repeats.

## Stream observable work

A POST with a newline-delimited JSON response handles a single question and one-way progress. Each event contains a stage and message. The complete event includes the saved record. This avoids a job queue and a separate socket protocol. There is no resumable job or guarantee that losing a connection cancels a write.

## Isolate provider behavior

Two async interfaces separate search from synthesis. The default adapters use Tavily Search and an OpenAI-compatible Chat Completions endpoint over HTTPX. Configure compatible endpoints through environment variables. For another protocol implement the corresponding interface and wire it in configured_providers. Tests replace HTTP responses or inject adapters.

Search returns up to five distinct HTTP(S) results with excerpts capped at 2,000 characters each. Only numbered excerpts and the question go in the model's user message. A separate system message treats these as untrusted data. The model has no tools. The application resolves citation numbers against retrieved records and renders text through React. Source links lead to external sites.

These constraints limit what untrusted text can do. They cannot guarantee a model will ignore all malicious prose or that a citation supports a claim. Numeric reference checks establish traceability. Evaluate factual support independently before relying on a saved explanation.
