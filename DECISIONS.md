# AIG decisions

## Ten shared-engine worlds

The catalog in `frontend/src/worlds/catalog.ts` supplies ten world factories. Each gallery card draws a cropped map once with the shared renderer, then disposes the temporary view. Only the small preview canvas is cached. Selecting a card creates a fresh session. Leaving through Worlds releases the animation frame, input handlers, resize observer, terrain buffer and optional audio context. Each factory owns its tiles, objects, residents and schedules. Dimensions are per map. Fixed terrain equations and seeded planting add variation to authored outdoor landmarks. Only the experiment seed changes incident and NPC choices. Map drawing uses reusable local Canvas primitives.

The same four-neighbor search handles land, boat and shuttle travel. Impassable tiles, water, space, occupied items and explicit hazard zones constrain navigation. Boats and shuttles switch traversal modes at paired dock cells. Gravity reduces shuttle speed near the black hole and a protected radius excludes entry. This is a game rule, with no orbital integration. The cave, mezzanine and upstairs use paired in-memory maps. A stair action changes the active map and remounts the camera while preserving both maps' objects. Inactive floors suspend movement.

The app continues its normal startup health and memory reads. World selection, simulation and rendering have no provider dependency. Separate agent research, rewards and emotional changes remain deferred.

## World 01 runs locally from an authored map

The school needs repeatable room access, object identity and independent movement. A fixed map in `frontend/src/worlds/school.ts` owns the layout, places, resident roster and schedules. Each catalog entry supplies a fresh world factory. `model.ts` defines the row-major tile ID, collision and interaction records and four-neighbor breadth-first search. A closed unlocked door opens on passage. A locked door blocks routing. Object actions require an adjacent cell and are checked again on arrival.

`simulation.ts` advances at 20 steps per second. A seeded pseudo-random sequence selects resident destinations, weather and incidents. The same settings and player actions at the same ticks reproduce an experiment. Wall-clock time and the display frame rate are excluded from these choices. Delayed frames have bounded catch-up. Crowds can delay a route. The floating AIG can pass a resident in a narrow aisle. Temporary incident locks release after 45 simulation seconds. Manual locks override the timer.

`art.ts` caches the immutable terrain and small pixel sprites. `view.ts` draws visible walls, people and stateful objects by projected depth on Canvas 2D. Obstructing walls fade and AIG is drawn last. This keeps the live map independent of the older Phaser snapshot viewer. Only opening the archive requests saved scenario data. No change to research, graph storage or credentials is required.

`Worlds.tsx` presents manual commands and current session data. The nine personality dimensions are optional across separate baseline, temporary and development records. Values remain unset until an agent design is approved. No biological needs or simulated emotional responses run here.

## Repair the proposal before validating the world

The strict snapshot reader also used to receive raw model plans. Missing defaults, extra model coordinates, display names used as references and common synonyms could reject a viable scene before the builder ran. The generic final error obscured the reason. The local downhill grammar also required text after the river.

Keep saved snapshots on their existing validation path. For new prompts, use a full-match local grammar where available. Otherwise request a JSON object and normalize the proposal with `backend/repair.py`. Normalize compatible types, fill defaults, reject collisions and let the deterministic builder assign positions. Preserve object labels and resolve only unique bindings. One model correction remains available. Diagnostics use local messages and schema fields. Unsupported requests can yield an editable suggestion without a save.

Village lanes are one-cell strips around a central block. Reserve them during placement, keep the central well clear of the spawn, and verify both lane and placement constraints. Windows, wells and palms reuse the existing sprite registry. No simulation rules or pathfinding were added.

## Shared Groq quota and scenario reuse

One ChatCompletions instance owns a lock and a monotonic cooldown. Check remaining tokens against an approximate input length plus 256 tokens before sending. Use the longest relevant reset and retry delay. With no usable timing, suppress immediate requests for 60 seconds or 24 hours for explicit daily exhaustion. Never loop on 429. Sandbox may wait once, independently of the existing invalid-plan correction. Cancellation aborts the stream. No credentials, response bodies or quota state are stored in SQLite.

