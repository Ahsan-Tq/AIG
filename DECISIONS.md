# AIG decisions

## Phase 2B semantic memory

Exact lookup remains first. A separate SQLite table holds two normalized 384-dimensional little-endian float32 vectors per entry, one for the question and one for the answer with citation numbers removed. A pinned all-MiniLM-L6-v2 model runs offline on CPU. The index key includes the model revision and preprocessing version. Startup backfills missing pairs in batches of 16. Old entries, including older versions of the same question, remain unchanged. Installation is explicit to keep network traffic out of model loading.

For this small library, a linear scan avoids a vector service. Compare the query against both vectors, use the higher cosine, keep the newest version per normalized question and return the best three above or at the configured cutoff. Newer IDs break ties. The default 0.55 is a starting point for local experiments. Direct reuse also requires a question cosine of at least 0.75 and the same subject and intent under narrow English rewrite rules. Lowering the candidate cutoff cannot weaken that minimum. MiniLM truncates long inputs, so details late in an answer can be missed.

For other matches, take up to five distinct cited excerpts in rotation across candidates. The configured language model sees these untrusted excerpts and the new question. Prior generated prose is excluded. The model must answer the whole question with citations or return INSUFFICIENT. Only that explicit gap, an empty pool or a forced refresh warrants a web search. Provider errors and malformed drafts never trigger a search on their own. After a gap, require a citation to additional evidence. Allow one correction across the entire request.

Number evidence within the current request. Each reused reference retains its original URL, excerpt, entry ID and source number through a separate lineage table, even across multiple generations. Determine the result label from the evidence actually cited. Citation validation checks reference integrity. Coverage and factual support still depend on model judgment and human review.

## Phase 2 recall

The local SQLite file is the source of truth. A deterministic SQLite function case-folds the question, normalizes Unicode to NFC, collapses whitespace and trims trailing sentence punctuation. Internal operators, accents and word order remain significant. This makes ordinary repeats predictable and keeps “C” and “C++” separate. It cannot infer paraphrases.

The lookup searches in descending entry ID order and loads the first match through the same record reader as Knowledge. No migration, key backfill or global uniqueness constraint is needed, so older entries stay readable and explicit refreshes keep history. Lookup is linear in the worst case. A persisted index can be considered for larger libraries.

The route checks memory before requiring credentials. It resolves the lookup in a worker thread before sending HTTP headers so that misses without credentials retain the existing 503 behavior. The streamed memory events report this lookup. A hit returns the stored record directly without calling either provider, revalidating old model output or writing a new row. A forced refresh skips the lookup. Only successful new research goes through the citation validator and save transaction.

## Keep the runtime small

FastAPI serves Vite's compiled React app and /api from one origin. A local demo needs one running process. Developers can use Vite's proxy for hot reload. The app assumes a trusted, single-user machine and has no authentication or tenant boundaries.

## Store evidence with each answer

SQLite owns the records. Entry IDs are integer graph nodes and URLs are string nodes. NetworkX builds a temporary graph from citation rows to count shared sources. Only cited excerpts are stored. Rebuilding avoids a second persistent store that can drift, at the cost of scanning all edges on each library request. Pagination and incremental indexing can follow if the library grows.

The save transaction inserts the question, explanation and numbered excerpts together. A failed insert rolls back the entire entry.

## Stream observable work

A POST with a newline-delimited JSON response handles a single question and one-way progress. Each event contains a stage and message. The complete event includes the saved record. This avoids a job queue and a separate socket protocol. There is no resumable job or guarantee that losing a connection cancels a write.

## Isolate provider behavior

Two async interfaces separate search from synthesis. The default adapters use Tavily Search and an OpenAI-compatible Chat Completions endpoint over HTTPX. Configure compatible endpoints through environment variables. For another protocol implement the corresponding interface and wire it in configured_providers. Tests replace HTTP responses or inject adapters.

Search returns up to five distinct HTTP(S) results with excerpts capped at 2,000 characters each. The model receives the numbered excerpts and question. One correction attempt can include the untrusted draft using the same evidence. A separate system message treats these as untrusted data. The model has no tools. The application resolves citation numbers against retrieved records and renders text through React. Source links lead to external sites.

These constraints limit what untrusted text can do. They cannot guarantee a model will ignore all malicious prose or that a citation supports a claim. Numeric reference checks establish traceability. Evaluate factual support independently before relying on a saved explanation.
