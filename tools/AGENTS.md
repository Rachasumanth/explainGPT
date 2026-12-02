# tools/

Plain `.mjs` node scripts that produce everything under `web/public/models` and `web/public/anim`. Re-runnable, no manual steps.

- `equipment/objects/` and `generate-objects.mjs` build catalog v2, one object per concept in `equipment/concepts.json` (see `docs/equipment-catalog.md`). `validate-objects.mjs` checks it.
- `equipment/` families and `generate-equipment.mjs` build the old 1500-item catalog, to be removed once v2 has more objects than the old catalog had families. `catalog-schema.mjs` is the contract, `validate-equipment.mjs` checks the output.
- `anim/` retargeting, mocap readers (`bvh.mjs`, `amc.mjs`), authored gestures, the library recipes (`library-map.mjs`), manifest schema. `face/` procedural expressions.
- `convert-*.mjs`, `extract-unitypackage.mjs` read source art from `~/fab-3d models` (read only) into `assets-src/` (gitignored).
- Every downloaded pack gets a row in `docs/asset-licenses.md`.
- `scan-secrets.mjs` runs in hooks and CI, keep it dependency free.

Body animation: `npm run anim:download -w tools` then `npm run anim:retarget -w tools`, see `docs/animation-pipeline.md`. Commands: `npm test -w tools`, `npm run equipment:validate -w tools`, `npm run screenshot -w tools`.