Reuse the existing scenarios table. A matching version 3 snapshot must pass Scenario validation before reuse. Local variation preserves the plan, reruns the builder with a new seed and commits only a validated result. Concurrent prompt matching folds whitespace and case. Persistent cache hits require exact trimmed text to preserve name and objective details.

## Phase 3.2 refinement · Validate features against saved geometry

A surface and an aisle could previously satisfy a mountain description with a flat scene. Version 3 separates the proposed scene from its constructed geometry. The configured Groq model describes required and optional features, object keys, placement, relations and equipment. Local English cues restore familiar omissions and reject some incompatible proposals. Unknown vocabulary, failed geometry or missing mandatory objects enter the existing single correction path. The system cannot independently recover every unfamiliar noun or interpret every negation.

Store half-level heights, ordered river and route cells and room bounds in the existing scenario JSON. Keeping the river trace beneath a bridge allows checking both its continuity and the visible deck. Use a seeded generator and four-neighbor grid checks for reproducible placement. A connection around a river source keeps both banks in the same floor graph. Validate connected ground and access to props after placement. These checks establish structural connectivity only. There is no physical model of traversable slopes.

Phaser bakes elevated maps into diagonal strips so the next ridge can cover earlier sprites. A flat interior still uses one ground canvas. The renderer derives textures and role equipment from local allowlists. The character and deck reserve foreground cells during placement. Large sprites may still obstruct other objects. Versions 1 and 2 read their stored layouts without generating geography or rewriting SQLite records.

## Composed places and named objects

The original validator required a preset key, matching keywords and integer counts of recognized objects. A hallway with lockers failed both the place and object checks. Version 2 keeps the six presets and permits a site assembled from a supported enclosure and surface. The setting label must occur in the prompt. It selects no code, CSS, sprite path or mechanic. Lighting or weather and terrain accents come from the enclosure and surface registries.

The plan stores one descriptor per named prop key. For example, `"locker":{"name":"Locker","type":"storage","count":10,"color":"blue","material":"metal"}` produces ten separate IDs. All ten use the registered storage painter and the same validated attributes. A type determines the allowed interaction descriptors and height. The renderer uses color for texture selection. Material is descriptive. To add another shape, extend `PROPS` and the frontend `props` painters together, then extend the fixture and coverage checks.

Integer counts keep their original meaning for registered components. In legacy saves, a site or named prop selects snapshot version 2. Version 1 retains its original fields and placement algorithm. Both versions use the same SQLite table and revalidate on read. Changing a type's semantics in a later release will require compatibility handling.

## Phase 3.2 · Treat rendering as a read-only projection

Use a lazy Phaser 3.90 Canvas scene embedded in React. Phaser handles rendering. React owns navigation, the accessible object list, resource quantities and the debug specification. The viewer receives a validated world as a prop. It has no provider, database or action interface. The backend retains authority over every cell and object.

Bake terrain once per world and reuse its textures during zoom. Separate sprite instances retain their IDs, anchors and depth. Replace individual material definitions in `terrain.ts` or painters in `sprites.ts` by their existing keys. Sprite textures use an 80 × 80 canvas with a foot anchor at (40, 70). New art can preserve the anchor without changing generation. Unmapped tiles and sprites display in pink with their missing keys listed.

The camera uses viewport dimensions and projected bounds. A ResizeObserver follows the host. On unmount React aborts input listeners, disconnects the observer and requests Phaser destruction. The next mount waits for Phaser's destruction event. The large game library loads only when opening a world. This trades a larger first viewer load for keeping Phaser outside the initial Research bundle.

## Phase 3.1 · Separate interpretation from construction

Groq receives a description and a bounded vocabulary. The response selects components, counts, resources and a layout. Python owns positions, identifiers, collision checks, consequences and asset names. This keeps the model response short and limits its authority. The application parses data only. It permits one new plan after validation failure. An explicit unsupported response or provider failure ends the request immediately.

