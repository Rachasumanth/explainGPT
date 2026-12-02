// Checks catalog v2 against the concept list and the glb files (EC2-1 to EC2-16).
// Usage: node tools/validate-equipment.mjs [--render]
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { catalogSchema } from './equipment/catalog-schema.mjs';
import { loadConcepts } from './equipment/concepts.mjs';
import { fingerprint } from './equipment/fingerprint.mjs';
import { CATALOG_FILE, TIER_MAX_BYTES, outDir } from './equipment/output.mjs';
import { createIO } from './lib/gltf-io.mjs';
import { repoRoot } from './lib/paths.mjs';

const MIN = { 1: { parts: 6, actions: 3 }, 2: { parts: 3, actions: 1 } };
// Words that make two entries the same thing in another size, colour or state (EC2-1).
const VARIANT_WORDS = /\b(small|large|big|tiny|huge|mini|red|blue|green|yellow|orange|purple|pink|black|white|empty|full|half full|50 ?ml|100 ?ml|250 ?ml)\b/i;

// Real names that happen to contain a colour or size word.
const VARIANT_OK = new Set(['red_blood_cell', 'white_blood_cell', 'whale', 'small_intestine', 'black_hole', 'big_bang', 'big_ben', 'orange']);

const errors = [];
const fail = (m) => errors.push(m);

export function checkConcepts(concepts) {
  const out = [];
  if (concepts.length < 500) out.push(`only ${concepts.length} concepts, EC2-1 needs 500`);
  const t1 = concepts.filter((c) => c.tier === 1).length;
  if (t1 < 120) out.push(`only ${t1} tier 1 concepts, EC2-3 needs 120`);
  const names = new Map();
  for (const c of concepts) {
    const k = c.name.toLowerCase();
    if (names.has(k)) out.push(`${c.id} has the same name as ${names.get(k)}`);
    names.set(k, c.id);
    if (!VARIANT_OK.has(c.id) && VARIANT_WORDS.test(c.name)) out.push(`${c.id}: "${c.name}" reads like a size or colour variant`);
  }
  return out;
}

