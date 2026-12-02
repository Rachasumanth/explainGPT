// Catalog v2 generator: one glb per concept in tools/equipment/concepts.json that has an object module.
// Usage: node tools/generate-equipment.mjs [--only=rocket,heart]
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dedup, getBounds, meshopt, prune, quantize, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { createIO } from './lib/gltf-io.mjs';
import { createItem } from './equipment/kit.mjs';
import { loadConcepts } from './equipment/concepts.mjs';
import { actionEntry, catalogEntry } from './equipment/catalog-schema.mjs';
import { CATALOG_FILE, findObjectFiles, importObject, outDir } from './equipment/output.mjs';
import { SLOT_FIT } from './equipment/display.mjs';

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');

function collectParts(node, out = []) {
  const n = node.getName();
  if (n.startsWith('part_')) out.push({ id: n, label: node.getExtras()?.label ?? n.slice(5), description: node.getExtras()?.info ?? node.getExtras()?.label ?? n.slice(5) });
  node.listChildren().forEach((c) => collectParts(c, out));
  return out;
}

// Same rule the web runtime uses to fit an item into a slot, so the catalog can state the factor.
export function displayScaleFor(size) {
  const foot = Math.max(size[0], size[2], 1e-9);
  const raw = Math.min(SLOT_FIT.footprint / foot, SLOT_FIT.height / Math.max(size[1], 1e-9));
  return Number(raw.toPrecision(3));
}

export async function buildObject(concept, file, io) {
  const mod = await importObject(file);
  const b = createItem(concept.id, { unit: mod.meta.unit });
  await mod.build(b);
  await b.doc.transform(dedup(), weld(), prune({ keepLeaves: true }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeColor: 8 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const scene = b.doc.getRoot().listScenes()[0];
  const bounds = getBounds(scene);
  const size = bounds.max.map((v, i) => v - bounds.min[i]);
  const glb = await io.writeBinary(b.doc);
  const parts = [];
  const seen = new Set();
  for (const p of scene.listChildren().flatMap((n) => collectParts(n))) if (!seen.has(p.id)) { seen.add(p.id); parts.push(p); }
  const actions = (mod.actions ?? []).map((a) => actionEntry.parse({ params: {}, effects: [], ...a }));
  const entry = catalogEntry.parse({
    id: concept.id,
    name: concept.name,
    aliases: concept.aliases,
    description: mod.meta.description,
    category: concept.category,
    subjects: concept.subjects,
    gradeBand: mod.meta.grade,
    tier: concept.tier,
    displayScale: mod.meta.displayScale ?? displayScaleFor(size),
    parts,
    actions,
    file: `${concept.id}.glb`,
    bytes: glb.byteLength,
  });
  return { entry, glb, sidecars: mod.sidecars ?? {}, bounds: { min: bounds.min, max: bounds.max } };
}

async function main() {
  const concepts = loadConcepts();
  const files = findObjectFiles(concepts);
  mkdirSync(outDir, { recursive: true });
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = createIO().registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const catalogPath = join(outDir, CATALOG_FILE);
  const previous = new Map(existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, 'utf8')).map((e) => [e.id, e]) : []);
  const entries = new Map();
  let total = 0;
  for (const c of concepts) {
    const file = files.get(c.id);
    if (!file) continue;
    if (only && !only.includes(c.id)) { if (previous.has(c.id)) entries.set(c.id, previous.get(c.id)); continue; }
    const { entry, glb, sidecars } = await buildObject(c, file, io);
    writeFileSync(join(outDir, entry.file), glb);
    for (const [name, data] of Object.entries(sidecars)) writeFileSync(join(outDir, name), JSON.stringify(data, null, 2) + '\n');
    entries.set(c.id, entry);
    total += glb.byteLength;
    console.log(`${c.id.padEnd(22)} tier ${c.tier}  ${String(entry.parts.length).padStart(3)} parts  ${String(entry.actions.length).padStart(2)} actions  ${(glb.byteLength / 1024).toFixed(0).padStart(4)} KB`);
  }
  // Catalog order follows concepts.json, so two runs give the same file (EC-10).
  const list = concepts.filter((c) => entries.has(c.id)).map((c) => entries.get(c.id));
  writeFileSync(catalogPath, JSON.stringify(list) + '\n');
  console.log(`${list.length} of ${concepts.length} concepts built, ${(total / 1e6).toFixed(2)} MB written this run`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