Store the entire version 1 snapshot and its prompt in a separate SQLite table. A seed alone cannot reproduce a model's interpretation. A read revalidates the stored world without calling Groq or rebuilding it. Future schema or registry changes must preserve the version 1 reader or migrate saved data. The simulation has no access to research memory in this milestone.

A shared newline-delimited JSON reader handles both Research and Sandbox. The UI reports the latest real stage. The backend commits the scenario before emitting success.

## Phase 3.0 · Empty Sandbox workspace

The Sandbox tab renders an empty accessible section inside AIG's shared navigation and visual theme. The previous implementation remains available at [a5d5152](https://github.com/Ahsan-Tq/AIG/tree/a5d5152). Its dedicated renderer, assets, simulation, endpoints and storage methods have been retired together.

The removal requires no database migration. Existing installations retain their experimental tables. A private SQLite backup preserves the final experiment. New installations create only the research and knowledge schema. Backups stay outside version control.

Future work starts with a validated scenario generated from a prompt. The [roadmap](ROADMAP.md) describes how environment construction, perception, decisions, telemetry, learning and visual evaluation will build on it.

## Graph identity and consolidation

**Identity.** A deterministic comparison key makes ingestion and migration agree. Use a small English count-noun vocabulary and reviewed aliases so suffix stripping cannot turn “Mars” into “Mar”. Keep qualifying words. Store every distinct accepted surface form in `concept_aliases`. Earlier versions retained only the node name and source quotes, so some historical spellings exist only in the quotes. Category labels use heuristics for display and comparison.

**Name comparison.** Reuse the installed MiniLM encoder. Cache normalized name vectors per process on demand under a separate lock so encoding does not hold the network lock. Rank other nodes in the same category by cosine similarity. The top three at or above 0.78 are review suggestions. This heuristic threshold is independent of question recall. Even equal vectors have no write path. No new model or external request is required.

**Upgrade.** An existing concepts table without `concept_aliases` triggers an immediate SQLite transaction. A second connection backs up the database before any schema changes. Integrity and foreign key checks must pass. Rename the three original graph tables to preserve the audit trail, then rebuild signed edges and union evidence by entry, citation number and quote. Archive invalid endpoints and collapsed self-loops without publishing those edges. Commit the schema marker with the data. A failed upgrade rolls back, and a successful one runs once. The archive and private backup consume additional disk space. Stop old processes before upgrading because graph IDs may change.

## Phase 2C evidence-backed graph

**Cost and separation.** Groq proposes one bounded JSON array after the cited answer under an AIG_GRAPH marker. Only the final accepted draft can supply metadata. The ordinary answer validator sees the plain text, and graph validation sees only cited sources. This avoids a second completion per answer. An absent or invalid metadata section can leave the entry pending. Exact recall and direct semantic reuse bypass extraction.

**Durability.** The answer, sources, lineage and available embeddings commit first. A separate SQLite transaction records concepts, signed relationships, original source references and review markers. A graph failure leaves the answer usable. Original entry and source number form a foreign key, and the write checks the quote against that original excerpt. Conflicting claims never overwrite each other.

**Local recovery.** Run `index_local` after the answer commits. A separate `topic_scans` marker allows a one-time rescan of entries that the older local pass had marked complete. Write the marker together with validated claims, topic references and category memberships. Failed transactions remain retryable. Knowledge drains the initial backlog in requests of at most three. A failed batch can be retried by entry.

**Evidence boundaries.** A citation can support the presence of a name without supporting a triple. Store a source span in `topic_evidence` with both the owning answer and the original citation. Resolve names through the same canonical key as edge endpoints. Reject unverified labels. A small set of complete relative clauses permits an explicit definition to be extracted without treating the remainder as another claim.

**Navigation.** Use the hierarchy for breadcrumbs and an in-memory pose per visited level for Back. `navigation.ts` interpolates target, shortest azimuth, polar angle and orbit distance together. A 700 ms smoothstep avoids crossing the target and supports redirection from the current pose. Manual orbit and zoom interrupt the flight. Unvisited ancestors use their default framing. The view history lives only in the mounted scene.

