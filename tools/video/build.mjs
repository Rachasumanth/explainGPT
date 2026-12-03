// Rebuilds the promo video: `npm run video -w tools`.
//   --preview        half size, cheapest render tier, written under assets-src/video/preview (media/ is left alone)
//   --only a,b       record only these scenes (clips of the others are reused when cached)
//   --force          record again even when a cached clip matches
//   --no-assemble    stop after the clips
//   --window a,b     with --only <scene>: draw only seconds a to b of the scene, written to assets-src/video/preview, not cached
//   --splice <clip>  with --window a,b: join the first a seconds of an earlier clip of the scene with the new window and cache the result
//   --dry            play the recipes of the app scenes without drawing and print their marks, no clips are written
// Order: narration (cached by text hash) -> clips (cached by recipe hash) -> timeline check -> mix -> captions and poster.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assemble, duration, run } from './lib/assemble.mjs';
import { recordCard } from './lib/cards.mjs';
import { cacheDir, mediaDir, scriptFile, videoDir } from './lib/paths.mjs';
import { launchBrowser } from './lib/recorder.mjs';
import { recordAppScene } from './lib/record-scene.mjs';
import { scriptSchema, wordCount } from './lib/script.mjs';
import { cuesFor, toSrt } from './lib/srt.mjs';
import { check, layout } from './lib/timeline.mjs';
import { lessonFor } from './fixtures/lessons.mjs';
import { ensureVite, startStatic } from './lib/servers.mjs';
import { chooseVoice, narrate, readKey } from './lib/tts.mjs';
import { splice } from './lib/splice.mjs';
import { verify } from './lib/verify.mjs';
import { ensureMusic } from './lib/music.mjs';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const value = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const preview = flag('preview');
const dry = flag('dry');
const only_window = value('window')?.split(',').map(Number);
const only = value('only')?.split(',');
const log = (m) => console.log(m);

const script = scriptSchema.parse(JSON.parse(readFileSync(scriptFile, 'utf8')));
const clipDir = join(cacheDir, preview ? 'preview-clips' : 'clips');
// Only the video, poster and captions go to media/. Snapshots and windows stay in the cache.
const outDir = preview ? join(cacheDir, 'preview') : mediaDir;
const workDir = join(cacheDir, preview ? 'preview' : 'final');
mkdirSync(workDir, { recursive: true });
mkdirSync(clipDir, { recursive: true });
mkdirSync(outDir, { recursive: true });

const sourceHash = (files) => createHash('sha1').update(files.map((f) => readFileSync(f)).join('\n')).digest('hex');
// Cards depend on their own files, app scenes on the recorder and the fixtures. A change to one does not redo the other.
const codeHashes = {
  card: sourceHash([join(videoDir, 'lib', 'cards.mjs'), join(videoDir, 'cards', 'card.js'), join(videoDir, 'cards', 'card.css')]),
  app: sourceHash([join(videoDir, 'lib', 'recorder.mjs'), join(videoDir, 'lib', 'record-scene.mjs')]),
};
// An app scene depends on the recorded lesson its typed topic selects, not on the other lessons in the fixtures.
const fixtureOf = (s) => {
  const typed = s.steps.find((x) => x.do === 'type')?.text;
  const lesson = typed && s.app !== 'viewer' ? lessonFor(typed) : undefined;
  return lesson ? { ...lesson, match: String(lesson.match) } : undefined;
};
const sceneHash = (s, seconds) => createHash('sha1').update(JSON.stringify({ s: { ...s, narration: undefined }, seconds, preview, code: codeHashes[s.kind === 'card' ? 'card' : 'app'], fixture: fixtureOf(s), w: script.width, h: script.height })).digest('hex').slice(0, 12);

// ---- narration ----
log(`narration: ${wordCount(script)} words`);
const key = readKey();
const needsVoice = script.scenes.some((s) => s.narration.length);
const voice = needsVoice ? await chooseVoice(key) : undefined;
if (voice) log(`voice: ${voice.name}`);
for (const s of script.scenes) {
  for (const n of s.narration) {
    const r = await narrate(n.text, voice, { key });
    n.file = r.file;
    n.seconds = await duration(r.file);
    if (!r.cached) log(`  synthesised ${n.seconds.toFixed(1)}s: ${n.text.slice(0, 40)}`);
  }
}

