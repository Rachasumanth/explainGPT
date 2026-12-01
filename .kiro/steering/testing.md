# Testing

- Pure logic (lesson state machine, schema parsing, provider cascade, retargeting maps) gets vitest unit tests.
- Provider calls are mocked in tests. Live calls only when `RUN_LIVE=1`.
- A change is done when `npm run typecheck && npm test` pass. For visual work also run the web build and a headless screenshot via `tools/screenshot.mjs`.
