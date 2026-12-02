// Builds one face clip from a library entry: recipe apex pose, per-subject variation, phase envelope,
// special dynamics (laugh pulses, sobs, heaves, yawns, speech) and micro motion. Output is dense, 30 fps, ARKit weights.
import { rng } from '../equipment/kit.mjs';
import { ASYMMETRIC, groupOf, poseFromAUs, reconcile, sides } from './au.mjs';
import { nuanceFor } from './library.mjs';
import { bump, clamp01, periodic, rise, smooth, speechDeltas, syllables } from './motion.mjs';
import { GROUP_LAG, GROUP_SPEED, RECIPES } from './recipes.mjs';

export const FPS = 30;

const pair = () => [0, 0];
const add = (cur, au, v, l = 1, r = 1) => { const c = (cur[au] ??= pair()); c[0] += v * l; c[1] += v * r; };
const scaleAU = (cur, au, k) => { if (cur[au]) { cur[au][0] *= k; cur[au][1] *= k; } };

export function frameTimes(duration) {
  const n = Math.round(duration * FPS) + 1;
  const times = Array.from({ length: n }, (_, i) => Math.round((i / FPS) * 1e4) / 1e4);
  times[n - 1] = duration;
  return times;
}

/** Style numbers that make two subjects with the same label look different. All come from the clip name. */
function styleFor(spec, nuance, rand) {
  const sign = rand() < 0.5 ? 1 : -1;
  return {
    scale: spec.intensity * nuance.scale * (0.84 + rand() * 0.34),
    asym: sign * (0.05 + rand() * 0.22) + nuance.asym * (spec.side || sign) * 0.5,
    micro: 0.6 + rand() * 0.9,
    lagJitter: (rand() - 0.5) * 0.06,
    side: spec.side || sign,
    unitJitter: () => 0.84 + rand() * 0.32,
  };
}

function baseAUs(spec, recipe, nuance, style) {
  const out = {};
  for (const [au, v] of Object.entries(recipe.aus)) {
    let [l, r] = sides(v);
    // For one-sided recipes the first number belongs to the dominant side.
    if (recipe.lopsided && style.side < 0 && Array.isArray(v)) [l, r] = [r, l];
    const j = style.unitJitter();
    l *= style.scale * j;
    r *= style.scale * j;
    if (ASYMMETRIC.includes(au) && !Array.isArray(v)) {
      l *= 1 + style.asym;
      r *= 1 - style.asym;
    }
    out[au] = [l, r];
  }
  const open = ['laugh', 'surprised', 'terrified', 'fear', 'crying', 'pain', 'angry'].includes(spec.archetype);
  const k = style.scale;
  const sideL = style.side > 0 ? 1 : 0.35;
  const sideR = style.side > 0 ? 0.35 : 1;
  add(out, 'eyesClosed', nuance.lidDroop);
  const warmShare = ['sad', 'worry', 'angry', 'fear', 'pain', 'disgust', 'terrified'].includes(spec.archetype) ? 0.35 : 1;
  add(out, 'smile', nuance.warm * warmShare * k);
  add(out, 'cheekRaise', nuance.warm * 0.7 * warmShare * k);
  add(out, 'lookDown', nuance.gazeDown);
  add(out, style.side > 0 ? 'lookLeft' : 'lookRight', nuance.gazeSide);
  if (!open) add(out, 'lipPress', nuance.press);
  add(out, 'browLower', nuance.tense * k);
  add(out, 'lidTight', nuance.tense * 0.6 * k);
  add(out, 'lidRaise', nuance.lift);
  add(out, 'browOuter', nuance.lift * 0.6);
  if (nuance.smirk) {
    add(out, 'smile', nuance.smirk * k, sideL, sideR);
    add(out, 'dimple', nuance.smirk * 0.6 * k, sideL, sideR);
  }
  for (const v of Object.values(out)) { v[0] = Math.min(1.1, Math.max(0, v[0])); v[1] = Math.min(1.1, Math.max(0, v[1])); }
  return out;
}

