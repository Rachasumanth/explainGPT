# tools/

Plain `.mjs` node scripts that produce everything under `web/public/models` and `web/public/anim`. Re-runnable, no manual steps.

- `equipment/objects/` and `generate-equipment.mjs` build the equipment catalog, one object per concept in `equipment/concepts.json` (see `docs/equipment-catalog.md`). `catalog-schema.mjs` is the contract, `validate-equipment.mjs` checks the output.
- `anim/` retargeting, mocap readers (`bvh.mjs`, `amc.mjs`), authored gestures, the library recipes (`library-map.mjs`), manifest schema. `face/` procedural expressions.
- `convert-*.mjs`, `extract-unitypackage.mjs` read source art from `~/fab-3d models` (read only) into `assets-src/` (gitignored).
- `deploy/` the production deploy: `deploy.mjs`, `build-voice.mjs` (the voice Lambda package), `write-env.mjs`, `upload.mjs` (S3 and CloudFront), `amplify.mjs`, `zip.mjs` and `options.mjs` (the `--hosting amplify` path), `secrets.mjs`, `smoke.mjs`. They call the `aws` CLI with argument lists, never a shell, and never print secret values. Nothing in `tools/test/` calls AWS. See `docs/deploy.md`.
- Every downloaded pack gets a row in `docs/asset-licenses.md`.
- `scan-secrets.mjs` runs in hooks and CI, keep it dependency free.

Deploy: `npm run deploy` (add `-- --hosting amplify --amplify-app <id>` for Amplify Hosting), `npm run deploy:secrets`, `npm run smoke -- <url>`, `npm run voice:build`.

Body animation: `npm run anim:download -w tools` then `npm run anim:retarget -w tools`, see `docs/animation-pipeline.md`. Soak test: `npm run soak -w tools` builds the web app into a temp dir, serves it on port 5199 (never the dev ports), and runs three lessons back to back in headless Chrome against a canned backend and voice (`lib/soak-mock.mjs`). It reports console errors, unhandled rejections, renderer.info growth, and timers, frame callbacks and listeners left over. It exits 1 on any problem. A run takes about 5 minutes on a busy machine. `--dist <dir>` reuses a build, `--json <file>` writes the full report.

Commands: `npm test -w tools`, `npm run equipment:validate -w tools`, `npm run screenshot -w tools`.
