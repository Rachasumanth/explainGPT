# Lighting design
- `web/src/scene/lighting.ts` becomes a preset rig: presets are data (`lighting-presets.ts`), the rig follows the camera's shot for key/fill/rim placement.
- Post-processing with `three/addons` `EffectComposer` + `GTAOPass` + `UnrealBloomPass` + `SMAAPass` + `OutputPass`. Quality tiers in `quality.ts`.
- HDRI in `web/public/env/`, license in `docs/asset-licenses.md`.
- Before/after screenshots of the same shots (front, face closeup, lab bench with an object) at fixed seeds.
