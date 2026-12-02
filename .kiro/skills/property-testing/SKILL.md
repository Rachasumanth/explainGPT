---
name: property-testing
description: Add property-based tests with fast-check for parsers, schemas and counters in explainGPT. Use when a function has a round trip, a boundary, or a conservation rule that should hold for all inputs.
license: MIT
metadata:
  version: "1.0.0"
---
# Property-based tests

Library: `fast-check` with vitest, already a dev dependency of `backend`. File name: `<module>.property.test.ts` next to the module.

## Pick the invariant
- Round trip: `parse(serialize(x))` equals `x`. Example: `parseModelJson(JSON.stringify(v))`.
- Boundary: accept exactly the documented range. Generate the length or number across the boundary and assert `success === (n <= max)`.
- Conservation: N calls inside a window admit exactly `min(N, limit)`.
- Idempotence: applying the function twice equals applying it once.
- Never-throws-other: any input either returns or throws the one documented error type.

## Write it
1. Write the invariant as an EARS line in the spec first, with an `INV-` id.
2. Use `fc.dictionary`, `fc.jsonValue`, `fc.constantFrom` for nasty strings (braces, fences, markup, backslashes).
3. Normalise what the language does for you before comparing, for example `-0` becomes `0` through JSON.
4. When a property finds a bug, copy the shrunk counterexample into a plain example test so it stays a regression.
5. Check the new test fails on the old code before you trust it.

Run: `npm test -w backend`.
