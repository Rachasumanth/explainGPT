# Equipment viewer requirements

A separate local app on its own port for checking all 1500 generated tools, without the classroom or the backend.

- **EV-1** WHEN `npm run viewer -w web` runs THE SYSTEM SHALL serve the viewer on `http://localhost:5174`, separate from the main app on 5173, using the same files under `web/public/models/equipment`.
- **EV-2** WHEN the viewer opens THE SYSTEM SHALL show a sidebar with a search box, filters for category, family, subject, grade band and effect, and a count of matching items, and a main area with a virtualised grid of cards (id, name, family, small live thumbnail).
- **EV-3** WHEN cards scroll into view THE SYSTEM SHALL render their thumbnails from one shared offscreen WebGL renderer, cache them as images, and never keep more than one WebGL context for the grid.
- **EV-4** WHEN an item is opened THE SYSTEM SHALL show it large with orbit controls, a neutral studio light and grid floor, and a side panel with: catalog fields, file size, triangle count, bounding box in metres, the `part_*` node list, and one toggle per listed effect.
- **EV-5** WHEN an effect toggle is switched THE SYSTEM SHALL run the same effect implementation the classroom uses on that item.
- **EV-6** WHEN a node in the list is hovered or clicked THE SYSTEM SHALL highlight that node in the view.
- **EV-7** WHEN Explode, Rotate, Wireframe, Bounds or Reset is pressed THE SYSTEM SHALL apply it to the open item.
- **EV-8** WHEN the left or right arrow key is pressed THE SYSTEM SHALL open the previous or next item of the current filtered list, and WHEN the URL has `?id=<id>` THE SYSTEM SHALL open that item directly.
- **EV-9** WHEN "Check all" is started THE SYSTEM SHALL load every item of the filtered list in turn, and report items that fail to load, have nodes missing from the catalog entry, exceed 150 KB, or have empty geometry, in a downloadable JSON report.
- **EV-10** WHEN an item fails to load THE SYSTEM SHALL show the error on its card and keep the rest working.
- **EV-11** WHEN the water cycle diorama is open THE SYSTEM SHALL show its Sun, Rain, Cycle and Reset controls.
- **SEC-301 (CWE-79)** WHEN catalog text is displayed THE SYSTEM SHALL use `textContent`.
