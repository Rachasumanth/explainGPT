// Renders the teacher in many body clips at once, one labelled cell per clip.
//   node tools/anim-sheet.mjs --dir assets-src/anim-preview --out assets-src/sheets/anim --cols 8 --cell 200 [--match=regex] [--frac=0.5] [--per-sheet=40]
//   node tools/anim-sheet.mjs --manifest web/public/anim/body_manifest.json ...   (uses each clip's strokeTime)
//   add --triple for three cells per clip: first frame, stroke time, last frame
//   add --side to look from the character's left, which shows swing and lean along the view axis of the default camera
//   add --strip=N for N evenly spaced frames per clip (one row each, set --cols=N), to judge a loop or a dance
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { repoRoot } from './lib/paths.mjs';
import { startStaticServer } from './lib/static-server.mjs';
import { withBrowser } from './screenshot.mjs';

const arg = (name, fb) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : fb);
const rel = (f) => '/' + resolve(f).slice(repoRoot.length + 1);

const out = resolve(arg('out', 'assets-src/sheets/anim'));
const cols = Number(arg('cols', '8')); const cell = Number(arg('cell', '200')); const per = Number(arg('per-sheet', '40'));
let items;
if (arg('manifest')) {
  const skip = arg('skip-category');
  const man = JSON.parse(readFileSync(arg('manifest'), 'utf8')).filter((m) => !skip || m.category !== skip);
  const dir = dirname(resolve(arg('manifest')));
  const one = (m, time, tag) => ({ anim: rel(join(dir, m.file)), clip: m.name, time, label: `${m.name}${tag}` });
  const strip = Number(arg('strip', '0'));
  items = strip
    ? man.flatMap((m) => Array.from({ length: strip }, (_, i) => one(m, (m.duration * (i + 0.5)) / strip, i === 0 ? ` ${m.duration}s` : '')))
    : process.argv.includes('--triple')
    ? man.flatMap((m) => [one(m, 0.02, ' first'), one(m, m.strokeTime, ` stroke ${m.strokeTime}s`), one(m, Math.max(0, m.duration - 0.03), ' last')])
    : man.map((m) => one(m, m.strokeTime, ` ${m.strokeTime}s`));
} else {
  const dir = arg('dir');
  items = readdirSync(dir).filter((f) => f.endsWith('.glb')).sort().map((f) => ({ anim: rel(join(dir, f)), frac: Number(arg('frac', '0.5')), label: basename(f, '.glb').replace(/^body_/, '') }));
}
const side = process.argv.includes('--side');
const match = arg('match'); if (match) items = items.filter((i) => new RegExp(match).test(i.label));
mkdirSync(dirname(out), { recursive: true });
const { server, port } = await startStaticServer();
try {
  await withBrowser(async (browser) => {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`http://127.0.0.1:${port}/tools/render/viewer.html`);
    await page.waitForFunction('window.viewerReady === true');
    const written = [];
    for (let s = 0; s * per < items.length; s++) {
      const res = await page.evaluate((m, it, c, k, cm) => window.renderPoseGrid(m, it, c, k, cm), rel(join(repoRoot, 'web/public/models/teacher/teacher.glb')), items.slice(s * per, (s + 1) * per), cols, cell, side ? { pos: [3.6, 1.25, 0.4] } : {});
      const name = items.length <= per ? `${out}.png` : `${out}_${String(s).padStart(2, '0')}.png`;
      writeFileSync(name, Buffer.from(res.png.split(',')[1], 'base64')); written.push(name);
      if (res.failed.length) console.error(res.failed.join('\n'));
    }
    console.log('wrote', written.join(' '));
  });
} finally { server.close(); }