function envelopeFor(spec, recipe, nuance, rand) {
  const D = spec.duration;
  const attack = recipe.attack * nuance.slow * (0.88 + rand() * 0.26);
  const arc = (frac) => ({ att: Math.min(Math.max(attack, 0.2 * D), 0.42 * D), relStart: D * frac, relLen: D * (1 - frac), residual: 0.02 });
  switch (spec.phase) {
    case 'k1': return { att: D * (0.74 + rand() * 0.1), relStart: null };
    case 'k2': case 'hold': return { att: 0, relStart: null, loop: true };
    case 'k3': return { att: 0, relStart: D * (0.06 + rand() * 0.08), relLen: D * 0.84, residual: 0.03 + rand() * 0.14 };
    case 'proc': return { ...arc(0.7 + rand() * 0.1), residual: 0.05 };
    case 'speech': return { att: Math.min(attack, 0.5), relStart: D - 0.55, relLen: 0.55, residual: 0.1 };
    default: return arc(0.58 + rand() * 0.12);
  }
}

function makeEnv(cfg, recipe, style) {
  return (t, group) => {
    const lag = cfg.att > 0 || cfg.relStart ? Math.max(0, Math.min(0.14, (cfg.att || 0.4) * GROUP_LAG[group]) + style.lagJitter) : 0;
    const on = cfg.att > 0 ? rise((t - lag) / (cfg.att * GROUP_SPEED[group]), recipe.back ?? 0) : 1;
    const off = cfg.relStart == null ? 1 : 1 - (1 - (cfg.residual ?? 0)) * smooth((t - lag - cfg.relStart) / cfg.relLen);
    return on * off;
  };
}

