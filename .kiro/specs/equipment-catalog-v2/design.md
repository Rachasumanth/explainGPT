# Catalog v2 design
- `tools/equipment/concepts.json` is the list. `tools/equipment/objects/<category>/<id>.mjs` builds one object with the kit. No more variant axes; colours and sizes are params.
- The kit (`tools/equipment/kit.mjs`) gains: bevelled box, lathe from a profile, extrude from a 2D path, tube along a curve, rounded cylinder, text as geometry (small built-in stroke font), decals as small canvas textures baked into the glb.
- Authored motion: each object can export named glTF animations (`act_<actionId>`). Parametric effects come from the effect registry in `web/src/scene/equipment/effects`, referenced by the action entry (`effects: [{ id, part, params }]`).
- Runtime: `web/src/scene/equipment/actions.ts` resolves an action to clips plus effects plus part transforms (explode offsets are computed per part from the object centre). Exposed through `scene/api.ts` as in EC2-11.
- Catalog search moves to a shared module `backend/src/lib/catalog-search.ts` (pure, no AWS), reading `web/public/models/equipment/catalog.json` at build time. The web app keeps a copy for the viewer only.
- The old 1500 files are removed in the same change that adds the new ones, so the repo never has both.
