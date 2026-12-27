# AIG — AI That Grows

## Research question

Can an agent with an initially empty external memory acquire evidence, connect related concepts and use that memory to answer questions and improve choices in a simulated environment?

The language model brings prior training. The empty starting state refers to the project's persistent memory. Growth means observable additions, corrections, relationships and later reuse. AIG does not update neural model weights.

## Intended agent loop

1. Receive a question or observe an environment. Identify the information needed.
2. Search memory and identify gaps. Choose a bounded research action for unresolved gaps.
3. Collect untrusted evidence. Synthesize a cited explanation and retain its provenance.
4. Connect concepts to evidence and to each other. Preserve disagreements and uncertainty.
5. Retrieve what is relevant to the next problem. Explain which knowledge influenced the answer or action.
6. Compare the outcome with an empty-memory baseline and record failures.

## Phase 2C boundary

A user initiates each question. AIG checks SQLite for a normalized repeat first, then ranks saved questions and answers locally. Direct recall uses an existing answer with its original citations and leaves counts unchanged. A related question can produce a new answer from saved excerpts. When coverage is insufficient, AIG searches for additional evidence. Explicit refresh goes straight to web research. AIG validates citations and saves each new explanation with its cited evidence, source lineage and available embeddings in a single transaction. The source count deduplicates exact URLs.

AIG extracts explicit subject–predicate–object claims from cited evidence. SQLite stores the claims and original references. NetworkX reconstructs a directed multigraph for the Knowledge page. Bounded traversal shows connectivity, and conflict checks preserve both versions of a claim. The graph currently supports inspection. Answer retrieval still uses normalized and semantic memory. Autonomous web topic selection, logical deduction and conflict resolution remain future work.

## Sandbox boundary

Sandbox turns descriptions into validated, saved world specifications. A language model proposes a constrained plan and Python constructs the grid and interaction rules. The builder supports six presets and composes ordinary places from indoor or outdoor surfaces, layouts and typed props. New worlds persist a heightmap, routes, watercourses and room boundaries where applicable. Local checks compare these layers with the requested features and spatial relations before a save. Reopening a scenario reads the original snapshot. Phaser draws the stored grid, agent, objects and target as an inspectable isometric scene. The agent stays at its starting position and takes no actions. See the [roadmap](ROADMAP.md) for planned simulation work.

## Demonstration target

Begin with a fresh database and ask a narrow question. Inspect the evidence and show the record survives a restart. Ask a follow-up and trace which prior evidence was reused. Compare correct choices, search calls and citations supported by their excerpts. Report failures alongside successes.