/** Time dependent additions for special clips. Each mod edits the unit values of one frame. */
function modsFor(spec, rand, style, env) {
  const D = spec.duration;
  const d = spec.description.toLowerCase();
  const loop = spec.phase === 'hold' || spec.phase === 'k2';
  const g = (t) => env(t, 'brow');
  const whole = (hz) => Math.max(1, Math.round(hz * D)) / D;
  const mods = [];
  const L = style.side > 0 ? 1 : 0.35;
  const R = style.side > 0 ? 0.35 : 1;
  const phase = () => rand() * Math.PI * 2;

  if (spec.archetype === 'laugh' && spec.phase !== 'speech') {
    const f = whole(4.4 + rand() * 1.4);
    const ph = phase();
    const decay = loop ? () => 1 : (t) => 0.55 + 0.45 * Math.cos((Math.PI * t) / (2 * D));
    mods.push((t, cur) => {
      const p = Math.max(0, Math.sin(2 * Math.PI * f * t + ph)) ** 1.4 * g(t) * decay(t);
      add(cur, 'jawDrop', 0.3 * p - 0.08 * g(t));
      add(cur, 'lowerLipDown', 0.12 * p);
      add(cur, 'cheekRaise', 0.12 * p);
      add(cur, 'lidTight', 0.1 * p);
      add(cur, 'smile', 0.06 * p);
      add(cur, 'browOuter', 0.06 * p);
    });
  }

  if (spec.phase === 'speech') {
    // Ha-ha bursts at the start and end, talking in between, and a laugh underlay that keeps the cheeks and eyes smiling.
    const burst1 = [0.2, 0.2 + 0.7 + rand() * 0.3];
    const talkFrom = burst1[1] + 0.12;
    const burst2 = [D - 0.95 - rand() * 0.2, D - 0.45];
    const talk = syllables(rand, talkFrom, burst2[0] - 0.1);
    const f = 4.6 + rand() * 1.2;
    const ph = phase();
    const inBurst = (t) => smooth((t - burst1[0]) / 0.1) * (1 - smooth((t - burst1[1]) / 0.12)) + smooth((t - burst2[0]) / 0.1) * (1 - smooth((t - burst2[1]) / 0.12));
    mods.push((t, cur) => {
      const b = inBurst(t);
      const p = Math.max(0, Math.sin(2 * Math.PI * f * t + ph)) ** 1.3;
      add(cur, 'jawDrop', 0.36 * p * b);
      add(cur, 'lowerLipDown', 0.14 * p * b);
      add(cur, 'cheekRaise', 0.12 * p * b + 0.15 * b);
      add(cur, 'lidTight', 0.1 * b);
      add(cur, 'smile', 0.08 * b);
      // The smile keeps going while words are said, but it narrows so the lips can shape syllables.
      const speak = Math.max(0, 1 - b) * smooth((t - talkFrom + 0.05) / 0.1) * (1 - smooth((t - burst2[0] + 0.1) / 0.1));
      scaleAU(cur, 'smile', 1 - 0.25 * speak);
      scaleAU(cur, 'jawDrop', 1 - 0.8 * speak);
      scaleAU(cur, 'lowerLipDown', 1 - 0.8 * speak);
      scaleAU(cur, 'upperLipRaise', 1 - 0.7 * speak);
      for (const [au, v] of Object.entries(speechDeltas(talk, t))) add(cur, au, v * speak * 0.9);
      // A small laugh hiccup on a few words.
      add(cur, 'jawDrop', 0.1 * p * speak * bump(t, talkFrom + (burst2[0] - talkFrom) * 0.5, 0.5));
    });
  }

  if (/wail/.test(d)) {
    const f = whole(1.2 + rand() * 0.5);
    const ph = phase();
    const q = whole(6 + rand() * 1.5);
    mods.push((t, cur) => {
      const p = (0.5 + 0.5 * Math.sin(2 * Math.PI * f * t + ph)) ** 1.5 * g(t);
      add(cur, 'jawDrop', 0.22 * p);
      add(cur, 'lipStretch', 0.15 * p);
      add(cur, 'eyesClosed', 0.12 * p);
      add(cur, 'browInner', 0.1 * p);
      add(cur, 'chinRaise', 0.1 * g(t) * Math.sin(2 * Math.PI * q * t) ** 2);
    });
  }

  if (/gagging/.test(d)) {
    const n = 2 + Math.floor(rand() * 2);
    const at = Array.from({ length: n }, (_, i) => D * (0.3 + (0.45 * (i + rand() * 0.5)) / n));
    mods.push((t, cur) => {
      const b = at.reduce((s, c) => Math.max(s, bump(t, c, 0.14)), 0) * g(t);
      add(cur, 'jawDrop', 0.45 * b);
      add(cur, 'tongue', 0.5 * b);
      add(cur, 'noseWrinkle', 0.2 * b);
      add(cur, 'lidTight', 0.2 * b);
      add(cur, 'eyesClosed', 0.3 * b);
      add(cur, 'lipStretch', 0.2 * b);
    });
  }

  if (/screaming/.test(d)) {
    const f = 8 + rand() * 2;
    mods.push((t, cur) => {
      const v = Math.sin(2 * Math.PI * f * t) * g(t);
      add(cur, 'jawDrop', 0.04 * v - 0.05 * g(t));
      add(cur, 'lipStretch', 0.06 * v);
      add(cur, 'lowerLipDown', 0.04 * v);
    });
  }

  if (/yawn/.test(d)) {
    const c = D * (0.46 + rand() * 0.06);
    mods.push((t, cur) => {
      const wide = bump(t, c, D * 0.2) * g(t);
      const eyes = bump(t, c + 0.1, D * 0.27) * g(t);
      add(cur, 'jawDrop', 0.92 * wide);
      add(cur, 'eyesClosed', 0.7 * eyes);
      add(cur, 'lidTight', 0.25 * eyes);
      add(cur, 'lipStretch', 0.28 * wide);
      add(cur, 'browInner', 0.3 * eyes);
      add(cur, 'noseWrinkle', 0.28 * eyes);
      add(cur, 'tongue', 0.1 * wide);
      add(cur, 'lookDown', 0.1 * eyes);
    });
  }

  if (/ooh realization/.test(d)) {
    // The face opens in surprise, then the realization lands and a smile spreads while the brows come down a little.
    mods.push((t, cur) => {
      const s = smooth((t - D * 0.42) / (D * 0.22)) * g(t);
      add(cur, 'smile', 0.55 * s);
      add(cur, 'cheekRaise', 0.38 * s);
      add(cur, 'funnel', 0.3 * g(t) * (1 - s));
      scaleAU(cur, 'browOuter', 1 - 0.35 * s);
      scaleAU(cur, 'lidRaise', 1 - 0.4 * s);
      scaleAU(cur, 'jawDrop', 1 - 0.5 * s);
    });
  }

  if (/scratching/.test(d)) {
    const f = whole(2 + rand() * 0.6);
    mods.push((t, cur) => {
      const p = 0.5 + 0.5 * Math.sin(2 * Math.PI * f * t);
      add(cur, 'pucker', 0.14 * g(t));
      add(cur, 'browInner', 0.12 * p * g(t));
      add(cur, 'lookUp', 0.18 * g(t));
      add(cur, style.side > 0 ? 'lookLeft' : 'lookRight', 0.2 * g(t));
      add(cur, 'lipCornerDown', 0.08 * p * g(t), L, R);
    });
  }

  if (/half-lidded/.test(d)) {
    mods.push((t, cur) => {
      add(cur, 'eyesClosed', 0.34 * g(t));
      add(cur, 'lidRaise', -0.2 * g(t));
      add(cur, 'lipCornerDown', 0.2 * g(t), L, R);
      add(cur, 'browOuter', 0.25 * g(t), L, R);
    });
  }

  if (/jaw-shift/.test(d)) mods.push((t, cur) => add(cur, style.side > 0 ? 'jawLeft' : 'jawRight', 0.42 * g(t)));

  if (/arch/.test(d)) {
    mods.push((t, cur) => {
      add(cur, 'browOuter', 0.28 * g(t), L, R * 0.2);
      add(cur, 'browInner', 0.1 * g(t));
      add(cur, 'lidTight', 0.12 * g(t), R, L);
    });
  }

  if (/sneer/.test(d)) {
    mods.push((t, cur) => {
      add(cur, 'upperLipRaise', 0.5 * g(t), L, R * 0.1);
      add(cur, 'noseWrinkle', 0.3 * g(t), L, R * 0.1);
      add(cur, 'smile', 0.1 * g(t), L, 0);
    });
  }

  if (/revulsion/.test(d)) mods.push((t, cur) => { add(cur, 'noseWrinkle', 0.18 * g(t)); add(cur, 'upperLipRaise', 0.12 * g(t)); });

  if (/tightly shut|wince/.test(d)) mods.push((t, cur) => { add(cur, 'eyesClosed', 0.4 * g(t)); add(cur, 'lidTight', 0.12 * g(t)); });

  if (/gritted/.test(d)) {
    mods.push((t, cur) => {
      add(cur, 'upperLipRaise', 0.35 * g(t));
      add(cur, 'lowerLipDown', 0.3 * g(t));
      add(cur, 'lipStretch', 0.28 * g(t));
      add(cur, 'cheekRaise', 0.2 * g(t));
      scaleAU(cur, 'jawDrop', 1 - 0.7 * g(t));
    });
  }

  if (/ache|enduring/.test(d)) {
    const f = whole(0.35 + rand() * 0.2);
    const ph = phase();
    mods.push((t, cur) => {
      const w = 0.5 + 0.5 * Math.sin(2 * Math.PI * f * t + ph);
      add(cur, 'browInner', 0.18 * w * g(t));
      add(cur, 'lipCornerDown', 0.14 * w * g(t));
      add(cur, 'eyesClosed', 0.22 * g(t));
      add(cur, 'lookDown', 0.15 * g(t));
      scaleAU(cur, 'lidTight', 1 - 0.3 * (1 - w));
    });
  }

  if (/spasm/.test(d)) {
    const n = 3 + Math.floor(rand() * 2);
    const at = Array.from({ length: n }, (_, i) => D * (0.22 + (0.55 * (i + rand() * 0.6)) / n));
    mods.push((t, cur) => {
      const s = at.reduce((m, c) => Math.max(m, bump(t, c, 0.07)), 0) * g(t);
      add(cur, 'lidTight', 0.3 * s, L, R * 0.3);
      add(cur, 'eyesClosed', 0.3 * s, L, R * 0.3);
      add(cur, 'noseWrinkle', 0.25 * s, L, R * 0.3);
      add(cur, 'lipStretch', 0.2 * s, L, R * 0.4);
      add(cur, style.side > 0 ? 'jawLeft' : 'jawRight', 0.2 * s);
    });
  }

  if (['pain', 'crying', 'fear', 'terrified'].includes(spec.archetype)) {
    const f = whole(7.5 + rand() * 2.5);
    const ph = phase();
    const amp = spec.archetype === 'pain' || spec.archetype === 'crying' ? 0.035 : 0.022;
    mods.push((t, cur) => {
      const v = Math.sin(2 * Math.PI * f * t + ph) * g(t) * amp;
      add(cur, 'lipStretch', v);
      add(cur, 'lidTight', v * 0.8);
      add(cur, 'chinRaise', v * 1.2);
      add(cur, 'browInner', v * 0.6);
    });
  }

  if (spec.archetype === 'sleepy' || spec.archetype === 'bored') {
    // One slow heavy lid droop and recovery, the way tired eyes sag.
    const c = D * (0.35 + rand() * 0.35);
    mods.push((t, cur) => {
      const s = bump(t, c, 0.28) * g(t);
      add(cur, 'eyesClosed', 0.38 * s);
      add(cur, 'lookDown', 0.1 * s);
      add(cur, 'browInner', 0.06 * s);
    });
  }

  return mods;
}

