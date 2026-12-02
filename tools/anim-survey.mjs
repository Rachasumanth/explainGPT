// Renders evenly spaced frames of source clips (CMU trials, Bandai files, pack clips) on the teacher, one row per clip,
// to choose the window a library clip should use.
//   node anim-survey.mjs --out ../assets-src/sheets/survey --frames 8 cmu:13_11 bandai:1/walk_normal_002 ual1:Idle_Loop
// Frame labels are source seconds. Clips are retargeted the way the library build does, without any window.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { SOURCES, buildContexts, createMocapSources, makeDocLoader } from './anim/context.mjs';
import { retargetClip } from './anim/retarget.mjs';
import { clipDocument } from './anim/write-clip.mjs';
import { clipDuration, readSkeleton } from './anim/skeleton.mjs';
import { createIO } from './lib/gltf-io.mjs';
import { fetchAmc, fetchAsf } from './lib/cmu.mjs';
import { assetsSrc, modelsOut, repoRoot } from './lib/paths.mjs';
import { startStaticServer } from './lib/static-server.mjs';
import { withBrowser } from './screenshot.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const flagged = new Set(args.flatMap((a, i) => (a.startsWith('--') ? [i, i + 1] : [])));
const sources = args.filter((_, i) => !flagged.has(i));
const out = resolve(opt('out', join(assetsSrc, 'sheets', 'survey')));
const frames = Number(opt('frames', '8')); const cell = Number(opt('cell', '150')); const rowsPer = Number(opt('rows', '12'));

const io = createIO();
const tgtSkel = readSkeleton(await io.read(join(modelsOut, 'teacher', 'teacher.glb')));
const getDoc = makeDocLoader(io);
const packCtx = await buildContexts(tgtSkel, getDoc);
const hub = createMocapSources(tgtSkel);
const dir = join(assetsSrc, 'anim-preview', 'survey');
mkdirSync(dir, { recursive: true });

const rows = [];
for (const s of sources) {
  const [kind, id] = [s.slice(0, s.indexOf(':')), s.slice(s.indexOf(':') + 1)];
  let ctx; let anim;
  if (kind === 'cmu') { const [a, b] = id.split('_').map(Number); await fetchAsf(a); await fetchAmc(a, b); ({ ctx, anim } = hub.cmu(id)); }
  else if (kind === 'bandai') ({ ctx, anim } = hub.bandai(id));
  else { const doc = await getDoc(kind); anim = doc.getRoot().listAnimations().find((x) => x.getName() === id); ctx = packCtx[SOURCES[kind].rig]; if (!anim) throw new Error(`${s}: no such clip`); }
  const dur = clipDuration(anim);
  const clip = retargetClip(ctx, anim, { t0: 0, t1: dur, fps: 30 });
  const file = join(dir, `${s.replace(/[:/]/g, '_')}.glb`);
  await io.write(file, clipDocument(s, clip));
  rows.push({ s, dur, file });
}
const items = rows.flatMap((r) => Array.from({ length: frames }, (_, i) => {
  const t = (r.dur * (i + 0.5)) / frames;
  return { anim: '/' + resolve(r.file).slice(repoRoot.length + 1), time: t, label: i === 0 ? `${r.s} ${r.dur.toFixed(1)}s @${t.toFixed(1)}` : `@${t.toFixed(1)}` };
}));
const { server, port } = await startStaticServer();
try {
  await withBrowser(async (browser) => {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`http://127.0.0.1:${port}/tools/render/viewer.html`);
    await page.waitForFunction('window.viewerReady === true');
    const written = [];
    const per = rowsPer * frames;
    for (let k = 0; k * per < items.length; k++) {
      const res = await page.evaluate((m, it, c, cl) => window.renderPoseGrid(m, it, c, cl), '/web/public/models/teacher/teacher.glb', items.slice(k * per, (k + 1) * per), frames, cell);
      const name = `${out}_${String(k).padStart(2, '0')}.png`;
      mkdirSync(dirname(name), { recursive: true });
      writeFileSync(name, Buffer.from(res.png.split(',')[1], 'base64')); written.push(name);
    }
    console.log(written.join('\n'));
  });
} finally { server.close(); }
