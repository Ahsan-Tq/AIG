# AI concepts in AIG

AIG learns by saving answers and their evidence in SQLite. Its model weights stay fixed. This guide describes the code through Phase 2B. The examples use the default similarity threshold of 0.55.

## One question, three decisions

Suppose the only saved question is “What are black holes?”

| Next question | Evidence from the implementation | Decision |
| --- | --- | --- |
| “WHAT are black holes?!” | Same normalized text | Return the newest saved version directly. |
| “Define black holes.” | Question cosine 0.884 and the same definition intent | Return the original answer and citations locally. |
| “How do black holes form?” | Question cosine 0.790 but a different intent | Check whether the original excerpts explain formation. Search only if more evidence is needed. |

The last two scores come from the [local MiniLM test](backend/tests/test_semantic.py). A high score can identify a useful entry even when its answer would miss the point of the new question.

## Intelligent agents and PEAS — bounded agent implemented

An agent perceives an environment and selects actions to achieve a goal. PEAS describes its **performance measure, environment, actuators and sensors**. It is a design framework for describing AIG.

| PEAS element | AIG today |
| --- | --- |
| Performance measure | Return relevant, traceable answers, avoid unnecessary provider calls and preserve prior records. Tests check these properties individually. |
| Environment | The user's question, local SQLite memory and configured external services. |
| Actuators | Return an entry, request synthesis, search the web, save evidence or report an error. |
| Sensors | Question text, refresh flag, stored matches, cosine scores, provider outputs and errors. |

**Code.** [main.py](backend/main.py) routes a request through `create_app` and its `investigate` endpoint. [research.py](backend/research.py) implements the decisions in `respond` and `research`.

**Verification.** `test_empty_refresh_and_unrelated` and `test_missing_search_key_after_gap` passed. They check action selection and stopping when a required service is unavailable.

**Limit.** A user initiates each run. The policy is programmed. Autonomous goal selection, a learned reward function and simulated environments are planned or outside the current scope.

## Persistent memory — implemented

Persistent memory lets an agent reuse experience across sessions. AIG stores each successful new answer and its evidence together. Normalized repeats read the latest version without appending another entry. A successful explicit refresh appends a version.

**Code.** [store.py](backend/store.py) defines `question_key`, `Store.save`, `Store.recall` and `Store.get`. [main.py](backend/main.py) checks for an exact hit before requiring credentials.

**Verification.** `test_pipeline_survives_restart`, `test_recall_without_keys_and_miss`, `test_explicit_research_keeps_history_and_latest_valid_answer` and `test_transaction_rolls_back` passed. Reopening the database preserved citations. A failed save left no partial entry.

**Limit.** Normalization preserves internal punctuation and word order. Direct recall has no automatic freshness check. The user can request new research.

## Knowledge representation — implemented for answers and evidence

Knowledge representation organizes information so a program can retrieve and relate it. AIG represents an answer as text linked to numbered sources. Each source includes a title, URL and excerpt. Reused evidence points back to the original entry and citation number even when its new number differs.

**Code.** [store.py](backend/store.py) defines `Source` and the `entries`, `sources`, `source_lineage` and `memory_vectors` tables. `Store.save` and `Store._entry` write and reconstruct records. [Panels.tsx](frontend/src/Panels.tsx) displays citations in `Response`.

**Verification.** `test_related_synthesis_and_lineage_across_restart` passed. An original source numbered 4 became citation 1 in a new answer, with its original reference intact across reuse.

**Limit.** The store contains prose and selected excerpts. It has no formal ontology, independent claim records or complete archived pages.

## Information retrieval — implemented

Information retrieval selects relevant material from a collection. AIG tries normalized lookup and local ranking first. It rotates through the ranked entries to collect up to five distinct URL and excerpt pairs. A miss, an explicit refresh or a declared evidence gap can trigger one Tavily search for up to five results.

**Code.** [research.py](backend/research.py) contains `recalled_sources`, `respond` and `research`. [providers.py](backend/providers.py) contains `Tavily.search` and `safe_url`.

**Verification.** `test_related_gap_uses_only_cited_provenance` and `test_search_failure` passed with controlled provider responses. They cover evidence order, use of new sources and failed searches.

**Limit.** The bounded candidate and excerpt pools may omit useful evidence. The application relies on provider excerpts and does not independently crawl or assess every source.

## Vector embeddings — implemented

An embedding maps text to a numerical vector. Semantically similar text tends to have nearby directions. AIG uses a pinned Sentence Transformers all-MiniLM-L6-v2 snapshot on the CPU. Each entry has two normalized 384-dimensional vectors, one for the question and one for answer text with numeric citations removed.

