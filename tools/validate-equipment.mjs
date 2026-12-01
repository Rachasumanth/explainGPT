// Checks the generated equipment catalog against the files on disk.
// Usage: node tools/validate-equipment.mjs [--render]   (--render also loads every glb in headless three.js)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { catalogSchema } from './equipment/catalog-schema.mjs';
import { fingerprint } from './equipment/fingerprint.mjs';
import { createIO } from './lib/gltf-io.mjs';
import { modelsOut, repoRoot } from './lib/paths.mjs';

const dir = join(modelsOut, 'equipment');
const MAX = 150 * 1024;
const errors = [];
const fail = (m) => errors.push(m);

const parsed = catalogSchema.safeParse(JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8')));
if (!parsed.success) {
  for (const i of parsed.error.issues.slice(0, 10)) fail(`catalog.json ${i.path.join('.')}: ${i.message}`);
  report();
}
const catalog = parsed.data;
const ids = new Set();
const families = new Set();
const prints = new Map();
const io = createIO();
let total = 0;

for (const e of catalog) {
  if (ids.has(e.id)) fail(`duplicate id ${e.id}`);
  ids.add(e.id); families.add(e.family);
  const file = join(dir, `${e.id}.glb`);
  if (!existsSync(file)) { fail(`${e.id}: glb missing`); continue; }
  const size = statSync(file).size; total += size;
  if (size > MAX) fail(`${e.id}: ${size} bytes is over the 150 KB limit`);
  let doc;
  try { doc = await io.read(file); } catch (err) { fail(`${e.id}: does not parse (${err.message})`); continue; }
  const parts = new Set(doc.getRoot().listNodes().map((n) => n.getName()).filter((n) => n.startsWith('part_')));
  for (const n of e.nodes) if (!parts.has(n)) fail(`${e.id}: catalog lists ${n} but the glb has no such node`);
  for (const n of parts) if (!e.nodes.includes(n)) fail(`${e.id}: glb has ${n} that the catalog does not list`);
  if (!doc.getRoot().listMeshes().length) fail(`${e.id}: no meshes`);
  const fp = fingerprint(doc);
  if (prints.has(fp)) fail(`${e.id}: geometry identical to ${prints.get(fp)}`); else prints.set(fp, e.id);
}

for (const f of readdirSync(dir)) if (f.endsWith('.glb') && !ids.has(f.slice(0, -4))) fail(`${f}: not in catalog.json`);
if (catalog.length !== 1500) fail(`expected 1500 items, found ${catalog.length}`);
if (families.size < 60) fail(`only ${families.size} families`);

if (process.argv.includes('--render') && !errors.length) {
  try {
    execFileSync('node', [join(repoRoot, 'tools', 'contact-sheet.mjs'), '--dir', dir, '--per-sheet', '100', '--cols', '10', '--cell', '96', '--out', join(repoRoot, 'assets-src', 'sheets', 'validate')], { stdio: 'inherit' });
  } catch { fail('some glbs failed to render in three.js, see above'); }
}

report();

function report() {
  if (errors.length) {
    console.error(`${errors.length} problem(s):\n` + errors.slice(0, 50).join('\n'));
    process.exit(1);
  }
  console.log(`ok: ${catalog.length} items, ${families.size} families, ${(total / 1e6).toFixed(1)} MB, all under 150 KB, ids unique, no visual duplicates`);
}
