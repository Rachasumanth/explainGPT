# Equipment viewer design

- Entry: `web/viewer/index.html` and `web/src/viewer/main.ts`, config in `web/vite.viewer.config.ts` (already present, port 5174, shares `web/public`).
- Reuses `web/src/scene/equipment/` (loader, catalog search, effects, water cycle) and `web/src/ui/tokens.css` for the look. Changes to shared files are allowed only to fix bugs, with tests.
- Grid: fixed-height cards, windowed rendering, IntersectionObserver queue, one offscreen renderer writing to `ImageBitmap`s kept in an LRU of 300.
- Detail: one renderer, OrbitControls, `RoomEnvironment` lighting.
- Check all: sequential loader with a small concurrency, results table and JSON download.
