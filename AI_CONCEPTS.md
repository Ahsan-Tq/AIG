# AI concepts in AIG

AIG learns by saving answers and their evidence in SQLite. Its model weights stay fixed. This guide describes the code through the Phase 3.2 terrain refinement. The examples use the default similarity threshold of 0.55.

## Phase 3.2 refinement · Grounding language in space

**Semantic parsing** converts text into a small set of symbols. [Features and extract](backend/intent.py) distinguish mandatory terrain and named props from optional scenery. A relation like `descent` constrains the generated route. An omitted river in a recognized English description can be restored from the words in the prompt. The [tests](backend/tests/test_geography.py) exercise omissions, a missing locker, invalid model fields and correction limits. The checks cover a bounded vocabulary and rely on Groq for unfamiliar descriptions.

**Procedural generation** constructs a particular scene from parameters. [landscape and interior](backend/geography.py) use a seeded phase, a shaped height field, a channel, connected line segments and room partitions. [place](backend/geography.py) assigns objects to compatible cells while reserving entrances and sightlines. [landscape.ts](frontend/src/sandbox/landscape.ts) samples corner heights, draws banks and exposed faces, and groups cells by diagonal. Replaying a plan and seed reproduces its geometry. Asking the model again can change the plan.

**Spatial constraint checking** tests predicates on actual coordinates. [verify](backend/geography.py) checks neighboring cells, grades, deck alignment, room thresholds, object zones and distances. A crossing requires a level three-cell deck spanning a river at one route intersection. A nearby black hole lies two to five grid steps from the ship by Manhattan distance. Corruption tests reject a flattened mountain, broken river, reversed descent, wrong deck material and displaced entrance. The geometry tests and five browser scenes check initial conditions only. They establish no agent perception, physical water flow or ability to complete actions.

## Compositional world representation

Compositionality means describing a new situation by combining familiar parts. A hallway and a road can share the same spatial arrangement while using different materials and objects. A locker and a filing cabinet can share a storage shape while retaining different names.

- **Interpretation** uses the existing language model to propose a place phrase, enclosure, surface, layout, role and object descriptions. [Site, Prop and Plan](backend/scenarios.py) constrain the proposal. The [registry](backend/scenario_registry.py) maps a type to allowed rule descriptors. New labels cannot introduce code or mechanics.
- **Spatial construction** uses seeded placement. For a plain aisle without room or terrain layers, `placement_cells` enumerates two rows along the longer dimension and `construct` shuffles these slots and reserves the center. Validation checks occupancy, the central spawn, connectivity, counts, target IDs and rule references. It computes no agent route.
- **Rendering** resolves a prop type to a shared local illustration. [WorldView](frontend/src/sandbox/WorldView.tsx) joins the object key to its name and attributes. A doorway marks a threshold in a connected classroom layout. There is no adjoining classroom simulation, movement or learned behavior.
- **Evaluation** includes [31 composition tests](backend/tests/test_composition.py) and six new ordinary locations in the renderer fixtures. They check strict validation and repeatability given a plan and seed. They cannot measure how reliably a live model interprets an unfamiliar scene. One correction is permitted for invalid plans.

## Phase 3.2 · Visualizing an environmental representation

The model interprets a prompt in Phase 3.1. Python constructs and validates a world. Rendering that world uses deterministic graphics algorithms. No new AI algorithm, training, perception or policy runs in the viewer.

| Technique | Implementation | Check and limit |
| --- | --- | --- |
| Isometric projection maps grid coordinates to a fixed perspective. | [world.ts](frontend/src/sandbox/world.ts) places a cell at screen coordinates `32(x−y)` and `16(x+y−elevation)`. `arrange` orders sprites by diagonal, elevation and ID. | Reopened fixtures check every object and spawn. A synthetic test checks elevated projection and tie breaking. Version 1 uses flat elevations. Wall cutaways and exposed soil are visual details. |
| Procedural drawing builds consistent art from reusable materials. | [terrain.ts](frontend/src/sandbox/terrain.ts) paints the stored terrain using seeded texture details. [sprites.ts](frontend/src/sandbox/sprites.ts) maps sprite IDs to local artwork. [effects.ts](frontend/src/sandbox/effects.ts) draws condition overlays. | Registry coverage includes the 17 current object kinds and four agent sprites. Texture variation and ambient motion never add objects or change world state. |
| Scene inspection connects a visible mark to a saved state record. | [scene.ts](frontend/src/sandbox/scene.ts) checks the frontmost opaque sprite pixel before testing the ground footprint. [WorldView.tsx](frontend/src/sandbox/WorldView.tsx) joins the selected ID to its declared rule. | Browser checks selected a forest tree and the laboratory target. A dense cluster can obscure an object. The object list provides direct access. Inspection never executes an action. |

