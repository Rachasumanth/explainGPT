# Equipment catalog

The catalog has one entry per distinct thing (a rocket, a heart, a battery), not one per size or colour. It replaced an older catalog of 1500 variants of 67 families, which was removed once more than 67 objects were built.

## One object per concept

`tools/equipment/concepts.json` is the list of things the catalog should cover: 710 concepts, `{ id, name, aliases[], category, subjects[], tier }`, 156 of them tier 1 (hero objects). A concept becomes an object when `tools/equipment/objects/<category>/<id>.mjs` exists. Output goes to `web/public/models/equipment/` as `<id>.glb` plus `catalog.json`.

```
npm run equipment -w tools                     # build every object that has a file, or -- --only=rocket,heart
npm run equipment:validate -w tools            # EC2-16 checks, add -- --render for contact sheets
npm run equipment:sheet -w tools               # contact sheets into assets-src/sheets/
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
- Organic things (animals, organs, food, plants) use metalness 0, roughness 0.5 or more and a clearcoat of 0.3 or less, so they do not look like polished metal under the studio lights. Keep high gloss for glass, eyes and water.
- Material strings: `steel`, `chrome`, `brass`, `copper`, `aluminium`, `gold`, `glass`, `wood`, `rubber`, `ceramic`, `tissue`, `lava`, `ice`, or `kind:#hex` with kind `paint`, `plastic`, `metal`, `brushed`, `ceramic`, `rubber`, `fabric`, `organic`, `liquid`, `glow`, `translucent`, `glass`. A trailing `!` makes it double-sided.
- Kit helpers beyond the primitives: `G.rbox`, `G.rcyl` (bevelled), `G.profile` (lathe with spline smoothing, `[r, y, 1]` marks a corner), `G.extrudeB` (bevelled extrude with holes), `G.sweep` (tube along a curve with a radius function), `G.blob`, `G.terrain`, `G.displace`, `G.paint` (vertex colours), `G.text` and `G.bend` (text as geometry, wrapped round a cylinder), `b.decal` (small baked PNG), `tools/equipment/recipes.mjs` (plate, glass wall, liquid, scale marks), `planets.mjs` (a true-size planet with tilt, layers, cutaway and spin, plus spot patches, rings and an axis rod), `animalkit.mjs` (ellipsoids, limbs, wing fans, streamlined bodies and fins), `flaps.mjs` (a skin that peels open in strips, for a banana or a corn husk), `rams.mjs` (a hydraulic ram that stays joined to a link while it turns), `crawler.mjs` (a bulldozer or excavator track side with wheels on spin pivots) and `wheels.mjs` (a tyre and rim on a spin pivot).

### Runtime

`web/src/scene/equipment/actions.ts` runs the actions. `scene.equipment.parts(slot)`, `actions(slot)` and `act(slot, id, { part, params })` are on `EquipmentApi`. `act` resolves true when the action has finished (or has settled, for a looping one) and false for an unknown action or part. Pass `params: { off: true }` to stop a looping action or play a reversible one backwards. `search` and `show` use `backend/src/lib/catalog-search.ts`: a candidate has to share a whole stem with the query's head noun, so `rocket` never finds `rock`.

The viewer (`npm run viewer -w web`, port 5174) lists parts and gives a button per action. In dev builds `window.__viewer` holds `{ runtime, camera, controls }` for headless checks.

## Water cycle controls

`water_cycle` is the object behind the Sun / Rain / Cycle / Reset buttons in the classroom. `water_cycle.controls.json` is written by its object file and lists, for each button, which parts to show, which to dim, which effect to run on which part and a caption. The part names (`part_sun`, `part_evaporation`, `part_cloud_0`, `part_rain`, `part_river`, ...) are what the controls and the built-in lessons point at, so keep them if you change the model.

## Viewer

A standalone page for checking the objects without the classroom or the backend:

```
npm run viewer -w web      # http://localhost:5174
```

- Left: a filter box and filters for category, subject, grade band and effect. The box uses the prefix-friendly index in `web/src/scene/equipment/catalog.ts`, so half a word still narrows the grid. The classroom does not use that index, it uses the head noun search.
- Grid: windowed cards, one per object, thumbnails from one offscreen WebGL context, kept as `ImageBitmap`s in an LRU of 300.
- Detail (`?id=<id>`, Left/Right arrows step through the filtered list, Esc closes): orbit view, file size, triangle count, bounds, a list of parts (hover or click highlights the part and targets the next common action), one button per action (looping and reversible ones are switches) and one toggle per effect. Everything runs through `createEquipment` from `web/src/scene/equipment`, so it is the classroom code, not a copy.
- Check all: loads every object of the filtered list four at a time and reports load failures, parts missing from the file or from the catalog entry, and empty geometry. "Download report" saves the JSON.

## Known limits

- Text is built from a small stroke font (capitals, digits and a few symbols), so lower case shows as capitals.
- Decals are small baked PNGs of stripes, grids and checks. There are no photographic textures.
- Cutaways clip a shell with a plane, so the cut edge of a shell has no thickness.
- `quantize` is lossy at 14 bits for positions and normals are 8 bit.
- 322 of 710 concepts are built, which is all 156 tier 1 concepts and 166 tier 2 ones. The other 388 tier 2 concepts need an object file. `globe_desk` is covered by the tier 1 `world_globe` and will not get a second object.
