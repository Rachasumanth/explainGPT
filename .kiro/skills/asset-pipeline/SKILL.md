---
name: asset-pipeline
description: Rebuild or extend the 3D assets for explainGPT. Use when converting the classroom or character models, generating or validating the equipment objects, downloading and retargeting animation packs, or generating face expression clips.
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

## Equipment (one object per concept, generated from code)
1. `npm run equipment -w tools` writes a glb for every concept that has an object file, plus `catalog.json` (`-- --only=rocket,heart` builds some).
2. `npm run equipment:validate -w tools` checks the concept list, that every file loads and is under its tier cap, that parts, actions, clips and effects line up, and that entries match `tools/equipment/catalog-schema.mjs`.
3. `npm run equipment:sheet -w tools` renders contact sheets for a visual check.
4. To add an object, make sure the concept is in `tools/equipment/concepts.json` and write `tools/equipment/objects/<category>/<id>.mjs` (see `docs/equipment-catalog.md`).

## Animation
1. `npm run anim:download -w tools` fetches CC0 / CC-BY packs. Add every pack to `docs/asset-licenses.md` with URL and license.
2. `npm run anim:retarget -w tools` retargets to the teacher skeleton and writes `web/public/anim/body_*.glb` plus `body_manifest.json`. A bone with no mapping fails the build.
3. `npm run anim:sheet -w tools` renders a sheet of the clips.
4. Face clips: `node tools/face/generate.mjs` writes `face_*` files and `face_manifest.json`.

## Rules
- Prefer re-runnable scripts. No hand edits to files under `web/public/models` or `web/public/anim`.
- Keep the output deterministic, so a second run gives the same files.
- Run `npm test -w tools` before committing.
