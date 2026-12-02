// Procedural face clips: web/public/anim/face_base.json, face_pack_*.glb and face_manifest.json
// Usage: node tools/face/generate.mjs
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rng } from '../equipment/kit.mjs';
import { animOut, modelsOut } from '../lib/paths.mjs';
import { authorClip } from './author.mjs';
import { BLINK, BROW_FLASHES, EXPRESSIONS, MICRO, PAIRS, RUNTIME } from './expressions.mjs';
import { packToGlb } from './glb.mjs';
import { TEACHER_EMOTIONS, loadSpecs } from './library.mjs';
import { planPacks } from './packs.mjs';

const FPS = 10;
const round = (x) => Math.round(x * 1000) / 1000;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function arkitNames() {
  const bs = JSON.parse(readFileSync(join(modelsOut, 'teacher', 'blendshapes.json'), 'utf8'));
  return new Set(bs.meshes.SK_MECHANICGIRL_HEAD);
}

// Expand shared names (browDown -> browDownLeft + browDownRight) and merge two weight maps.
export function expand(weights, valid) {
  const out = {};
  for (const [k, v] of Object.entries(weights)) {
    const names = PAIRS.includes(k) ? [`${k}Left`, `${k}Right`] : [k];
    for (const n of names) {
      if (!valid.has(n)) throw new Error(`${n} is not an ARKit blendshape on the teacher head`);
      out[n] = (out[n] ?? 0) + v;
    }
  }
  return out;
}

export function buildClip(expression, variant, def, valid) {
  const scale = variant.scale ?? 1;
  // The variant scales the expression, then adds its own absolute offsets on top.
  const weights = {};
  for (const [k, v] of Object.entries(expand(def.base, valid))) weights[k] = v * scale;
  for (const [k, v] of Object.entries(expand(variant.add ?? {}, valid))) weights[k] = (weights[k] ?? 0) + v;
  for (const k of Object.keys(weights)) weights[k] = clamp01(weights[k]);
  const name = `${expression}_${variant.id}`;
  const rand = rng(name);
  const n = Math.round(variant.duration * FPS) + 1;
  const times = Array.from({ length: n }, (_, i) => round(Math.min(variant.duration, i / FPS)));
  times[n - 1] = variant.duration;
  const tracks = {};
  const channels = new Set([...Object.keys(weights), ...Object.keys(MICRO)]);
  for (const ch of channels) {
    const base = weights[ch] ?? 0;
    const amp = (MICRO[ch] ?? 0) * (variant.micro ?? 1) * (base > 0 || ch.startsWith('brow') ? 1 : 0.5);
    if (!base && !amp) continue;
    // Whole cycles per clip make the drift loop without a seam.
    const cycles = 1 + Math.floor(rand() * 3); const phase = rand() * Math.PI * 2;
    const second = 2 + Math.floor(rand() * 3); const phase2 = rand() * Math.PI * 2;
    const values = times.map((t, i) => {
      const x = (t / variant.duration) * Math.PI * 2;
      const drift = i === n - 1 ? Math.sin(phase) * 0.7 + Math.sin(phase2) * 0.3 : Math.sin(cycles * x + phase) * 0.7 + Math.sin(second * x + phase2) * 0.3;
      return round(clamp01(base + (base > 0 ? amp * drift : Math.max(0, amp * drift))));
    });
    values[n - 1] = values[0];
    tracks[ch] = { times, values };
  }
  return { name, expression, variant: variant.id, duration: variant.duration, loop: true, additive: false, fps: FPS, tracks: thin(tracks) };
}

// Drop keys that linear interpolation reproduces within 0.004. Keeps first and last.
export function thin(tracks, tol = 0.004) {
  const out = {};
  for (const [ch, { times, values }] of Object.entries(tracks)) {
    const keep = [0]; let anchor = 0;
    for (let i = 2; i < times.length; i++) {
      let ok = true;
      for (let j = anchor + 1; j < i && ok; j++) {
        const k = (times[j] - times[anchor]) / (times[i] - times[anchor]);
        if (Math.abs(values[anchor] + (values[i] - values[anchor]) * k - values[j]) > tol) ok = false;
      }
      if (!ok) { keep.push(i - 1); anchor = i - 1; }
    }
    keep.push(times.length - 1);
    out[ch] = { times: keep.map((i) => times[i]), values: keep.map((i) => values[i]) };
  }
  return out;
}

