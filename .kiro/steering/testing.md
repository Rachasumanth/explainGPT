---
inclusion: fileMatch
fileMatchPattern: ["**/*.test.ts", "**/*.test.mjs", "**/*.property.test.ts", "**/vitest.config.*", "tools/test/**"]
---
# Testing

- Pure logic (lesson state machine, schema parsing, provider cascade, retargeting maps) gets vitest unit tests.
- Provider calls are mocked in tests. Live calls only when `RUN_LIVE=1`.
- A change is done when `npm run typecheck && npm test` pass. For visual work also run the web build and a headless screenshot via `tools/screenshot.mjs`.

## Property-based tests
Use `fast-check` (already a backend dev dependency) for invariants that should hold for all inputs: round trips, schema boundaries, counters. Name these files `*.property.test.ts`. Keep a failing seed in the test as a plain example once a property finds a bug, so the regression survives a change to the generators.

The rate limiter is the reference for how a conservation property reads:

#[[file:backend/src/lib/rate-limit.property.test.ts]]
