# Phase 4.0 · Predefined archipelago

The overview uses the supplied blueprint with a patch of open water beneath the movable sailboat. Eight separately illustrated regions have static background, building and foreground layers. Original regional and villa artwork was made with image generation during development and saved locally. Regional paths, docks and camera framing are hand aligned. Landing views are interpretations of the approved island landmarks. The regional piers face the viewer and local path geometry can differ from the overview.

Navigation uses breadth-first search on a fixed eight-unit water grid. Diagonal steps require both adjacent orthogonal cells to be water. On shore, click near a painted trail to move along its connected segments. Paths toggles a route guide. Drag while zoomed to pan, select Follow to track AIG, or Overview to see the archipelago. Return to island restores the region view. Home has ground and upper floor plates, including routes through the hall, garage, kitchen, living area and bedrooms. Other buildings currently support exterior exploration.

The frontend owns movement and navigation. The scene uses ordinary local images and SVG transforms. Research and saved knowledge use the existing backend. The previous simulation is archived at tag sandbox-before-complete-reset.