**Groq backfill.** Only an explicit request invokes Groq for old entries. A targeted retry handles one entry. Otherwise one batch covers the oldest one to three pending records with at most five excerpts each and 1,000 characters per excerpt. Dense temporary IDs map back to original citations. One process-local lock prevents overlapping backfill requests. A valid empty array counts as a review. Mixed output retains supported claims only. A malformed or wholly rejected nonempty batch can be retried. The input and output caps prioritize free-tier costs over exhaustive coverage.

**Network.** SQLite is authoritative. NetworkX loads a MultiDiGraph on startup. On graph reads a lock protects the addition of relationships with IDs beyond the last loaded ID. This assumes append-only writes. Parallel predicates and both polarities are allowed. Traversal reads a directed, reversed or undirected view for up to three hops. It never asserts a new edge.

**Display.** The SVG map places each connected component in a separate band. Breadth-first layers start at a high-degree node. Curved arrows and staggered predicate labels separate parallel claims. Selecting an arrow moves its evidence to the top of the inspector. Spatial distance is a layout choice. The inspector distinguishes direct statements from two-hop reachability. Only the selected node's direct evidence is fetched. The overview still returns the whole topology and is intended for small libraries. See [AI concepts](AI_CONCEPTS.md) for validation and conflict limits.

## Phase 2B semantic memory

Exact lookup remains first. A separate SQLite table holds two normalized 384-dimensional little-endian float32 vectors per entry, one for the question and one for the answer with citation numbers removed. A pinned all-MiniLM-L6-v2 model runs offline on CPU. The index key includes the model revision and preprocessing version. Startup backfills missing pairs in batches of 16. Old entries, including older versions of the same question, remain unchanged. Installation is explicit to keep network traffic out of model loading.

For this small library, a linear scan avoids a vector service. Compare the query against both vectors, use the higher cosine, keep the newest version per normalized question and return the best three above or at the configured cutoff. Newer IDs break ties. The default 0.55 is a starting point for local experiments. Direct reuse also requires a question cosine of at least 0.75 and the same subject and intent under narrow English rewrite rules. Lowering the candidate cutoff cannot weaken that minimum. MiniLM truncates long inputs, so details late in an answer can be missed.

For other matches, take up to five distinct cited excerpts in rotation across candidates. The configured language model sees these untrusted excerpts and the new question. Prior generated prose is excluded. The model must answer the whole question with citations or return INSUFFICIENT. Only that explicit gap, an empty pool or a forced refresh warrants a web search. Provider errors and malformed drafts never trigger a search on their own. After a gap, require a citation to additional evidence. Allow one correction across the entire request.

Number evidence within the current request. Each reused reference retains its original URL, excerpt, entry ID and source number through a separate lineage table, even across multiple generations. Determine the result label from the evidence actually cited. Citation validation checks reference integrity. Coverage and factual support still depend on model judgment and human review.

## Phase 2A persistent recall

The local SQLite file is the source of truth. A deterministic SQLite function case-folds the question, normalizes Unicode to NFC, collapses whitespace and trims trailing sentence punctuation. Internal operators, accents and word order remain significant. This makes ordinary repeats predictable and keeps “C” and “C++” separate. It cannot infer paraphrases.

The lookup searches in descending entry ID order and loads the first match through the same record reader as Knowledge. No migration, key backfill or global uniqueness constraint is needed, so older entries stay readable and explicit refreshes keep history. Lookup is linear in the worst case. A persisted index can be considered for larger libraries.

The route checks memory before requiring credentials. It resolves the lookup in a worker thread before sending HTTP headers so that misses without credentials retain the existing 503 behavior. The streamed memory events report this lookup. A hit returns the stored record directly without calling either provider, revalidating old model output or writing a new row. A forced refresh skips the lookup. Every newly generated answer, including one synthesized solely from saved excerpts, goes through the citation validator and save transaction.

## Report what the request actually did

`memory` returns an existing record. `synthesis` saves a new answer using only prior evidence. After a web search, `hybrid` requires citations to both prior and fresh evidence. `research` means the answer cited only new evidence, even if the system considered older material first. The origin describes this request. The Knowledge view shows saved answers with their source lineage.

