---
name: asset-pipeline
description: Rebuild or extend the 3D assets for explainGPT. Use when converting the classroom or character models, generating or validating the 1500 equipment glbs, downloading and retargeting animation packs, or generating face expression clips.
license: MIT
metadata:
  version: "1.0.0"
---
# Asset pipeline

All commands run from the repo root. Scripts live in `tools/` and write into `web/public/`. Source art stays in `~/fab-3d models/` (read only) and `assets-src/` (gitignored). Set `FAB_MODELS_DIR` if the archives are somewhere else.

## Models
1. `npm run extract -w tools` unpacks the unitypackages into `assets-src/`.
2. `npm run convert:character -w tools` writes `web/public/models/teacher` and the rig report. Names of bones and blendshapes go to `docs/character-rig.md`.
3. `npm run convert:classroom -w tools` writes `web/public/models/classroom`.

## Equipment (1500 items, generated from code)
1. `npm run equipment -w tools` writes the glbs and `catalog.json`.
2. `npm run equipment:validate -w tools` checks that every file loads, is under 150 KB, has a unique id and matches `tools/equipment/catalog-schema.mjs`.
3. `npm run equipment:sheet -w tools` renders contact sheets for a visual check.
4. To add a family, write it in `tools/equipment/families/`, register it in `families/index.mjs`, and keep the total at 1500.

## Animation
1. `npm run anim:download -w tools` fetches CC0 / CC-BY packs. Add every pack to `docs/asset-licenses.md` with URL and license.
2. `npm run anim:retarget -w tools` retargets to the teacher skeleton and writes `web/public/anim/body_*.glb` plus `body_manifest.json`. A bone with no mapping fails the build.
3. `npm run anim:sheet -w tools` renders a sheet of the clips.
4. Face clips: `node tools/face/generate.mjs` writes `face_*` files and `face_manifest.json`.

## Rules
- Prefer re-runnable scripts. No hand edits to files under `web/public/models` or `web/public/anim`.
- Keep the output deterministic, so a second run gives the same files.
- Run `npm test -w tools` before committing.
