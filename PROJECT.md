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

Phase 3.4.1 introduces World 01, a handcrafted 64 × 64 school. Phase 3.5.1 offers ten playable worlds through a responsive gallery of previews drawn from the maps. Returning to the gallery ends the current run. Laboratory, House and Warehouse share the school’s 64 × 64 scale. Forest, Mountain, City and Space use 96 × 96 grids. Desert and Archipelago use 128 × 128 grids. Each has an authored layout or fixed terrain rules and its own local events. See [Sandbox progress](SANDBOX_PROGRESS.md) for controls and verification. AIG moves and acts under direct player commands. Local rules govern residents, the school timetable, weather, lights, bells and incidents. Every classroom, the library, computer lab, staff room and cafeteria have walkable routes through the hallway. The main entrance leads to the courtyard and playground.

AIG has a schema for initial traits, temporary emotional state and longer-term development. All three layers start empty. Future work may evaluate discovery, learning, experimentation and successful application of evidence. School currently makes no decisions for AIG, assigns no rewards and writes no experience to research memory.

The previous scenario builder remains available through its backend API. Saved snapshots open in the read-only Phaser archive. They stay separate from the live school session.

## Demonstration target

Begin with a fresh database and ask a narrow question. Inspect the evidence and show the record survives a restart. Ask a follow-up and trace which prior evidence was reused. Compare correct choices, search calls and citations supported by their excerpts. Report failures alongside successes.
