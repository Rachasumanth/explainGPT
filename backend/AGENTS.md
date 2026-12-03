# backend/

Lambda handlers and provider cascade. Node 22 in Lambda (Node 20 or newer locally), TypeScript strict, zod, vitest.

- `src/handlers/` one file per route group. Handlers parse with the schemas in `src/lib/schema.ts`, enforce rate limits, then call the cascade.
- `src/providers/` adapters and the cascade. Adapters know one provider's HTTP shape and nothing about lessons.
- `src/director/` the lesson director: one file per agent (planner, object-finder, beat-director), `validate.ts` (the only place agent output is checked), `rules.ts` (fallbacks), `pipeline.ts` (the three routes as functions), `api.ts` (wire schemas, zod only because `web/` parses them). Agents know the cascade and the contract, not HTTP.
- `src/lib/` pure helpers (schema, json-repair, rate-limit, auth, prompts). No AWS calls except `rate-limit.ts` and `session-store.ts`.
- Boundaries: `lib/schema.ts` imports only zod because `web/` shares it. Handlers never read `process.env` directly, they go through `lib/env.ts`.
- Never log request text, prompts or keys.

Commands: `npm run typecheck -w backend`, `npm test -w backend` (live provider calls only with `RUN_LIVE=1`), `npm run dev -w backend` (localhost:8787).
Parsers and counters need a `*.property.test.ts` next to the example tests.
