# Equipment catalog design

Generator code is under `tools/equipment/`, entry point `tools/generate-equipment.mjs`, validation in `tools/validate-equipment.mjs`.

## Pipeline

```
families/*.mjs  --expand.mjs-->  variants  --kit.mjs (three.js primitives)-->  scene
scene --gltf export--> web/public/models/equipment/<id>.glb
variants --> catalog.json   (checked by catalog-schema.mjs)
```

## Parts

- **Families** (67, nine categories): `{ id, name, category, subjects, grade, tags, effects, count, axes, build(b, p, variant) }`.
- **Expansion** picks `count` variants evenly across the product of the axes, so any subset of the catalog still covers the range of each axis.
- **Kit** wraps primitives and a small PBR palette so families do not touch glTF details.
- **Fingerprint** hashes geometry and material values. Two equal fingerprints fail generation (EC-2).
- **Effects registry** lists ids and rules that decide which entries get which effects (`effects.mjs`). The web app has the matching runtime implementations in `web/src/scene/equipment/`.
- **Contract** `catalog-schema.mjs` is a strict zod schema. The validator and the tests use it, and the web loader relies on it (EC-4).

## Decisions

- Deterministic output (EC-10): ids and variant order come from the family definition, never from `Math.random` or time.
- Parts are transform groups so effects move, scale or hide them without touching geometry.
- Label text is not a texture. It rides in `extras.label` (EC-11) so size stays low and text stays crisp.
- The search index is built in the browser from `catalog.json`, so the backend returns only a query string and no id list it could get wrong.

## Testing

`tools/test/equipment.test.mjs` covers expansion, fingerprints, schema and a sample build. `npm run equipment:validate -w tools` loads every glb. Contact sheets (`npm run equipment:sheet -w tools`) give a visual check.