The [renderer tests](frontend/world.test.mjs) load seventeen snapshots from the [mocked fixture builder](backend/tests/render_fixtures.py). The tests examine the scene data and camera math. Visual appearance and switching were checked separately in a browser.

## Phase 3.1 · Representing a possible world

Consider the request to pilot a spacecraft near a black hole and escape. The model selects an open-space setting, a hazard and an exit. Python turns these choices into objects with distinct cells. An escape objective must reference a real exit. Nothing moves during generation.

| Concept and purpose | Implementation | Verification and limits |
| --- | --- | --- |
| Scenario generation translates a description into an initial state. | `ChatCompletions.scenario` in [providers.py](backend/providers.py) sends the description and registry instructions to the configured model. `generate` in [scenarios.py](backend/scenarios.py) coordinates interpretation, construction and saving. | Mock responses cover all six original presets and explicit rejection. The checks cannot establish that a live model understands every detail. |
| Structured output constrains free text to typed fields. | `interpret` rejects duplicate JSON keys. Pydantic `Plan.compatible` checks strict types, setting-specific vocabulary, object budgets and target compatibility. | Tests reject extra fields, invalid counts, invented objectives and bad targets. One correction is allowed. English cue checks can miss paraphrases. |
| Procedural construction generates variation with repeatable rules. | `construct` seeds a local Python random generator with the trimmed prompt's CRC32. It fills a row-major grid, shuffles eligible cells and optionally orders them by distance to a cluster center or boundary. Clear lanes reserve space for access. | Replay tests compare full worlds at a fixed plan and seed and verify that a different seed changes terrain. Reproducibility assumes the same builder and runtime. Each side spans 8–32 tiles. |
| Environmental representation encodes state and allowed changes as data. | [scenario_registry.py](backend/scenario_registry.py) maps kinds to interactions and consequences. `Scenario` stores resources, conditions, terrain, spawn, objects, rules and an optional objective. Tiles, sprites, elevation, animation, effects and depth order describe the isometric view. | Tests reject forged assets and mechanics and verify exact reopening after restart. Earlier versions used flat ground. Version 3 stores per-cell elevation. Consequences remain inert. |
| Structural feasibility checks whether a goal can be approached. | `Scenario.consistent` removes blocked cells from a four-neighbor NetworkX grid, checks connectivity and requires an adjacent free cell at every object. It checks the spawn, IDs, rule bindings and objective target. | Corrupted worlds with overlap, disconnected floor or invalid references fail. This checks a single interaction structurally. It provides no path, policy, physics or guarantee of success during play. |

The [35 original scenario tests](backend/tests/test_scenarios.py) use temporary databases and mocked providers. Generated worlds remain separate from evidence-backed knowledge.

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

**Research scope.** Users initiate research. Sandbox perception, autonomous decisions and experiential learning are planned in the [roadmap](ROADMAP.md).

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

## Semantic networks and knowledge graphs — implemented

A semantic network represents concepts as nodes and their relationships as labeled, directed edges. A knowledge graph can also preserve the evidence for each claim. For example, a source stating “Earth orbits the Sun.” supports the triple **Earth → orbits → the Sun**. The direction matters. Reversing the endpoints changes the assertion.

**Representation and algorithm.** [store.py](backend/store.py) defines `concepts`, `relationships`, `relationship_evidence` and `graph_reviews`. A relationship is unique by subject ID, predicate, object ID and polarity. [graph.py](backend/graph.py) builds a NetworkX `MultiDiGraph` in `KnowledgeGraph._sync`. Edge IDs act as keys so multiple predicates and conflicting claims can coexist between the same nodes. Startup loads all persisted edges. Later reads append only IDs beyond the last loaded edge. The earlier URL counting projection in `Store.library` is separate.

**Verification.** `test_incremental_dedup_restart_and_directed_traversal` passed. The graph survived reopening, preserved multiple predicates and gained edges after initialization. [Graph.tsx](frontend/src/Graph.tsx) exposes totals, directed links and source inspection. Browser fixtures reached seven concepts and seven relationships after research and backfill.

**Limits.** The graph supports inspection and traversal. Category membership now contributes to candidate ranking. Factual paths do not establish answer support. The map's branch layout carries no semantic distance. The current overview sends the complete topology to the browser.

## Entity and relationship extraction — implemented with evidence checks

Information extraction identifies structured claims in prose. AIG asks the configured Groq chat model for a batch of candidate triples with integer source IDs. The supplied subject, predicate and object must reproduce words in the cited excerpt. The graph stores explicit claims only.

**Algorithm.** [providers.py](backend/providers.py) requests metadata in `ChatCompletions.explain` and a separate array in `ChatCompletions.extract` for old entries. [research.py](backend/research.py) restricts new metadata to the final answer's validated citations. [graph.py](backend/graph.py) checks field types, ID membership, a controlled predicate vocabulary and sentence boundaries in `validate`. A limited definition pattern can stop before “where”. `evidence_for` follows citation lineage. `Store.save_relationships` checks the matched quote against the original SQLite excerpt and stores its entry and source number in the same transaction as the relationship.

