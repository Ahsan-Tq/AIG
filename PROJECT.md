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

## Phase 2 boundary

A user initiates each question. AIG checks SQLite for an exact normalized match first. Recall reads the latest stored version with its original citations. A miss or explicit refresh uses the web pipeline, which validates citation references and saves the result in one transaction. Each successful research run adds one entry. Recall leaves counts unchanged. The source count deduplicates exact URLs.

NetworkX currently relates entries to sources. Autonomous topic selection, concept edges, recall across paraphrases, conflict resolution and Sandbox behavior are future work.

## Demonstration target

Begin with a fresh database and ask a narrow question. Inspect the evidence and show the record survives a restart. In later phases, ask a follow-up and trace which prior evidence was reused. Run the same small deterministic task with and without that evidence. Compare correct choices, search calls and citations supported by their excerpts. Report failures alongside successes.
