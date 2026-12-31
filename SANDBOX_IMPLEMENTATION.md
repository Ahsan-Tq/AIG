# Observation Chamber

Open Sandbox, introduce an object and select **Initiate Experiment**. The room may also start empty. A configured language model is required for decisions. **Suspend Experiment** freezes the local clock. Resume continues that session. Terminate ends it; New experiment starts another. Clear Chamber removes the objects. Committed experiences remain in SQLite.

## Architecture

The frontend renders a front-facing SVG room from server coordinates. Floor depth controls screen position, sprite scale, floor shadows and drawing order. The sphere and eyes are separate from the room. The catalogue uses local Lucide artwork and original SVG miniatures. No runtime asset service or additional renderer is required.

- `backend/catalog.py` defines appearance, display dimensions, categories and compatible interactions.
- `backend/world.py` owns instance identity, placement, material behaviour, movement, sensing and action outcomes. The display receives world state; the model receives a separate observation envelope.
- `backend/chamber.py` owns the experiment lifecycle, validated commands, decision scheduling, queued communications, bounded research and monitor events. `backend/providers.py` sends structured chat requests through the existing adapter and quota lock.
- `backend/store.py` stores chamber observations, links them to graph relationships and retrieves prior observations. `frontend/src/Graph.tsx` exposes chamber evidence on the corresponding relationship.
- `frontend/src/Chamber.tsx`, `Miniature.tsx` and `chamber.css` implement the observer dashboard, catalogue, projection, communication history and monitor.

## Catalogue

| Group | Available objects |
| --- | --- |
| Everyday | Chair, table, mirror, desk lamp, clock, cushion, lockbox, cup, ball, key |
| Nature | Potted plant, twig, flower, seed, rock, water, sand, butterfly, cat, bird |
| Science and physics | Magnet, pendulum, glass prism, microscope, battery, ice cube, flame, light bulb, weighing scale, compass |
| Space and astronomy | Black hole anomaly, Earth model, Moon model, Sun model, Saturn model, asteroid, comet model, miniature satellite, miniature rocket, telescope |
| Knowledge and technology | Book, newspaper, folded world map, computer, mobile phone, camera, radio, miniature robot, speaker, calculator |

## Simulation and decisions

A 40 ms step integrates bounded forces, drag, contact separation and a short vertical drop after introduction. Balls retain momentum. The magnetic demonstration changes a needle and attracts or repels selected materials. A displaced bob oscillates. Ice melts near an active heat source. Animals drift independently. An anomaly applies bounded attraction after both its grace period and a model decision with the anomaly in view. Its core can absorb loose objects. The mirror draws a smaller sphere whose offset tracks AIG. The prism has a fixed light fan. Celestial representations use display scale. Heat, light, reflection, rotations and animal motion are qualitative demonstrations.

The observer page polls local snapshots and requests a decision when due. The server admits one in-flight decision per session. Visible objects expose an instance ID, appearance, position, state, perceptible effect and available actions. A distance cutoff and approximate occlusion exclude some objects. An inspection reveals the catalogue identity. The model receives recent observations, outcomes, dialogue and bounded retrieval results. Its JSON chooses one allowlisted action with a public purpose and optional speech. The engine rechecks reach, target visibility and destination bounds before acting. Suspend, terminate and clearing the chamber invalidate stale decisions. The configured 5–120 second interval applies between ordinary decisions; changes and messages can wake the agent earlier.

A model usage error suspends decisions. The monitor displays the provider adapter's safe explanation. Resume is explicit; the existing adapter continues enforcing cooldown. Malformed or unsuccessful decisions get at most one automatic reassessment before suspension. Optional external research requires the observer checkbox, a model-proposed question and one unused research allowance. It uses the existing sourced Research pipeline. The chamber does not change billing, credentials or model selection.

## Memory and interpretation

Research evidence is retrieved using the project's MiniLM ranker and matching graph aliases. Experimental memories and observer testimony are retrieved by matching terms in their topic and finding. Links prefixed R open a research entry, C a graph concept and E a chamber memory record. Only completed inspections, instrument operations, reading or push actions are eligible for experimental persistence. Each record contains its experiment and instance, observed data, action, finding, timestamp and source class. Repeated identical findings reuse the original record. Facts supplied with **Save as observer testimony** carry the USER_TAUGHT source. Scoped graph edges connect the Observation Chamber to the relevant concept, and the relationship inspector displays its evidence.

The experiment demonstrates an observation–decision–action loop and adaptation through retrieved evidence. First-person speech is generated role behaviour. Perception is structured data, learning is external memory, and the simulation does not establish real-world scientific facts.

## Verification and limits

200 backend tests and nine frontend tests passed. The production frontend built successfully. Chamber tests use temporary SQLite databases and fixture models. Coverage includes all 50 inspections, catalogue identity, restart persistence, graph evidence, duplicates, attraction, repulsion, melting, impulse/friction, reflection observations, reaction grace, suspension during an in-flight decision, HTTP 429 and explicit resume. Edge exercised all 50 introductions and removals and an inspection-to-memory cycle against a temporary server. The real workspace was opened separately to verify Research, Knowledge and the chamber without spending provider quota.

Experiment sessions run in one local backend process and advance while the observer page is connected. Reloading or leaving the tab ends the transient experiment. Long browser stalls do not replay missed simulation time. The room supports 32 simultaneous instances. The event history retains 180 events. A decision already sent to the provider can consume quota even if its result is discarded. Reach, occlusion, collisions, lighting and acquired identity are simplified. A push starts an impulse; its saved outcome records the impulse, not a prediction of its final location. Retrieval relevance and live Groq behaviour depend on actual project knowledge and model output. Exact provider phrasing, visual realism and hardware frame rates were not benchmarked.

## Phase 4.1 verification

A real Groq greeting returned valid speech and a null research query. The previous schema rejected that optional field before delivery. Replies now normalize null optional fields and accept standalone speech. Invalid physical selections cannot suppress valid speech. Unparseable decisions receive one bounded correction. The server rechecks sight, reach and capabilities on arrival before persisting an interaction. Movement uses local footprint steering with a timeout for blocked routes. Chamber objects use local shaded SVG profiles; library controls retain their compact glyphs.

A browser exercise delivered initial speech and a reply to “hi” through the configured provider. Separate temporary-database runs exercised all 50 objects, restart persistence and graph evidence. Physical demonstrations and reflection remain approximations. Autonomous decisions depend on what the provider chooses.