**Verification.** `test_groq_batch_in_answer_no_extra_requests_or_uncited_evidence` passed with mocked HTTP, using one search and one completion. `test_original_evidence_must_contain_quote_even_if_reference_exists` rejected an unrelated original excerpt. `test_definitions_after_heading_and_restrictive_clause` accepted a definition under a Markdown heading. `test_bounded_backfill_and_lineage` verified original citations and idempotent review.

**Limits.** This conservative English grammar misses complex sentences and relationships expressed by paraphrase. Literal support cannot establish the truth of a source, resolve all context or guarantee correct argument boundaries. A valid answer can leave the graph unchanged. Each batch is capped at 12 proposed claims and backfill sees only bounded excerpts.

## Entity resolution and canonicalization — implemented

A canonical name gives different mentions of one idea a common label. Entity resolution decides which mentions should share a node. In [entities.py](backend/entities.py), `clean` removes wrapping formatting, collapses whitespace and strips one leading English article. `resolve` applies Unicode normalization, case folding, selective singularization of a head noun and a reviewed alias dictionary. For example, “A black hole” and “Black holes” resolve to **Black Hole**. “Supermassive Black Hole” keeps its modifier. `Store._node` records surface forms and reuses the unique canonical key.

**Classification and extraction.** Rules for properties, events, known entities and naming patterns give the map four display categories, with concept as the default. `predicate_label` maps simple property statements to “has property” and shortens named roles. The prompt, `concept` and `validate` in [graph.py](backend/graph.py) constrain proposals to source wording and reject incomplete endings, dangling phrases, ambiguous bare numbers and equivalent endpoints. `index_local` can recover explicit statements from stored excerpts without contacting a provider.

**Verification and limits.** The resolution, near-miss, type and weak-endpoint cases in [test_resolution.py](backend/tests/test_resolution.py) passed. These are English heuristics. They can miss aliases, misclassify names and conflate homonyms. An excerpt without final punctuation can lose a valid claim. Inspection of the original wording remains important.

## Semantic similarity for duplicate review — implemented

A local embedding represents a name as a vector. Nearby vectors can identify candidate aliases, including terms with different wording. Related objects may also have high similarity. `KnowledgeGraph.similar` caches name vectors from the existing local MiniLM encoder and computes the dot product of unit vectors, equivalent to cosine similarity. The API returns at most three same-category names scoring at least 0.78. The inspector offers navigation to each separate record. No score writes an edge or merges records.

**Verification and limits.** `test_identical_vectors_are_only_suggestions` passed with cosine 1.0, unchanged topology, cache reuse and a simulated encoder outage. A local rehearsal used the installed encoder. The threshold has no measured precision or recall. Category filtering and short, ambiguous names can hide real duplicates. The first comparison can take time while the model loads.

## Knowledge graph consolidation — implemented

Consolidation maps repeated nodes to a common identity and groups equivalent assertions while retaining each supporting observation. [Store._consolidate](backend/store.py) reuses the same node and edge rules as new research. Subject, predicate, object and polarity define a claim. Distinct original entry, citation and quote combinations survive deduplication. Opposing claims remain separate. A verified pre-upgrade backup and the legacy tables preserve historical triples, including those excluded from the working graph because they collapse to self-loops or have unusable endpoints.

**Verification and limits.** `test_upgrade_and_repeat_startup`, `test_failure_does_not_change_original` and `test_archive_truncated_decimal_but_keep_explicit_property` passed. Reopening preserved the same logical database. Updating the alias dictionary later would require a separate migration for indexed records. Existing claims are not all re-extracted. Consolidation cannot settle disputes or reconstruct missing original text.

**Spatial visualization.** [constellation.ts](frontend/src/constellation.ts) assigns positions within nested domains based on category membership. [Space.tsx](frontend/src/Space.tsx) shows one particle per learned ID, including concepts with several possible positions. Selecting a branch changes the view without writing claims. Distances reflect display layout, independent of MiniLM similarity. Five layout tests covered empty roots, overlapping membership and deterministic placement across aspect ratios. Projected points can still overlap. The inspector and 2D map preserve access.

**2D visualization.** [graphLayout.ts](frontend/src/graphLayout.ts) uses breadth-first layers per component. [Graph.tsx](frontend/src/Graph.tsx) marks immediate neighbors and opens supporting quotes on edge selection. Browser checks confirmed a merged edge displayed five supporting records. Dense components can still have crossings and require zoom.

## Graph traversal — bounded breadth-first search implemented

