# Bugfix tasks
- [x] reproduce with a failing example test and a failing property (round trip with markup in strings)
- [x] change `parseModelJson` to strict-parse first
- [x] limit `stripNoise` to reasoning blocks before the first brace
- [x] accept a fence only when it opens the object
- [x] add regression tests: `json-repair.test.ts` (literal markup describe block), `json-repair.property.test.ts`
- [x] confirm the new tests fail on the old code and pass on the fix
- [x] run `npm run typecheck -w backend && npm test -w backend`
- [ ] watch the `invalid output` rate in logs after the first deploy
