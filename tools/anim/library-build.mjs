import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { authorClip } from './author.mjs';
import { GESTURES } from './gestures.mjs';
import { LIB_GESTURES } from './library-gestures.mjs';
import { PACKS } from './packs.mjs';
import { closeLoop, retargetClip } from './retarget.mjs';
import { clipDuration } from './skeleton.mjs';
import { analyze, pickWindow } from './windows.mjs';
import { fetchSubjectIndex } from '../lib/cmu.mjs';
import { repoRoot } from '../lib/paths.mjs';

export const libraryPath = join(repoRoot, '.kiro', 'specs', 'teacher-animation', 'clip-library.json');
export const loadLibrary = () => JSON.parse(readFileSync(libraryPath, 'utf8')).body;

const IDLE = { pack: 'ual1', src: 'Idle_Loop' };
const r2 = (v) => Math.round(v * 100) / 100;

// Which part of a source clip a library clip uses. A source that is a little short is slowed down (down to 0.87x),
// one that is much shorter is looped.
function fitWindow(info, L, recipe) {
  let speed = recipe.speed ?? 1;
  let W = L * speed;
  let wrap = false;
  if (W > info.dur + 1e-6) {
    const s = info.dur / L;
    if (s >= 0.87) { speed = s; W = info.dur; } else { wrap = true; speed = 1; W = info.dur; }
  }
  const t0 = wrap ? 0 : pickWindow(info, W, recipe.at, recipe.rank ?? 0);
  return { t0, t1: t0 + W, speed, wrap };
}

const stamp = (t0, t1) => `${t0.toFixed(1)}-${t1.toFixed(1)} s`;

async function fromMocap(lib, recipe, env) {
  const src = env.hub[recipe.kind](recipe.id);
  const info = analyze(src.ctx, src.anim);
  const w = fitWindow(info, lib.duration, recipe);
  const clip = retargetClip(src.ctx, src.anim, { t0: w.t0, t1: w.t1, speed: w.speed, duration: lib.duration, wrap: w.wrap, mirror: !!recipe.mirror, fps: 30 });
  if (recipe.loop || w.wrap) closeLoop(clip);
  let what = src.what;
  if (recipe.kind === 'cmu') {
    const [s, t] = recipe.id.split('_').map(Number);
    const d = (await fetchSubjectIndex(s)).trials.find((x) => x.trial === t)?.description;
    what = `subject ${s} trial ${t}${d ? ` ("${d}")` : ''}`;
  }
  const source = `${src.label}, ${what}, ${w.wrap ? 'looped' : stamp(w.t0, w.t1)}, retargeted${recipe.mirror ? ', mirrored' : ''}${Math.abs(w.speed - 1) > 0.01 ? `, x${w.speed.toFixed(2)} speed` : ''}`;
  return { clip, source, license: src.license };
}

async function fromPack(lib, recipe, env) {
  const src = env.SOURCES[recipe.pack];
  const anim = (await env.getDoc(recipe.pack)).getRoot().listAnimations().find((a) => a.getName() === recipe.clip);
  if (!anim) throw new Error(`${lib.name}: no clip ${recipe.clip} in ${recipe.pack}`);
  const ctx = env.ctxs[src.rig];
  const info = analyze(ctx, anim);
  const w = fitWindow(info, lib.duration, recipe);
  const clip = retargetClip(ctx, anim, { t0: w.t0, t1: w.t1, speed: w.speed, duration: lib.duration, wrap: w.wrap, mirror: !!recipe.mirror, neutralLegs: !!recipe.neutralLegs, fps: 30 });
  if (recipe.loop || w.wrap) closeLoop(clip);
  const meta = PACKS.find((p) => p.id === src.pack);
  return { clip, source: `${src.label} (${meta.author}), clip "${recipe.clip}", ${w.wrap ? 'looped' : stamp(w.t0, w.t1)}${recipe.mirror ? ', mirrored' : ''}${Math.abs(w.speed - 1) > 0.01 ? `, x${w.speed.toFixed(2)} speed` : ''}`, license: meta.license };
}

async function fromAuthor(lib, recipe, env, spec) {
  const base = recipe.base ?? IDLE;
  const full = { name: lib.name, duration: lib.duration, loop: !!recipe.loop, mirror: spec.mirror, base: { pack: base.pack, src: base.src, speed: base.speed }, neutralLegs: base.neutralLegs, ...spec.rest };
  const { clip, source } = await authorClip(full, env);
  return { clip, source, license: 'own work (explainGPT)' };
}

// Earlier authored gestures stretched over the clip length.
function stretched(lib, recipe) {
  const orig = GESTURES.find((g) => g.name === recipe.from);
  if (!orig) throw new Error(`${lib.name}: no gesture ${recipe.from}`);
  const k = lib.duration / orig.duration;
  const keys = orig.keys.map((key) => ({ ...key, t: key.t * k }));
  return { mirror: !!orig.mirror !== !!recipe.mirror, rest: { keys, ...(orig.lean ? { lean: orig.lean } : {}), ...(orig.legs ? { legs: orig.legs } : {}), ...(orig.blendTo ? { blendTo: orig.blendTo } : {}) } };
}

export async function buildLibraryClip(lib, recipe, env) {
  let built;
  if (recipe.kind === 'bandai' || recipe.kind === 'cmu') built = await fromMocap(lib, recipe, env);
  else if (recipe.kind === 'pack') built = await fromPack(lib, recipe, env);
  else if (recipe.kind === 'author') {
    const gen = LIB_GESTURES[recipe.key];
    if (!gen) throw new Error(`${lib.name}: no library gesture ${recipe.key}`);
    built = await fromAuthor(lib, recipe, env, { mirror: !!recipe.mirror, rest: gen(lib.duration) });
  } else if (recipe.kind === 'gesture') {
    const s = stretched(lib, recipe);
    built = await fromAuthor(lib, { ...recipe, base: recipe.base }, env, s);
  } else throw new Error(`${lib.name}: unknown recipe kind ${recipe.kind}`);
  if (Math.abs(built.clip.duration - lib.duration) > 0.15 * lib.duration) throw new Error(`${lib.name}: duration ${built.clip.duration} is more than 15% off ${lib.duration}`);
  return built;
}

export { clipDuration, r2 };
