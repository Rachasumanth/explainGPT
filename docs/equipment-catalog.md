# Equipment catalog

1500 teaching tools generated from code by `tools/generate-equipment.mjs`. No downloaded meshes. Output goes to `web/public/models/equipment/`:

- `<id>.glb`, one per item, under 150 KB, meshes quantised (needs `KHR_mesh_quantization`, which three.js `GLTFLoader` handles).
- `catalog.json`, array of `{ id, name, family, tags[], subjects[], gradeBand, nodes[], effects[] }`.
- `water_cycle.controls.json`, what the Sun / Rain / All / Reset buttons do for the hand-tuned diorama (see below).

Regenerate and check:

```
npm run equipment -w tools
npm run equipment:validate -w tools          # add -- --render to load every glb in headless three.js
npm run equipment:sheet -w tools             # contact sheets into assets-src/sheets/
```

The generator is deterministic (seeded jitter only), so a rebuild with no code changes produces no git diff.

## How it is organised

- `tools/equipment/kit.mjs`: three.js primitives turned into glTF meshes plus a small PBR palette (`glass`, `steel`, `liquid:#hex`, `plastic:red`, ...).
- `tools/equipment/families/*.mjs`: 67 families in nine categories (labware, physics, electronics, optics, biology, earth_space, math, maps_charts, dioramas).
- `tools/equipment/expand.mjs`: turns a family's axes into variants. A family lists axes (size, liquid, fill, ...) and a `count`. Variants are picked evenly across the full product of the axes, so every axis value shows up.
- `tools/equipment/effects.mjs`: the effect ids and the rules that fill `effects[]`.
- `tools/equipment/fingerprint.mjs`: hash of geometry and material values. The generator and validator fail if two variants look identical.

To add a family: write a `{ id, name, category, subjects, grade, tags, effects, count, axes, build(b, p, variant) }` object, add it to `families/index.mjs`, and adjust `count` somewhere so the total stays 1500. The unit tests check the total and that each family has enough axis combinations.

## Conventions the web app can rely on

- Origin is the centre of the base, Y up, real-world size in metres. Scale per slot at runtime.
- Interactive parts are nodes named `part_*`. They are transform groups holding the meshes, so effects can move, scale or hide a part without touching geometry. `nodes[]` lists them.
- `part_label` nodes carry `extras.label` with the text to show (formula, stage name). The glb has no text texture.
- Names inside one glb are unique (`part_tube`, `part_tube_1`, ...). Repeated parts are numbered by the builder.
- `effects[]` only contains ids from the registry: `liquid_wave`, `vapor_plume`, `rain_streaks`, `flame_flicker`, `spark_arc`, `glow_pulse`, `rotate_orbit`, `explode_parts`, `bubble_rise`, `magnet_field_lines`, `light_ray`, `wave_ripple`, `electron_flow`, `grow_scale`, `highlight_outline`, `label_pop`. Every item gets `highlight_outline` and `label_pop`, items with three or more parts get `explode_parts`.
- `gradeBand` is one of `K-2`, `3-5`, `6-8`, `9-12`.

## Water cycle showcase

`water_cycle-showcase` is the hand-tuned one (the other five `water_cycle-*` entries reuse its builder with different colours and heights). Nodes: `part_sun`, `part_sun_rays`, `part_ocean`, `part_ocean_waves`, `part_land`, `part_mountain_rock`, `part_snow_cap`, `part_river`, `part_tree` (x6), `part_evaporation`, `part_cloud_0`, `part_cloud_1`, `part_cloud_rain`, `part_rain`, and four stage signs `part_label_*`.

`water_cycle.controls.json` lists, for each button, which nodes to show, which to dim, which effect to run on which node and a caption. Reset clears everything. The web side still has to implement the buttons and the effects registry.

## Viewer

A standalone page for checking the 1500 items without the classroom or the backend:

```
npm run viewer -w web      # http://localhost:5174
```

- Left: search (same index the classroom uses) and filters for category, family, subject, grade band and effect. The category is not in `catalog.json`, so the viewer maps the family to it with `web/src/viewer/family-categories.json`. A test compares that map with `tools/equipment/families`; regenerate the JSON if you add a family.
- Grid: windowed cards, thumbnails from one offscreen WebGL context, kept as `ImageBitmap`s in an LRU of 300.
- Detail (`?id=<id>`, Left/Right arrows step through the filtered list, Esc closes): orbit view, file size, triangle count, bounds in metres, node list (hover or click highlights the node) and one toggle per effect. Effects, explode, spin and the water cycle buttons run through `createEquipment` from `web/src/scene/equipment`, so they are the classroom code, not a copy.
- Check all: loads every item of the filtered list four at a time and reports load failures, nodes missing from the file or from the catalog entry, files over 150 KB and empty geometry. "Download report" saves the JSON.

## Known limits

- Some variants differ only slightly (a coil angle, a pupil size, which slice is shaded). They pass the identical-geometry check but are not obviously different at thumbnail size.
- Labels are boxes with text in `extras`, not rendered text.
- Shapes are stylised. Continents on the globe and map panel are coarse polygons.
- `quantize` is lossy at 14 bits for positions, fine at this scale, and normals are 8 bit.