Breadth-first search explores a graph in increasing numbers of edges from a selected node. `KnowledgeGraph.neighborhood` in [graph.py](backend/graph.py) calls `nx.single_source_shortest_path_length` on the directed graph, its reverse, or an undirected view. [main.py](backend/main.py) bounds depth to one through three. Knowledge defaults to two hops in both directions. `Inspector` in [Graph.tsx](frontend/src/Graph.tsx) shows incident evidence and two-hop neighbors separately.

**Verification.** `test_incremental_dedup_restart_and_directed_traversal` passed incoming, outgoing, distance, missing-node and depth-limit checks. Traversal left the stored topology unchanged.

**Limits.** Reachability includes contested and negative statements. If the Sun emits light and light powers photosynthesis, a two-hop path exists. AIG does not add a direct statement about the Sun and photosynthesis. There is no logical inference engine.

## Contradiction tracking — explicit structural checks implemented

Contradiction tracking preserves disputed claims for review. In [graph.py](backend/graph.py), `KnowledgeGraph._sync` groups edges by subject and predicate. Opposite polarities for the same object flag both edges. Different positive values for “has atomic number” or “has capital” also create review flags. The inspector links to each side's original evidence.

**Verification.** `test_conflicts_preserve_both_sources_and_parallel_predicates` passed. Opposing claims remained available after reconstruction, while another predicate on the same concepts stayed unflagged.

**Limits.** These are possible conflicts. Time, jurisdiction, multiple capitals, units and source quality can affect interpretation. There is no automatic truth selection, resolution or general contradiction detection.

## Reproduce the checks

Follow the [setup and verification instructions](README.md#verify). The named tests are in [test_api.py](backend/tests/test_api.py), [test_config.py](backend/tests/test_config.py), [test_semantic.py](backend/tests/test_semantic.py) [test_graph.py](backend/tests/test_graph.py) and [test_resolution.py](backend/tests/test_resolution.py). External providers are mocked. See [AI usage](AI_USAGE.md) for the verification boundaries.

## Hierarchical representation and taxonomy construction

A taxonomy groups specific topics beneath broader ones. In [taxonomy.py](backend/taxonomy.py), `topics` matches English word patterns and retains the most specific matching paths. `classify` uses canonical names and immediate claim context. Positive type statements can add an open-ended subcategory from the object. Multiple domain paths may share a single concept. Unknown topics have a general fallback.

[Store._organize](backend/store.py) creates missing paths under eight organizational roots and reuses parent-scoped labels. The unique `belongs_to` pair connects a concept to a category. The separate semantic network still represents signed factual claims with original evidence. A fresh installation contains no learned nodes. Each accepted claim extends memory without retraining or calling another provider.

## Hierarchical traversal and category-aware information retrieval

`taxonomy.tree` uses postorder traversal to combine sets of descendant concept IDs. [Branches.tsx](frontend/src/Branches.tsx) expands the hierarchy and [Graph.tsx](frontend/src/Graph.tsx) filters the map to incident factual edges. In the reverse direction, `Store.entry_topics` recursively follows parent pointers and links categories to saved entries through relationship evidence.

[Memory.rank](backend/semantic.py) computes global cosine matches first. Matching query cues, category names or concept names identify relevant categories. Within equivalence groups, matching entries receive a 0.035 ranking bonus. The displayed cosine and minimum threshold stay unchanged. The top three retain the strongest global match. Exact recall remains first.

**Verification and limits.** All 15 cases in [test_taxonomy.py](backend/tests/test_taxonomy.py) passed, including empty roots, minor items, unrelated domains, deep definitions, duplicate prevention, cross-domain ranking, word boundaries and restart. The rule set has limited English coverage. Context can misplace ambiguous terms and labels shared between branches can give unrelated entries a bonus. The bonus is heuristic. Full traversal and global scoring target small libraries. These checks do not measure open-domain classification accuracy.


## Evidence-backed topic indexing

A mention identifies a concept in a source. A triple makes a specific assertion about it. Keeping these separate allows a semantic network to contain a node with no incident factual edges.

[topic_mentions and validate](backend/graph.py) propose a subject from question patterns, an answer opening or an excerpt heading. A candidate needs a matching name span in a cited excerpt and a consistent canonical identity. A separate sentence check validates each relationship, including definitions followed by supported relative clauses. Context words help classify the topic without generating extra facts.

[Store.save_relationships](backend/store.py) checks the original citation and appends unique references. [KnowledgeGraph](backend/graph.py) includes standalone topics when refreshing NetworkX. The [viewer](frontend/src/Graph.tsx) follows taxonomy children and shows source mentions separately from assertions. Traversal supplies navigation only.

All seven [synchronization tests](backend/tests/test_sync.py) passed. They cover historical misses, repeated research, restart, lineage, distinct names, unsupported topics and rejected claims. The English patterns can miss paraphrases and ambiguous subjects. A name match cannot establish source reliability or resolve every homonym.