// ---- clips ----
const marks = {};
const seconds = {};
const clipFile = {};
const wanted = (s) => !only || only.includes(s.id);
let appServer;
let viewerServer;
let staticServer;
let browser;
const stops = [];
// Capture mode exists in dev builds only, so the footage comes from vite dev servers on ports of their own.
async function serverFor(s) {
  if (s.app === 'viewer') {
    viewerServer ??= await ensureVite({ port: Number(process.env.VIDEO_VIEWER_PORT ?? 5392), config: 'vite.viewer.config.ts', log });
    stops.push(viewerServer.stop);
    return viewerServer;
  }
  appServer ??= await ensureVite({ port: Number(process.env.VIDEO_APP_PORT ?? 5391), log });
  stops.push(appServer.stop);
  return appServer;
}
try {
  for (const s of script.scenes) {
    if (s.kind === 'card') {
      // A card lasts as long as its narration plus a short tail.
      const end = Math.max(0, ...s.narration.map((n) => n.offset + n.seconds));
      seconds[s.id] = Math.max(s.minSec ?? 4, end + (s.tailSec ?? 0.9));
    }
    if (dry) {
      if (s.kind === 'card' || !wanted(s)) continue;
      const server = await serverFor(s);
      browser ??= await launchBrowser();
      const r = await recordAppScene({ browser, base: server.url, scene: s, script, preview, log, dry: true });
      log(`${s.id}: ${r.seconds.toFixed(1)}s ${JSON.stringify(r.marks)}`);
      continue;
    }
    if (only_window) {
      if (!wanted(s) || s.kind === 'card') continue;
      const server = await serverFor(s);
      browser ??= await launchBrowser();
      const file = join(workDir, `${s.id}-window.mp4`);
      const r = await recordAppScene({ browser, base: server.url, scene: s, script, out: file, preview, snapDir: join(workDir, 'snaps'), log, only: only_window });
      log(`${s.id}: ${r.frames} frames from seconds ${only_window.join(' to ')} written to ${file}`);
      const from = value('splice');
      if (from) {
        // The earlier take's marks stay valid: the changed part of the recipe comes after them.
        const before = JSON.parse(readFileSync(`${from}.json`, 'utf8'));
        const target = join(clipDir, `${s.id}-${sceneHash(s, seconds[s.id])}.mp4`);
        await splice(from, file, only_window[0], target);
        writeFileSync(`${target}.json`, JSON.stringify({ ...before, frames: Math.round(only_window[0] * 30) + r.frames, seconds: only_window[0] + r.frames / 30 }, null, 2));
        log(`${s.id}: spliced into ${target}`);
      }
      continue;
    }
    const hash = sceneHash(s, seconds[s.id]);
    const file = join(clipDir, `${s.id}-${hash}.mp4`);
    const meta = `${file}.json`;
    clipFile[s.id] = file;
    if (!flag('force') && existsSync(file) && existsSync(meta)) {
      const m = JSON.parse(readFileSync(meta, 'utf8'));
      seconds[s.id] = m.seconds;
      marks[s.id] = m.marks;
      log(`${s.id}: cached (${m.seconds.toFixed(1)}s)`);
      continue;
    }
    if (!wanted(s)) {
      log(`${s.id}: no clip for this recipe (${file})`);
      if (flag('no-assemble')) continue;
      throw new Error(`${s.id} has no cached clip for this recipe, include it in --only`);
    }
    browser ??= await launchBrowser();
    log(`${s.id}: recording`);
    const t0 = Date.now();
    let result;
    if (s.kind === 'card') {
      staticServer ??= await startStatic();
      stops.push(() => staticServer.server.close());
      const frames = await recordCard(browser, staticServer.url, { card: s.card, seconds: seconds[s.id], out: file, width: script.width, height: script.height });
      result = { frames, seconds: frames / 30, marks: {} };
    } else {
      const server = await serverFor(s);
      result = await recordAppScene({ browser, base: server.url, scene: s, script, out: file, preview, snapDir: join(workDir, 'snaps'), log });
    }
    writeFileSync(meta, JSON.stringify(result, null, 2));
    seconds[s.id] = result.seconds;
    marks[s.id] = result.marks;
    log(`${s.id}: ${result.frames} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
} finally {
  await browser?.close();
  for (const stop of stops) stop();
}
if (flag('no-assemble') || dry || only_window) process.exit(0);

// ---- timeline ----
const lay = layout(script.scenes.map((s) => ({ id: s.id, seconds: seconds[s.id], narration: s.narration })), marks, script.crossfadeSec);
for (const p of lay.placed) log(`  ${p.start.toFixed(1).padStart(6)}s  ${p.id} (${(p.end - p.start).toFixed(1)}s)`);
const problems = check(lay, preview ? { minTotal: 0, maxTotal: 1e9 } : {});
for (const p of problems) log(`problem: ${p}`);
if (problems.length && !flag('allow-problems')) process.exit(1);

// ---- mix ----
const music = await ensureMusic();
const narration = script.scenes.flatMap((s) => s.narration).map((n, i) => ({ file: n.file, start: lay.lines[i].start }));
const out = join(outDir, 'explainGPT-promo.mp4');
const crf = Number(value('crf') ?? 20);
await assemble({ clips: script.scenes.map((s) => ({ file: clipFile[s.id], seconds: seconds[s.id] })), narration, music, total: lay.total, crossfade: script.crossfadeSec, out, crf, log });

// ---- captions and poster ----
const cues = lay.lines.flatMap((l) => cuesFor(l.text, l.start, l.end - l.start));
writeFileSync(join(outDir, 'explainGPT-promo.srt'), toSrt(cues));
const ps = lay.placed.find((p) => p.id === script.poster.scene);
if (!ps) throw new Error(`poster scene ${script.poster.scene} is not in the script`);
const posterAt = ps.start + (script.poster.mark ? marks[ps.id][script.poster.mark] : 0) + script.poster.offset;
await run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', posterAt.toFixed(3), '-i', out, '-frames:v', '1', '-q:v', '2', join(outDir, 'explainGPT-promo.jpg')]);
const size = statSync(out).size;
log(`wrote ${out}: ${lay.total.toFixed(1)}s, ${(size / 1e6).toFixed(1)} MB`);
if (!preview) {
  const bad = await verify(out);
  for (const p of bad) log(`problem: ${p}`);
  if (bad.length) process.exit(1);
}
