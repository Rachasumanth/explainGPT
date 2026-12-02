# Building the assets

Source art lives outside git. Converted, web-ready files are committed.

| Input | Where | Script | Output |
| --- | --- | --- | --- |
| `~/fab-3d models/*.unitypackage`, `fbx.zip` | read only | `tools/convert-character.mjs`, `tools/convert-classroom.mjs` | `web/public/models/teacher`, `web/public/models/classroom` |
| nothing (generated from code) | | `tools/generate-equipment.mjs` | `web/public/models/equipment` |
| CC0 animation packs from itch.io, Bandai Namco and CMU motion capture | `assets-src/anim` | `tools/download-anim-packs.mjs`, `tools/download-mocap.mjs`, `tools/retarget-anim.mjs` | `web/public/anim/pack_*.glb`, `body_manifest.json` |
| nothing (generated from code) | | `tools/face/generate.mjs` | `web/public/anim/face_*` |

`assets-src/` is gitignored. Set `FAB_MODELS_DIR` if the archives are not in `~/fab-3d models`.

```
npm install
npm run assets -w tools         # everything, in order
npm run equipment:validate -w tools -- --render
npm test
```

Details: [character-rig.md](character-rig.md), [equipment-catalog.md](equipment-catalog.md), [animation-pipeline.md](animation-pipeline.md), licenses in [asset-licenses.md](asset-licenses.md).

Headless rendering (`tools/screenshot.mjs`, contact sheets) needs Chrome's shared libraries. On Ubuntu: `sudo apt-get install libatk1.0-0 libatk-bridge2.0-0 libxdamage1 libasound2t64 libatspi2.0-0 libcups2t64 libcairo2 libpango-1.0-0 libgbm1 libnss3 libxkbcommon0 libxcomposite1 libxfixes3 libxrandr2`.

Size budget: teacher.glb 3.9 MB, classroom.glb 3.4 MB, body clips 5.3 MB (loaded on demand), equipment 400 KB max for a hero object and 200 KB for the rest. The scene download target is 25 MB.
