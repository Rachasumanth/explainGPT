// Procedural face expression clips: web/public/anim/face_*.json + face_manifest.json
// Usage: node tools/face/generate.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rng } from '../equipment/kit.mjs';
import { animOut, modelsOut } from '../lib/paths.mjs';
import { BLINK, BROW_FLASHES, EXPRESSIONS, MICRO, PAIRS, RUNTIME } from './expressions.mjs';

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

function main() {
  const valid = arkitNames();
  mkdirSync(animOut, { recursive: true });
  const clips = [];
  for (const [expression, def] of Object.entries(EXPRESSIONS)) for (const variant of def.variants) clips.push(buildClip(expression, variant, def, valid));
  clips.push(buildBlink());
  for (const [kind, w] of Object.entries(BROW_FLASHES)) clips.push(buildBrowFlash(kind, w, valid));
  const manifest = {
    blendshapeSource: 'web/public/models/teacher/blendshapes.json',
    expressions: Object.keys(EXPRESSIONS),
    clips: clips.map((c) => ({ name: c.name, expression: c.expression, variant: c.variant, duration: c.duration, loop: c.loop, additive: c.additive, file: `face_${c.name}.json`, channels: Object.keys(c.tracks).length })),
    runtime: RUNTIME,
  };
  for (const c of clips) writeFileSync(join(animOut, `face_${c.name}.json`), JSON.stringify(c) + '\n');
  writeFileSync(join(animOut, 'face_manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${clips.length} face clips (${Object.keys(EXPRESSIONS).length} expressions)`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
