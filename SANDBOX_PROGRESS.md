# Image-based Sandbox scenery

The previous version passed the catalog theme through to the painter, but art.ts used a shared tile function and dispatched most unmatched props to furniture() and the legacy sprite library. The old atlas was a map of programmatically painted canvases. Some finish records had no consumer, including Space where the hull branch returned first. The active server's initial index matched its previous production build.

The original 151-frame scenery.png contains transparent 144 × 192 cells, 16 per row. The anchor is (72,160). Worlds.tsx waits for the Vite-versioned PNG to decode and checks dimensions before drawing cards or sessions. sheet.ts uses frames.ts for name, state and type lookups, caches crops and clears them when installing an image. art.ts draws floor regions and resolves the new frames before procedural fallbacks. view.ts keeps the existing depth queue and simulation cells, checks sprite alpha when picking props and draws vehicles at their moving anchors. Existing secondary props, actors, lighting and effects still use shared drawing code.

The Warehouse proof included live selection of a tall rack. The ten-world release passed 56 frontend tests and the production build, including the existing large Phaser chunk warning. The served PNG matched the source hash. Every world opened and returned in the browser without console errors. Side-by-side captures used the same map renderer and fixed viewpoints with a Node Canvas harness. These are selected views, not exhaustive screenshots of every room or state. No simulation map, research provider or memory changes were made. Codex authored the original art offline without third-party visual assets.

# Sandbox world art and environment pass

The gallery and manual sessions use the same world factories and renderer. The new two-eyed sphere moves with the player, blinks and looks left or right. Hover over a tile or object for context. To see the disk from the station, choose Space → Travel to… → Observatory. To fly, return to the dock, board and choose Observation orbit.

| World | Local checkpoint | Visual changes |
| --- | --- | --- |
| School | 347c16a | Brick walls, locker faces, classroom storage |
| Laboratory | 206a3b0 | Glazed workcells, manipulators, culture tanks |
| House | 26ea50a | Upholstery, lamps, media storage and residential finishes |
| Forest | 29ffaad | Varied canopies, undergrowth, bridge rails and shaded trails |
| Mountain | ed395d0 | Twin crags, snow, waterfall shelf and mineral formations |
| Archipelago | de05fc7 | Different coasts, pools, eastern cliffs, moving surf and wreck |
| Desert | 8151341 | Varied footprints, arched doors, striped stalls and winding lane |
| City | 2db85bd | Civic, retail and fuel station finishes, canopies and larger cars |
| Warehouse | a249ef6 | Racks, forklifts, loading bay markings and powered conveyors |
| Space | 7200072 | Floating hull, skyway, telescope and animated accretion disk |

## Artwork and checks

Codex authored the new Canvas artwork in frontend/src/worlds/materials.ts, art.ts and view.ts using the project's pixel primitives. No third-party art was added. World-specific details combine with shared terrain, windows, doors, furniture and state variants. Variation counts differ by setting. The 20-variation target was not verified as 20 distinct designs in every collection.

The updated suite passed 259 backend fixture tests and 55 frontend tests. The production build passed. The existing Starlette deprecation and large Phaser bundle warnings remain. Route tests include both docks, shuttle return, floor changes and cave access. New tests run the manipulator, telescope and conveyor and check climate and floor metadata. All ten renderer captures were inspected using a temporary Node Canvas harness at fixed viewpoints. In the browser all ten cards opened and returned without console errors. The live walk to the observatory exposed clipping on narrow screens. A second walk verified the responsive framing fix.

Weather uses screen effects with grid-based precipitation exclusions. Building outlines and effects are approximate. The black hole uses stylized animation. The telescope runs a timed equipment cycle. Forklifts, pallets and road signals are scenery. The original scenario archive is unchanged. No external provider, learning system or runtime art service is involved.

## Earlier baseline · Phase 3.5.1 · Manual Sandbox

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

## Earlier verification

- Backend — 259 pytest tests passed with one dependency deprecation warning. These use fixtures and mocked external providers.
- Frontend — 53 Node tests passed, including 10 School tests and 11 gallery and world tests. The TypeScript and Vite production build passed with a chunk-size warning for the existing Phaser scene.
- Automated map checks cover spawn and collision rules, reachable destinations and object approaches, state changes, incidents, residents, stairs and cave return trips, both island landings and shuttle travel. Canvas doubles exercise drawing, camera commands, preview isolation and render cleanup. The gallery test checks all ten names, sizes and preview targets.
- Browser — opened every card in the local production app, moved AIG using the destination control, exercised zoom and camera reset, and returned to the gallery after each world. Checked the cave transition and the revised House and cave artwork. Checked the gallery and House at 390 px width. Research and Knowledge displayed saved data. No live research or model requests were used for verification.

## Limits

- Manual commands use a small local grammar. AIG has no independent decisions, learning or personality changes.
- Reset, reloading and returning to the gallery start fresh runs. Linked floors retain object state during a run. Only the active floor simulates movement.
- Traffic follows fixed lanes. Experiments and machinery use timed state transitions. Gravity slows the shuttle near the black hole and blocks the central region. These are simplified game mechanics.
- Browser checks sampled routes and controls. The automated suite covers additional actions and incidents. No hardware-specific frame-rate benchmark was performed.
