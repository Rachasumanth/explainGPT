import { sampleAnimation, worldPose, clipDuration } from './skeleton.mjs';

// Per-clip activity of a source animation, sampled at 10 Hz: pelvis height and how fast the hands, feet and head move.
// Used to choose which part of a long capture a library clip should take.
export function analyze(ctx, anim, rate = 10) {
  const dur = clipDuration(anim);
  const n = Math.max(2, Math.floor(dur * rate) + 1);
  const byTgt = Object.fromEntries(Object.entries(ctx.map).map(([s, t]) => [t, s]));
  const joints = ['hand_l', 'hand_r', 'foot_l', 'foot_r', 'head'].map((t) => byTgt[t]).filter(Boolean);
  let prev = null;
  const height = []; const energy = [];
  for (let i = 0; i < n; i++) {
    const w = worldPose(ctx.srcSkel, sampleAnimation(anim, Math.min(dur, i / rate)));
    const pts = joints.map((j) => w.get(j).p.clone());
    height.push(w.get(ctx.srcPelvis).p.y);
    energy.push(prev ? pts.reduce((s, p, k) => s + p.distanceTo(prev[k]), 0) * rate : 0);
    prev = pts;
  }
  return { dur, rate, height, energy };
}

const prefix = (a) => { const out = [0]; for (const v of a) out.push(out[out.length - 1] + v); return out; };

// Start time of a window of `w` seconds, chosen by `at`: seconds, 'start', 'end', 'jump', 'active' or 'calm'.
// `rank` takes the next best window that does not overlap the better ones.
export function pickWindow(info, w, at = 'start', rank = 0) {
  const { dur, rate, height, energy } = info;
  const max = Math.max(0, dur - w);
  if (typeof at === 'number') return Math.min(max, Math.max(0, at));
  if (at === 'start') return 0;
  if (at === 'end') return max;
  const k = Math.max(1, Math.round(w * rate));
  if (at === 'jump') {
    const base = [...height].sort((a, b) => a - b)[Math.floor(height.length / 2)];
    let best = 0;
    height.forEach((h, i) => { if (h - base > height[best] - base) best = i; });
    return Math.min(max, Math.max(0, best / rate - 0.55 * w));
  }
  const cum = prefix(energy);
  const cands = [];
  for (let i = 0; i + k <= energy.length; i++) cands.push({ i, score: cum[i + k] - cum[i] });
  cands.sort((a, b) => (at === 'calm' ? a.score - b.score : b.score - a.score));
  const chosen = [];
  for (const c of cands) {
    if (chosen.every((o) => Math.abs(o.i - c.i) >= k)) chosen.push(c);
    if (chosen.length > rank) break;
  }
  const pick = chosen[Math.min(rank, chosen.length - 1)] ?? { i: 0 };
  return Math.min(max, pick.i / rate);
}
