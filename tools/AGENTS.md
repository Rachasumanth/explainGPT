# tools/

Plain `.mjs` node scripts that produce everything under `web/public/models` and `web/public/anim`. Re-runnable, no manual steps.

- `equipment/` and `generate-equipment.mjs` build the 1500-item catalog. `catalog-schema.mjs` is the contract, `validate-equipment.mjs` checks the output.
- `anim/` retargeting, authored gestures, manifest schema. `face/` procedural expressions.
- `convert-*.mjs`, `extract-unitypackage.mjs` read source art from `~/fab-3d models` (read only) into `assets-src/` (gitignored).
- Every downloaded pack gets a row in `docs/asset-licenses.md`.
- `scan-secrets.mjs` runs in hooks and CI, keep it dependency free.

Commands: `npm test -w tools`, `npm run equipment:validate -w tools`, `npm run screenshot -w tools`.