/** One brow flick or two: the quick small movements that keep a held face from looking like a mask. */
function flicksFor(spec, rand) {
  const D = spec.duration;
  if (D < 1.6) return [];
  const calmFace = ['angry', 'fear', 'terrified', 'pain'].includes(spec.archetype);
  const n = D > 3 ? 2 : 1;
  const names = ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight'];
  return Array.from({ length: n }, () => ({ ch: names[Math.floor(rand() * 3)], c: D * (0.28 + rand() * 0.44), w: 0.06 + rand() * 0.04, amp: (0.05 + rand() * 0.07) * (calmFace ? 0.5 : 1) }));
}

const NOISE_SENS = { brow: 1.2, mouth: 0.9, eye: 0.6, jaw: 0.4 };
const sensOf = (ch) => (/^brow/.test(ch) ? NOISE_SENS.brow : /^eye/.test(ch) ? NOISE_SENS.eye : /^(jaw|tongue|mouthFunnel|mouthPucker|mouthClose)/.test(ch) ? NOISE_SENS.jaw : NOISE_SENS.mouth);

export function authorClip(spec, validChannels) {
  const rand = rng(spec.name);
  const D = spec.duration;
  const recipe = RECIPES[spec.archetype];
  if (!recipe) throw new Error(`${spec.name}: no recipe for ${spec.archetype}`);
  const nuance = nuanceFor(spec.description);
  const style = styleFor(spec, nuance, rand);
  const base = baseAUs(spec, recipe, nuance, style);
  const cfg = envelopeFor(spec, recipe, nuance, rand);
  const env = makeEnv(cfg, recipe, style);
  const loop = spec.phase === 'hold' || spec.phase === 'k2';
  const mods = modsFor(spec, rand, style, env);
  const swell = periodic(rand, D, { count: 2, fmin: 0.3, fmax: 0.9 });
  const times = frameTimes(D);
  const fade = nuance.fade;

  const frames = times.map((t) => {
    const cur = {};
    const arrow = 1 - fade * smooth(t / D);
    for (const [au, v] of Object.entries(base)) {
      const e = env(t, groupOf(au)) * arrow * (loop ? 1 + 0.06 * swell(t) : 1);
      cur[au] = [v[0] * e, v[1] * e];
    }
    for (const m of mods) m(t, cur);
    const aus = {};
    for (const [au, v] of Object.entries(cur)) aus[au] = [Math.min(1.1, Math.max(0, v[0])), Math.min(1.1, Math.max(0, v[1]))];
    return reconcile(poseFromAUs(aus));
  });

  // Micro motion only on channels the expression actually uses, and only while they are engaged.
  const peak = {};
  for (const f of frames) for (const [k, v] of Object.entries(f)) peak[k] = Math.max(peak[k] ?? 0, v);
  const noise = {};
  for (const [ch, p] of Object.entries(peak)) {
    if (p < 0.05 || ch === 'tongueOut') continue;
    noise[ch] = { n: periodic(rand, D, { count: 2, fmin: 0.5, fmax: 1.5 }), a: (0.01 + 0.07 * p) * style.micro * sensOf(ch) };
  }
  const flicks = flicksFor(spec, rand);
  const channels = {};
  for (const ch of validChannels) channels[ch] = new Array(times.length).fill(0);
  frames.forEach((f, i) => {
    const t = times[i];
    const out = { ...f };
    for (const [ch, { n, a }] of Object.entries(noise)) out[ch] = (out[ch] ?? 0) + a * n(t) * clamp01((out[ch] ?? 0) / 0.12);
    for (const fl of flicks) out[fl.ch] = (out[fl.ch] ?? 0) + fl.amp * bump(t, fl.c, fl.w) * env(t, 'brow');
    for (const [ch, v] of Object.entries(out)) {
      if (!(ch in channels)) throw new Error(`${spec.name}: ${ch} is not an ARKit blendshape on the teacher head`);
      channels[ch][i] = Math.round(clamp01(v) * 1e4) / 1e4;
    }
  });
  if (loop) for (const arr of Object.values(channels)) arr[arr.length - 1] = arr[0];
  return { name: spec.name, duration: D, loop, fps: FPS, times, channels };
}
