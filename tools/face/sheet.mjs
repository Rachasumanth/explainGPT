// Close-up renders of face clips on the teacher head, laid out as a contact sheet.
//   node tools/face/sheet.mjs --emotions=happy,sad --per=3 --out=assets-src/sheets/face/a.png
//   node tools/face/sheet.mjs --names=smile_full_subject_13,sad_k1 --at=apex,start,end,0.5   (names match by substring)
//   --labels=sad,pain picks by library label, --nohair hides the hair so the brows show
// The render goes through the same viewer page as tools/screenshot.mjs (--weights), many at once for speed.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';
import { animOut, repoRoot } from '../lib/paths.mjs';
import { startStaticServer } from '../lib/static-server.mjs';
import { withBrowser } from '../screenshot.mjs';
import { readPack } from './glb.mjs';

const arg = (name, fallback) => process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;

export function weightsAt(clip, t) {
  const out = {};
  for (const [ch, tr] of Object.entries(clip.tracks)) {
    const { times, values } = tr;
    let i = 0;
    while (i < times.length - 2 && times[i + 1] <= t) i++;
    const k = Math.min(1, Math.max(0, (t - times[i]) / (times[i + 1] - times[i] || 1)));
    out[ch] = values[i] + (values[i + 1] - values[i]) * k;
  }
  return out;
}

async function loadAll() {
  const manifest = JSON.parse(readFileSync(join(animOut, 'face_manifest.json'), 'utf8'));
  const clips = new Map();
  for (const p of manifest.packs) for (const c of (await readPack(readFileSync(join(animOut, p.file)))).clips) clips.set(c.name, c);
  return { manifest, clips };
}

function pick(manifest, emotions, per) {
  const out = [];
  for (const e of emotions) {
    const mine = manifest.clips.filter((c) => c.teacherEmotion === e);
    // Spread over the labels first, so a sheet shows different faces and not four calm ones.
    const seen = new Set();
    const sorted = [...mine.filter((c) => !seen.has(c.emotion + c.phase) && seen.add(c.emotion + c.phase)), ...mine];
    for (const c of [...new Set(sorted)].slice(0, per)) out.push(c);
  }
  return out;
}

async function main() {
  const { manifest, clips } = await loadAll();
  const names = arg('names')?.split(',');
  const emotions = arg('emotions', manifest.expressions.join(',')).split(',');
  const labels = arg('labels')?.split(',');
  const byLabel = labels?.flatMap((l) => {
    const mine = manifest.clips.filter((c) => c.emotion === l);
    const phases = [...new Set(mine.map((c) => c.phase))];
    // One clip per phase first, so the sheet shows how the label moves and not five hold clips.
    const first = phases.map((ph) => mine.find((c) => c.phase === ph));
    return [...new Set([...first, ...mine])].slice(0, Number(arg('per', '3')));
  });
  const list = byLabel ?? (names ? names.map((n) => manifest.clips.find((c) => c.name === n || c.name.includes(n))).filter(Boolean) : pick(manifest, emotions, Number(arg('per', '3'))));
  const cell = Number(arg('cell', '280'));
  const cols = Number(arg('cols', '4'));
  const at = arg('at', 'apex');
  const out = resolve(arg('out', 'assets-src/sheets/face/sheet.png'));
  mkdirSync(dirname(out), { recursive: true });
  const { server, port } = await startStaticServer();
  const tiles = [];
  try {
    await withBrowser(async (browser) => {
      const page = await browser.newPage();
      await page.setViewport({ width: cell, height: cell });
      await page.goto(`http://127.0.0.1:${port}/tools/face/viewer.html?w=${cell}&h=${cell}`);
      await page.waitForFunction('window.viewerReady === true');
      const camPos = (arg('cam') ?? '0,1.625,0.56').split(',').map(Number);
      await page.evaluate((o) => window.setup(o), { model: '/web/public/models/teacher/teacher.glb', cam: camPos, target: [0, 1.612, 0], hideHair: process.argv.includes('--nohair') });
      // `--at=0,0.25,0.5` renders each clip at several points of its length, one after another.
      const frames = list.flatMap((meta) => at.split(',').map((a) => [meta, a]));
      for (const [meta, a] of frames) {
        const clip = clips.get(meta.name);
        const t = a === 'apex' ? meta.apex : a === 'start' ? 0 : a === 'end' ? meta.duration : Number(a) * meta.duration;
        const weights = weightsAt(clip, t);
        const url = await page.evaluate((w) => window.shoot(w), weights);
        tiles.push({ meta, t, png: Buffer.from(url.split(',')[1], 'base64') });
      }
    });
  } finally { server.close(); }
  const rows = Math.ceil(tiles.length / cols);
  const composites = [];
  for (let i = 0; i < tiles.length; i++) {
    const { meta, t, png } = tiles[i];
    const short = meta.name.replace(/^face_/, '').replace(/keyframeface_kf_|emotalk_emotalk_rav_|ravdess_mp_rav_|enterface_mp_enterface_/, '').slice(0, 34);
    const label = `${meta.teacherEmotion} / ${meta.emotion} ${meta.phase} t=${t.toFixed(2)}`;
    const svg = `<svg width="${cell}" height="${cell}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="${cell - 30}" width="${cell}" height="30" fill="#000" fill-opacity="0.6"/><text x="5" y="${cell - 17}" font-family="sans-serif" font-size="11" fill="#fff">${label}</text><text x="5" y="${cell - 5}" font-family="sans-serif" font-size="9" fill="#9fb4d0">${short.replace(/&/g, '&amp;')}</text></svg>`;
    const x = (i % cols) * cell; const y = Math.floor(i / cols) * cell;
    composites.push({ input: await sharp(png).composite([{ input: Buffer.from(svg) }]).png().toBuffer(), left: x, top: y });
  }
  await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: '#20242b' } }).composite(composites).png().toFile(out);
  console.log('wrote', out.replace(repoRoot + '/', ''), `(${tiles.length} faces)`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
