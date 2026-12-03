# tools/

Plain `.mjs` node scripts that produce everything under `web/public/models` and `web/public/anim`. Re-runnable, no manual steps.

- `equipment/objects/` and `generate-equipment.mjs` build the equipment catalog, one object per concept in `equipment/concepts.json` (see `docs/equipment-catalog.md`). `catalog-schema.mjs` is the contract, `validate-equipment.mjs` checks the output.
- `anim/` retargeting, mocap readers (`bvh.mjs`, `amc.mjs`), authored gestures, the library recipes (`library-map.mjs`), manifest schema. `face/` procedural expressions.
- `convert-*.mjs`, `extract-unitypackage.mjs` read source art from `~/fab-3d models` (read only) into `assets-src/` (gitignored).
- `deploy/` the production deploy: `deploy.mjs`, `build-voice.mjs` (the voice Lambda package), `write-env.mjs`, `upload.mjs`, `secrets.mjs`, `smoke.mjs`. They call the `aws` CLI with argument lists, never a shell, and never print secret values. Nothing in `tools/test/` calls AWS. See `docs/deploy.md`.
- Every downloaded pack gets a row in `docs/asset-licenses.md`.
- `scan-secrets.mjs` runs in hooks and CI, keep it dependency free.

Deploy: `npm run deploy`, `npm run deploy:secrets`, `npm run smoke -- <url>`, `npm run voice:build`.

Body animation: `npm run anim:download -w tools` then `npm run anim:retarget -w tools`, see `docs/animation-pipeline.md`. Commands: `npm test -w tools`, `npm run equipment:validate -w tools`, `npm run screenshot -w tools`.