async function main() {
  const concepts = loadConcepts();
  for (const m of checkConcepts(concepts)) fail(m);
  const byId = new Map(concepts.map((c) => [c.id, c]));

  const file = join(outDir, CATALOG_FILE);
  if (!existsSync(file)) { fail(`${CATALOG_FILE} is missing, run npm run equipment -w tools`); return report(concepts, []); }
  const parsed = catalogSchema.safeParse(JSON.parse(readFileSync(file, 'utf8')));
  if (!parsed.success) {
    for (const i of parsed.error.issues.slice(0, 10)) fail(`${CATALOG_FILE} ${i.path.join('.')}: ${i.message}`);
    return report(concepts, []);
  }
  const catalog = parsed.data;
  await MeshoptDecoder.ready;
  const io = createIO().registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const prints = new Map();
  const seen = new Set();

  for (const e of catalog) {
    if (seen.has(e.id)) fail(`duplicate id ${e.id}`);
    seen.add(e.id);
    const c = byId.get(e.id);
    if (!c) { fail(`${e.id}: not in concepts.json`); continue; }
    if (c.tier !== e.tier || c.category !== e.category || c.name !== e.name) fail(`${e.id}: entry and concept disagree on name, tier or category`);
    const need = MIN[e.tier];
    if (e.parts.length < need.parts) fail(`${e.id}: tier ${e.tier} needs ${need.parts} parts, has ${e.parts.length}`);
    if (e.actions.length < need.actions) fail(`${e.id}: tier ${e.tier} needs ${need.actions} actions beyond the common ones, has ${e.actions.length}`);

    const path = join(outDir, e.file);
    if (!existsSync(path)) { fail(`${e.id}: ${e.file} missing`); continue; }
    const size = statSync(path).size;
    if (size !== e.bytes) fail(`${e.id}: catalog says ${e.bytes} bytes, file has ${size}`);
    if (size > TIER_MAX_BYTES[e.tier]) fail(`${e.id}: ${size} bytes is over the tier ${e.tier} limit of ${TIER_MAX_BYTES[e.tier]}`);
    let doc;
    try { doc = await io.read(path); } catch (err) { fail(`${e.id}: does not parse (${err.message})`); continue; }
    const nodes = doc.getRoot().listNodes();
    const names = nodes.map((n) => n.getName());
    const dup = names.filter((n, i) => n && names.indexOf(n) !== i);
    if (dup.length) fail(`${e.id}: node names repeat: ${[...new Set(dup)].slice(0, 4).join(', ')}`);
    const inFile = new Set(names.filter((n) => n.startsWith('part_')));
    for (const p of e.parts) if (!inFile.has(p.id)) fail(`${e.id}: catalog lists ${p.id} but the glb has no such node`);
    for (const n of inFile) if (!e.parts.some((p) => p.id === n)) fail(`${e.id}: glb has ${n} that the catalog does not list`);
    for (const n of nodes) if (n.getName().startsWith('part_') && !n.getExtras()?.label) fail(`${e.id}: ${n.getName()} has no extras.label`);
    if (!doc.getRoot().listMeshes().length) fail(`${e.id}: no meshes`);

    const anims = new Map(doc.getRoot().listAnimations().map((a) => [a.getName(), a]));
    for (const a of e.actions) {
      for (const p of [...a.parts, ...a.effects.map((x) => x.part).filter(Boolean)]) if (!inFile.has(p)) fail(`${e.id}: action ${a.id} names ${p} which is not a part`);
      const shell = Array.isArray(a.params.shell) ? a.params.shell : [];
      for (const p of shell) if (!inFile.has(p)) fail(`${e.id}: action ${a.id} shell names ${p} which is not a part`);
      if (!anims.has(`act_${a.id}`) && !a.effects.length && !shell.length) fail(`${e.id}: action ${a.id} has no clip act_${a.id}, no effects and no cutaway shell`);
    }
    for (const [name, anim] of anims) {
      if (!name.startsWith('act_') || !e.actions.some((a) => `act_${a.id}` === name)) fail(`${e.id}: animation ${name} matches no action`);
      for (const ch of anim.listChannels()) if (ch.getTargetNode()?.getMesh()) fail(`${e.id}: ${name} drives mesh node ${ch.getTargetNode().getName() || '(unnamed)'}`);
    }

    // Origin at the centre of the base, Y up (EC2-6).
    const b = getBounds(doc.getRoot().listScenes()[0]);
    const dims = b.max.map((v, i) => v - b.min[i]);
    const big = Math.max(...dims);
    if (b.min[1] < -0.02 * dims[1] || b.min[1] > 0.08 * dims[1]) fail(`${e.id}: base is at y=${b.min[1].toPrecision(3)}, expected the object to stand on y=0`);
    const cx = (b.max[0] + b.min[0]) / 2;
    const cz = (b.max[2] + b.min[2]) / 2;
    if (Math.abs(cx) > 0.4 * big || Math.abs(cz) > 0.4 * big) fail(`${e.id}: centre is off the origin by (${cx.toPrecision(2)}, ${cz.toPrecision(2)})`);

    const fp = fingerprint(doc);
    if (prints.has(fp)) fail(`${e.id}: looks identical to ${prints.get(fp)}`); else prints.set(fp, e.id);
  }

  for (const f of readdirSync(outDir)) {
    if (f.endsWith('.glb') && byId.has(f.slice(0, -4)) && !seen.has(f.slice(0, -4))) fail(`${f}: glb exists but ${CATALOG_FILE} has no entry`);
  }

  if (process.argv.includes('--render') && !errors.length) {
    try {
      const files = catalog.map((e) => join(outDir, e.file)).join(',');
      execFileSync('node', [join(repoRoot, 'tools', 'contact-sheet.mjs'), '--files', files, '--per-sheet', '60', '--cols', '8', '--cell', '200', '--out', join(repoRoot, 'assets-src', 'sheets', 'objects')], { stdio: 'inherit' });
    } catch { fail('some glbs failed to render in three.js, see above'); }
  }
  report(concepts, catalog);
}

function report(concepts, catalog) {
  if (errors.length) {
    console.error(`${errors.length} problem(s):\n` + errors.slice(0, 60).join('\n'));
    process.exit(1);
  }
  const t1 = catalog.filter((e) => e.tier === 1).length;
  const total = catalog.reduce((s, e) => s + e.bytes, 0);
  console.log(`ok: ${concepts.length} concepts (${concepts.filter((c) => c.tier === 1).length} tier 1), ${catalog.length} built (${t1} tier 1), ${(total / 1e6).toFixed(2)} MB`);
}

main().catch((e) => { console.error(e); process.exit(1); });