**Code.** [semantic.py](backend/semantic.py) contains `_model`, `encode`, `Memory.pairs` and `Memory.backfill`. [store.py](backend/store.py) stores missing pairs through `Store.unindexed` and `Store.add_vectors`. The index key includes the model revision and preprocessing version.

**Verification.** `test_backfill_reopen_and_offline_reuse` passed with an instrumented encoder. `test_minilm_labeled_retrieval` passed with real local weights. Startup fills missing pairs and reuses existing pairs on subsequent starts.

**Limit.** The model needs a one-time installation and truncates long inputs. Exact recall remains available if the model cannot load. AIG performs inference only.

## Semantic search — implemented

Semantic search retrieves related meanings across different wording. AIG ranks the latest indexed version of each normalized question and returns at most three candidates. Direct reuse also requires matching English intent and subject rules and a sufficiently high question score. Other candidates supply excerpts for evaluation.

**Code.** [semantic.py](backend/semantic.py) defines `intent`, `Match` and `Memory.rank`. [research.py](backend/research.py) emits matches through `respond`. [Panels.tsx](frontend/src/Panels.tsx) renders them in `Feed`.

**Verification.** `test_minilm_labeled_retrieval` passed all ten cases with three stored examples. Three rewrites qualified for reuse, four related questions required review and three unrelated questions returned no candidates.

**Limit.** This is a small development set. The English rules can miss paraphrases. Matching intent cannot guarantee that an old answer is complete or up to date.

## Cosine similarity — implemented

Cosine measures the angle between two vectors. For unit vectors it equals their dot product. AIG computes query-to-question and query-to-answer cosines and displays the larger score. It ranks entries at or above `AIG_SIMILARITY_THRESHOLD`, breaking ties by newest entry ID. Direct semantic recall requires the **question** score to reach `max(0.75, configured threshold)` plus the intent check.

**Code.** [semantic.py](backend/semantic.py) implements normalization and ranking in `Memory._unit` and `Memory.rank`. [main.py](backend/main.py) reads the threshold through `settings`.

**Verification.** `test_ranking_threshold_and_versioning` passed using known vectors. It checks ranking order, the three-result limit, a higher configured threshold, rejected invalid configuration and separation of index versions.

**Limit.** Cosine measures textual similarity. It provides no calibrated probability of correctness. Comparing every indexed pair scales linearly with library size.

## Knowledge-based reasoning — limited evidence synthesis implemented

Knowledge-based reasoning uses stored information to draw conclusions. AIG supports a limited form through retrieval-augmented generation. Groq receives the new question and numbered source excerpts. If it returns `INSUFFICIENT` on saved evidence, AIG can add fresh evidence. The final answer must then cite at least one new excerpt. One citation correction is allowed across the whole request.

**Code.** [providers.py](backend/providers.py) defines `ChatCompletions.explain`. [research.py](backend/research.py) selects evidence and validates citation IDs with `research` and `normalize_citations`.

**Verification.** `test_related_synthesis_and_lineage_across_restart`, `test_related_gap_uses_only_cited_provenance` and `test_no_unsupported_saves_or_unbounded_retries` passed with mocked responses. They check synthesis, combined evidence, rejection of invalid references and bounded retries.

**Limit.** This is model-assisted synthesis. There is no symbolic inference engine. Reference validation cannot prove that an excerpt entails a claim. A model can misjudge sufficiency, and live answer quality was outside this verification.

## Semantic networks and knowledge graphs — planned

A semantic network represents concepts as nodes with meaningful relationships such as “is a type of”. A knowledge graph can attach evidence to each relationship so that it can be inspected and traversed.

**Current code.** [store.py](backend/store.py) uses `Store.library` to build a temporary NetworkX graph connecting entry IDs to cited URLs. It counts distinct source URLs. Citation lineage is stored separately in SQLite.

**Verification.** `test_pipeline_survives_restart` and `test_groq_pipeline` passed their entry and source-count checks. No concept extraction, concept traversal or graph reasoning was tested because those capabilities are absent.

**Next step.** Define a small set of typed concept relationships, link each edge to cited evidence and test that the graph can be reconstructed after restart. Graph visualization and Sandbox remain planned.

## Reproduce the checks

Follow the [setup and verification instructions](README.md#verify). The named tests are in [test_api.py](backend/tests/test_api.py), [test_config.py](backend/tests/test_config.py) and [test_semantic.py](backend/tests/test_semantic.py). External providers are mocked. See [AI usage](AI_USAGE.md) for the verification boundaries.