The displayed score is the higher of question and answer similarities. Only question similarity can qualify a candidate for direct semantic recall, and it must meet the higher of the configured threshold and 0.75. This separation lets a matching passage contribute evidence without granting permission to reuse an entire answer.

## Handle unavailable services

If the model cache is unavailable, a normalized repeat can still succeed. When a semantic comparison is required and cannot run, the request stops. A successful initial search or forced refresh can save an answer while deferring its vectors to startup backfill. A missing provider identified before streaming produces HTTP 503. A missing search key discovered after synthesis reports an error in the stream. Quota failures stop the request.

## Serve the local workspace

FastAPI serves Vite's compiled React app and /api from one origin. A local demo needs one running process. Developers can use Vite's proxy for hot reload. The app assumes a trusted, single-user machine and has no authentication or tenant boundaries.

## Store evidence with each answer

SQLite owns the records. Entry IDs are integer graph nodes and URLs are string nodes. NetworkX builds a temporary graph from citation rows to count shared sources. Only cited excerpts are stored. Rebuilding avoids a second persistent store that can drift, at the cost of scanning all edges on each library request. Pagination and incremental indexing can follow if the library grows.

The save transaction inserts the question, explanation, numbered excerpts, any lineage references and available vector pair together. A failed insert rolls back the entire entry.

The temporary citation graph only counts URLs. The persistent semantic network has a separate schema for concepts, predicates, polarity and evidence.

## Stream observable work

A POST with a newline-delimited JSON response handles a single question and one-way progress. Each event contains a stage and message. The complete event includes the saved record. This avoids a job queue and a separate socket protocol. There is no resumable job or guarantee that losing a connection cancels a write.

## Isolate provider behavior

Two async interfaces separate search from synthesis. The default adapters use Tavily Search and an OpenAI-compatible Chat Completions endpoint over HTTPX. Configure compatible endpoints through environment variables. For another protocol implement the corresponding interface and wire it in configured_providers. Tests replace HTTP responses or inject adapters.

Search returns up to five distinct HTTP(S) results with excerpts capped at 2,000 characters each. The model receives the numbered excerpts and question. One correction attempt can include the untrusted draft using the same evidence. A separate system message treats these as untrusted data. The model has no tools. The application resolves citation numbers against retrieved records and renders text through React. Source links lead to external sites.

These constraints limit what untrusted text can do. They cannot guarantee a model will ignore all malicious prose or that a citation supports a claim. Numeric reference checks establish traceability. Evaluate factual support independently before relying on a saved explanation.

## Hierarchical memory

Keep categories in a separate parent-linked SQLite tree with many-to-many concept membership. This preserves canonical identity, signed claims and NetworkX traversal. New graph writes update only the participating endpoints. A first upgrade backs up the database and indexes prior claims transactionally. Organizational counts exclude duplicate descendants.

Classification runs locally to avoid extra provider quota. Category agreement gives a small ranking preference after global thresholding. Preserve the strongest global match and continue validating citations. Category labels can be ambiguous and never provide factual support. A later evaluation should measure routing quality and latency on a larger library.

## Monochrome research workspace

IBM Plex Mono is bundled locally. The animated canvas in `Orb.tsx` represents agent activity independently of graph size. The live research log continues to use server events. The portrait responds to pointer movement and changes speed during processing. Its animation stops offscreen and respects reduced motion.

The Knowledge view loads Three.js on demand. `constellation.ts` places domains at separate anchors and recursively distributes their children along a spiral in local coordinates. Each canonical node has one rendered position. Its default position favors the smaller domain when membership overlaps. Focusing a different branch moves the point to its other location.

`Space.tsx` batches points, factual segments and organizational outlines into three draw groups. The labels use a projected canvas overlay with collision checks. Idle scenes render on demand. Camera movement and new IDs observed between graph reads schedule finite animation frames. The pixel ratio is capped at 1.6. `Graph.tsx` retains the directed SVG map for keyboard users, missing WebGL 2 and context loss. Spatial distance carries no inferential meaning.
