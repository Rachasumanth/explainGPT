// Renders glb files into a labelled PNG grid.
//   node tools/contact-sheet.mjs --dir web/public/models/equipment --out assets-src/sheets/eq --per-sheet 100 --cols 10 --cell 160 [--offset 0] [--limit 1500] [--stride 1]
//   node tools/contact-sheet.mjs --files a.glb,b.glb --out sheet.png
//   node tools/contact-sheet.mjs --catalog web/public/models/equipment/catalog.v2.json [--ids rocket,heart] --out sheet.png
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { repoRoot } from './lib/paths.mjs';
import { startStaticServer } from './lib/static-server.mjs';
import { withBrowser } from './screenshot.mjs';

function arg(name, fallback) {
  const hit = process.argv.slice(2).find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const rel = (f) => '/' + resolve(f).slice(repoRoot.length + 1);

async function main() {
  const out = resolve(arg('out', 'assets-src/sheets/sheet'));
  const cols = Number(arg('cols', '10'));
  const cell = Number(arg('cell', '160'));
  const perSheet = Number(arg('per-sheet', '100'));
  // --catalog <catalog.v2.json> [--ids a,b] renders the files of a v2 catalog, in catalog order.
  const fromCatalog = arg('catalog')
    ? JSON.parse(readFileSync(arg('catalog'), 'utf8')).filter((e) => !arg('ids') || arg('ids').split(',').includes(e.id)).map((e) => join(dirname(arg('catalog')), e.file))
    : null;
  let files = fromCatalog ?? (arg('files') ? arg('files').split(',') : readdirSync(arg('dir')).filter((f) => f.endsWith('.glb')).sort().map((f) => join(arg('dir'), f)));
  files = files.slice(Number(arg('offset', '0')));
  const stride = Number(arg('stride', '1'));
  if (stride > 1) files = files.filter((_, i) => i % stride === 0);
  files = files.slice(0, Number(arg('limit', String(files.length))));
  mkdirSync(dirname(out), { recursive: true });
  const { server, port } = await startStaticServer();
  const allFailed = [];
  const written = [];
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage();
      page.on('pageerror', (e) => console.error('page error:', e.message));
      await page.goto(`http://127.0.0.1:${port}/tools/render/viewer.html`);
      await page.waitForFunction('window.viewerReady === true');
      for (let s = 0; s * perSheet < files.length; s++) {
        const chunk = files.slice(s * perSheet, (s + 1) * perSheet);
        const res = await page.evaluate((u, c, k, l) => window.renderGrid(u, c, k, l), chunk.map(rel), cols, cell, chunk.map((f) => basename(f, '.glb')));
        const name = files.length <= perSheet ? (out.endsWith('.png') ? out : out + '.png') : `${out}_${String(s).padStart(2, '0')}.png`;
        writeFileSync(name, Buffer.from(res.png.split(',')[1], 'base64'));
        written.push(name);
        allFailed.push(...res.failed);
      }
    });
  } finally { server.close(); }
  console.log(`wrote ${written.length} sheet(s):`, written.join(' '));
  if (allFailed.length) { console.error('failed to render:\n' + allFailed.join('\n')); process.exitCode = 1; }
}

main().catch((e) => { console.error(e); process.exit(1); });
