# Phase 3.5.1 · Manual Sandbox

The active checkout started with School. The development workspace contained drafts of the other nine maps. This release reuses those layouts and the school engine. Each world has a local Git checkpoint. No changes were pushed.

## Manual testing

Open Sandbox and choose a card. Click walkable ground or pick a destination under **Travel to…**. Select an object to inspect it, then choose an action. AIG walks within reach. Drag or use arrow keys to pan, scroll to zoom and press Home to follow AIG again. **Worlds** returns to the gallery and ends the run. **Experiment settings** controls the seed, event interval and enabled events.

| World | Grid | Try this | Local checkpoint |
| --- | --- | --- | --- |
| School | 64 × 64 | Visit a classroom, open a locker and watch the schedule change. | ac5504b |
| Laboratory | 64 × 64 | Visit the control room, operate an instrument and repair a failure. | 5df17a5 |
| House | 64 × 64 | Inspect the TV, visit the garage and use the stairs to reach bedrooms. | 4bf4eac |
| Forest | 96 × 96 | Follow the river, cross a bridge and watch wildlife. | 97e1f36 |
| Mountain | 96 × 96 | Choose **Enter cave**, explore both chambers and use **Exit cave**. | b896bbc |
| Archipelago | 128 × 128 | Sail to West dock and disembark. Survey the broken boat. Return to dock, board and sail to East dock. | 261d534 |
| Desert | 128 × 128 | Explore the sandstone buildings, market, well and dunes. | 3b12bff |
| City | 96 × 96 | Visit both buildings and the roadside pumps. Watch traffic change speed. | de84d7a |
| Warehouse | 64 × 64 | Inspect a crate and take the stairs to the mezzanine. | 2fe65d6 |
| Space | 96 × 96 | Travel to Airlock, board the shuttle and select Observation orbit. Return to dock and disembark. | 65442e4 |

## Verification

- Backend — 259 pytest tests passed with one dependency deprecation warning. These use fixtures and mocked external providers.
- Frontend — 53 Node tests passed, including 10 School tests and 11 gallery and world tests. The TypeScript and Vite production build passed with a chunk-size warning for the existing Phaser scene.
- Automated map checks cover spawn and collision rules, reachable destinations and object approaches, state changes, incidents, residents, stairs and cave return trips, both island landings and shuttle travel. Canvas doubles exercise drawing, camera commands, preview isolation and render cleanup. The gallery test checks all ten names, sizes and preview targets.
- Browser — opened every card in the local production app, moved AIG using the destination control, exercised zoom and camera reset, and returned to the gallery after each world. Checked the cave transition and the revised House and cave artwork. Checked the gallery and House at 390 px width. Research and Knowledge displayed saved data. No live research or model requests were used for verification.

## Limits

- Manual commands use a small local grammar. AIG has no independent decisions, learning or personality changes.
- Reset, reloading and returning to the gallery start fresh runs. Linked floors retain object state during a run. Only the active floor simulates movement.
- Traffic follows fixed lanes. Experiments and machinery use timed state transitions. Gravity slows the shuttle near the black hole and blocks the central region. These are simplified game mechanics.
- Browser checks sampled routes and controls. The automated suite covers additional actions and incidents. No hardware-specific frame-rate benchmark was performed.