export function buildBlink() {
  const { duration: d, closeAt, openAt } = BLINK;
  const t = [0, closeAt, openAt, d]; const v = [0, 1, 1, 0];
  return { name: 'blink', expression: 'blink', variant: 'blink', duration: d, loop: false, additive: true, fps: 60, tracks: { eyeBlinkLeft: { times: t, values: v }, eyeBlinkRight: { times: t, values: v } } };
}

export function buildBrowFlash(kind, weights, valid, duration = RUNTIME.browFlash.durationSeconds) {
  const tracks = {};
  for (const [ch, w] of Object.entries(expand(weights, valid))) tracks[ch] = { times: [0, 0.07, 0.16, duration], values: [0, w, w * 0.55, 0] };
  return { name: `brow_flash_${kind}`, expression: 'brow_flash', variant: kind, duration, loop: false, additive: true, fps: 60, tracks };
}

// Hand tuned baseline: blink, brow flashes and one small set of expressions per emotion. One file, loaded first,
// so the face works before any pack arrives and when a pack fails to load.
export function buildBase(valid) {
  const clips = [];
  for (const [expression, def] of Object.entries(EXPRESSIONS)) for (const variant of def.variants) clips.push(buildClip(expression, variant, def, valid));
  clips.push(buildBlink());
  for (const [kind, w] of Object.entries(BROW_FLASHES)) clips.push(buildBrowFlash(kind, w, valid));
  return clips;
}

const apexOf = (clip) => {
  let best = 0; let bestSum = -1;
  clip.times.forEach((_, i) => {
    const sum = Object.values(clip.channels).reduce((s, a) => s + a[i], 0);
    if (sum > bestSum) { bestSum = sum; best = i; }
  });
  return clip.times[best];
};

export async function buildLibrary(valid) {
  const targets = [...valid].sort();
  const specs = loadSpecs();
  const authored = specs.map((s) => ({ spec: s, clip: authorClip(s, targets) }));
  const plan = planPacks(specs);
  const packs = [];
  for (const p of plan) {
    const members = p.names.map((n) => authored.find((a) => a.spec.name === n));
    const bytes = await packToGlb(members.map((m) => m.clip), targets, { id: p.id, core: p.core });
    packs.push({ ...p, bytes });
  }
  return { targets, authored, packs };
}

async function main() {
  const valid = arkitNames();
  mkdirSync(animOut, { recursive: true });
  const base = buildBase(valid);
  const { authored, packs } = await buildLibrary(valid);
  // A re-run should not leave files of an older layout behind.
  const keep = new Set(['face_manifest.json', 'face_base.json', ...packs.map((p) => p.file)]);
  for (const f of readdirSync(animOut)) if (/^face_.*\.(json|glb)$/.test(f) && !keep.has(f)) rmSync(join(animOut, f));
  writeFileSync(join(animOut, 'face_base.json'), JSON.stringify({ clips: base }) + '\n');
  for (const p of packs) writeFileSync(join(animOut, p.file), p.bytes);
  const packOf = new Map(packs.flatMap((p) => p.names.map((n) => [n, p])));
  const manifest = {
    blendshapeSource: 'web/public/models/teacher/blendshapes.json',
    expressions: TEACHER_EMOTIONS,
    base: {
      file: 'face_base.json',
      clips: base.map((c) => ({ name: c.name, expression: c.expression, duration: c.duration, loop: c.loop, additive: c.additive })),
    },
    packs: packs.map((p) => ({ id: p.id, file: p.file, core: p.core, bytes: p.bytes.length, clips: p.names.length, teacherEmotions: p.teacherEmotions })),
    totalPackBytes: packs.reduce((s, p) => s + p.bytes.length, 0),
    clips: authored.map(({ spec, clip }) => ({
      name: spec.name,
      // `expression` is the field the web picker filters on, it carries the teacher emotion.
      expression: spec.teacherEmotion,
      emotion: spec.emotion,
      teacherEmotion: spec.teacherEmotion,
      kind: spec.kind,
      phase: spec.phase,
      description: spec.description,
      keywords: spec.keywords,
      duration: spec.duration,
      apex: apexOf(clip),
      loop: clip.loop,
      additive: false,
      pack: packOf.get(spec.name).file,
      source: 'procedural, authored in tools/face',
      license: 'own work (explainGPT)',
    })),
    runtime: RUNTIME,
  };
  writeFileSync(join(animOut, 'face_manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
  console.log(`${authored.length} library clips in ${packs.length} packs (${kb(manifest.totalPackBytes)}), ${base.length} base clips`);
  for (const p of manifest.packs) console.log(`  ${p.file.padEnd(48)} ${String(p.clips).padStart(3)} clips ${kb(p.bytes).padStart(8)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
