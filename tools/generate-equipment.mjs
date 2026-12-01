// Procedural teaching-equipment catalog: web/public/models/equipment/<id>.glb + catalog.json
// Usage: node tools/generate-equipment.mjs [--family=beaker,flask] [--total=1500] [--no-clean]
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dedup, prune, quantize } from '@gltf-transform/functions';
import { createIO } from './lib/gltf-io.mjs';
import { modelsOut } from './lib/paths.mjs';
import { createItem } from './equipment/kit.mjs';
import { assertTotal, expandFamily } from './equipment/expand.mjs';
import { deriveEffects, CATEGORIES, GRADE_BANDS } from './equipment/effects.mjs';
import { families } from './equipment/families/index.mjs';
import { WATER_CYCLE_CONTROLS } from './equipment/families/dioramas.mjs';
import { fingerprint } from './equipment/fingerprint.mjs';

const MAX_BYTES = 150 * 1024;
const outDir = join(modelsOut, 'equipment');
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const only = arg('family')?.split(',');
const TOTAL = Number(arg('total') ?? 1500);

function collectParts(node, out = []) {
  if (node.getName().startsWith('part_')) out.push(node.getName());
  node.listChildren().forEach((c) => collectParts(c, out));
  return out;
}

async function main() {
  for (const f of families) {
    if (!CATEGORIES.includes(f.category)) throw new Error(`${f.id}: bad category ${f.category}`);
  }
  if (!only) assertTotal(families, TOTAL);
  mkdirSync(outDir, { recursive: true });
  const io = createIO();
  const catalog = [];
  const ids = new Set();
  const prints = new Map();
  const dupes = [];
  let biggest = { id: '', bytes: 0 };

  for (const family of families.filter((f) => !only || only.includes(f.id))) {
    for (const v of expandFamily(family)) {
      if (ids.has(v.id)) throw new Error(`duplicate id ${v.id}`);
      ids.add(v.id);
      const item = createItem(v.id);
      family.build(item, Object.fromEntries(Object.entries(v.params).map(([k, x]) => [k, x.value])), v);
      await item.doc.transform(dedup(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 8 }));
      const fp = fingerprint(item.doc);
      if (prints.has(fp)) dupes.push(`${v.id} looks identical to ${prints.get(fp)}`);
      else prints.set(fp, v.id);
      const parts = [...new Set(collectParts(item.root))];
      const grade = v.grade;
      if (!GRADE_BANDS.includes(grade)) throw new Error(`${v.id}: bad grade band ${grade}`);
      const glb = await io.writeBinary(item.doc);
      if (glb.byteLength > MAX_BYTES) throw new Error(`${v.id} is ${glb.byteLength} bytes, limit ${MAX_BYTES}`);
      if (glb.byteLength > biggest.bytes) biggest = { id: v.id, bytes: glb.byteLength };
      writeFileSync(join(outDir, `${v.id}.glb`), glb);
      catalog.push({
        id: v.id,
        name: v.name,
        family: family.id,
        tags: v.tags,
        subjects: family.subjects,
        gradeBand: grade,
        nodes: parts,
        effects: deriveEffects(family, parts),
      });
    }
  }

  if (dupes.length) { console.error(`${dupes.length} visually identical variants:\n` + dupes.slice(0, 40).join('\n')); process.exit(1); }
  if (!only || only.includes('water_cycle')) writeFileSync(join(outDir, 'water_cycle.controls.json'), JSON.stringify(WATER_CYCLE_CONTROLS, null, 2) + '\n');
  if (!only) {
    const keep = new Set(catalog.map((c) => `${c.id}.glb`));
    for (const f of readdirSync(outDir)) if (f.endsWith('.glb') && !keep.has(f)) rmSync(join(outDir, f));
    writeFileSync(join(outDir, 'catalog.json'), JSON.stringify(catalog) + '\n');
  }
  const total = readdirSync(outDir).filter((f) => f.endsWith('.glb')).reduce((s, f) => s + statSync(join(outDir, f)).size, 0);
  console.log(`${catalog.length} items, ${families.filter((f) => !only || only.includes(f.id)).length} families, ${(total / 1e6).toFixed(1)} MB on disk, largest ${biggest.id} ${(biggest.bytes / 1024).toFixed(0)} KB`);
}

main().catch((e) => { console.error(e); process.exit(1); });
