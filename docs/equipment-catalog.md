# Equipment catalog

There are two catalogs in the repo while the move to catalog v2 is under way. v2 is described first. The old 1500-item variant catalog follows and is removed in one commit once v2 has more built objects than the old catalog had families (67).

## Catalog v2: one object per concept

`tools/equipment/concepts.json` is the list of things the catalog should cover: 710 concepts, `{ id, name, aliases[], category, subjects[], tier }`, 166 of them tier 1 (hero objects). A concept becomes an object when `tools/equipment/objects/<category>/<id>.mjs` exists. Output goes to `web/public/models/equipment/` as `<id>.glb` plus `catalog.v2.json` (it is renamed `catalog.json` when the old catalog goes).

```
npm run objects -w tools                       # build every object that has a file, or --only=rocket,heart
npm run objects:validate -w tools              # EC2-16 checks, add -- --render for contact sheets
npm run objects:sheet -w tools                 # contact sheets into assets-src/sheets/
node tools/screenshot.mjs --model web/public/models/equipment/rocket.glb --out /tmp/a.png --clip=act_liftoff --time=3
node tools/screenshot.mjs --model ... --cut=part_a,part_b --axis=z     # what the cutaway action shows
```

The output is deterministic, so a rebuild with no code change gives no git diff. Glbs are meshopt compressed (the web loaders call `setMeshoptDecoder`).

### Adding an object

1. Make sure the concept is in `concepts.json`. Set `tier` honestly: tier 1 needs at least 6 parts, 3 actions of its own and stays under 400 KB, tier 2 needs 3 parts, 1 action and 200 KB.
2. Write `tools/equipment/objects/<category>/<id>.mjs` exporting `meta`, `build(b)` and `actions`. `rocket.mjs`, `heart.mjs` and `battery.mjs` are the reference objects.

```js
export const meta = { grade: '6-8', unit: 0.001, description: 'One sentence: what it is and what is interesting inside.' };
export async function build(b) {
  const { G } = b;                                   // geometry helpers
  const body = b.part('body', b.root, { label: 'Body', info: 'What this part does.' });
  b.add(body, G.rcyl(0.02, 0.1, 0.004), 'steel', { p: [0, 0.05, 0] });
  const lid = b.moving('lid', b.root, { at: [0, 0.1, 0] });          // pivot at the hinge
  b.add(lid.part, G.rbox(0.04, 0.004, 0.04, 0.001), 'paint:#d6453d', { p: [0, 0.102, 0] });
  b.clip('open', [{ node: lid.pivot, rotate: [[0, [0, 0, 0]], [1, [0, 0, -1.2]]] }]);   // animation act_open
}
export const actions = [{ id: 'open', label: 'Open', description: '...', parts: ['part_lid'], durationSec: 1, loop: false, reversible: true }];
```

- Write in metres, Y up, standing on y=0 with the origin at the centre of the base. `meta.unit` scales the numbers you write (0.001 for millimetres, 1e-6 for micrometres, 100 for 100 m), so the glb is true size. `displayScale` in the catalog is the factor that fits it on the demo table.
- Every addressable part is `b.part(name, parent, { label, info })`, which makes a node `part_<name>`. `fixed: true` keeps it still when the object is exploded (a base, a stand).
- Anything that moves gets a pivot from `b.moving`, and clips drive the pivot, never the part or a mesh node (explode moves the part, so animating it too would fight). Move and rotate values are relative to the rest pose, scale values are absolute. A part that should be absent at rest (a flame, a beam, rain) sits in a pivot with scale 0.001 and a clip that scales it to 1. The runtime measures such parts at full size so effects still find their box.
- An action needs at least one of: a clip named `act_<id>`, `effects` from the registry (`{ id, part, params }`), or `params.shell` for a cutaway. Common actions (`highlight`, `isolate`, `explode`, `assemble`, `rotate`, `reset`, `label`) are never listed.
- Effect params the runtime understands: `scale` (particle size and speed), `down` (flame_flicker points down), `path` and `speed` (electron_flow follows the points, in metres). Looping actions set `loop: true`, and `params.clipLoop: false` when the clip is a one-off start-up.
- A cutaway lists the shell parts. They are clipped by a plane through the object centre (`axis` x, y or z), shown double-sided. List the layers you want cut, solid parts inside stay whole.
- Material strings: `steel`, `chrome`, `brass`, `copper`, `aluminium`, `gold`, `glass`, `wood`, `rubber`, `ceramic`, `tissue`, `lava`, `ice`, or `kind:#hex` with kind `paint`, `plastic`, `metal`, `brushed`, `ceramic`, `rubber`, `fabric`, `organic`, `liquid`, `glow`, `translucent`, `glass`. A trailing `!` makes it double-sided.
- Kit helpers beyond the primitives: `G.rbox`, `G.rcyl` (bevelled), `G.profile` (lathe with spline smoothing, `[r, y, 1]` marks a corner), `G.extrudeB` (bevelled extrude with holes), `G.sweep` (tube along a curve with a radius function), `G.blob`, `G.terrain`, `G.displace`, `G.paint` (vertex colours), `G.text` and `G.bend` (text as geometry, wrapped round a cylinder), `b.decal` (small baked PNG), `tools/equipment/recipes.mjs` (plate, glass wall, liquid, scale marks).

### Runtime

`web/src/scene/equipment/actions.ts` runs the actions. `scene.equipment.parts(slot)`, `actions(slot)` and `act(slot, id, { part, params })` are on `EquipmentApi`. `act` resolves true when the action has finished (or has settled, for a looping one) and false for an unknown action or part. Pass `params: { off: true }` to stop a looping action or play a reversible one backwards. `search` and `show` use `backend/src/lib/catalog-search.ts`: a candidate has to share a whole stem with the query's head noun, so `rocket` never finds `rock`.

The viewer (`npm run viewer -w web`, port 5174) lists parts and gives a button per action. In dev builds `window.__viewer` holds `{ runtime, camera, controls }` for headless checks.

---

# Old variant catalog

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
