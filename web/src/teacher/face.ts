import type { Rng } from './intents';

export type Weights = Record<string, number>;

export interface FaceClip {
  name: string;
  duration: number;
  loop: boolean;
  additive: boolean;
  /** Time of the strongest pose. Used for the pose a one-shot clip settles into. */
  apex?: number;
  tracks: Record<string, { times: number[]; values: number[] }>;
}

export interface FaceRuntime {
  blink: { intervalSeconds: [number, number]; durationSeconds: number; doubleBlinkChance: number; channels: string[] };
  saccade: { intervalSeconds: [number, number]; amplitudeDegrees: [number, number]; durationSeconds: number; returnBias: number };
  lookAt: {
    maxDegrees: { yaw: number; up: number; down: number };
    channels: { yawLeft: string[]; yawRight: string[]; up: string[]; down: string[] };
  };
  browFlash: { durationSeconds: number };
  lipSyncChannels: string[];
  lipSyncAttenuation: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (rng: Rng, [lo, hi]: [number, number]) => lo + (hi - lo) * rng();

export function sampleChannel(track: { times: number[]; values: number[] }, t: number): number {
  const { times, values } = track;
  const n = times.length;
  if (n === 0) return 0;
  if (t <= times[0]!) return values[0]!;
  if (t >= times[n - 1]!) return values[n - 1]!;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid]! <= t) lo = mid;
    else hi = mid;
  }
  const span = times[hi]! - times[lo]!;
  return lerp(values[lo]!, values[hi]!, span > 0 ? (t - times[lo]!) / span : 0);
}

/** Weights of a clip at time `t`. Looping clips wrap, one-shot clips hold their last key. */
export function sampleClip(clip: FaceClip, t: number): Weights {
  const time = clip.loop && clip.duration > 0 ? ((t % clip.duration) + clip.duration) % clip.duration : t;
  const out: Weights = {};
  for (const [name, track] of Object.entries(clip.tracks)) out[name] = sampleChannel(track, time);
  return out;
}

export function blend(a: Weights, b: Weights, t: number): Weights {
  const out: Weights = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = lerp(a[k] ?? 0, b[k] ?? 0, t);
  return out;
}

// A one-shot expression (an onset, a release, a full arc) that has played out settles here until the next emotion:
// the end pose, but never weaker than this share of the apex. Otherwise a release clip would leave a blank face.
const SETTLE_SHARE = 0.45;
const SETTLE_SECONDS = 0.5;

interface Resting {
  channels: Array<{ name: string; value: number; freq: number; phase: number }>;
}
const resting = new WeakMap<FaceClip, Resting>();

function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

function apexTime(clip: FaceClip): number {
  if (clip.apex !== undefined) return clip.apex;
  const stamps = new Set<number>();
  for (const tr of Object.values(clip.tracks)) for (const t of tr.times) stamps.add(t);
  let best = 0;
  let bestSum = -1;
  for (const t of stamps) {
    const sum = Object.values(sampleClip({ ...clip, loop: false }, t)).reduce((a, b) => a + b, 0);
    if (sum > bestSum) {
      bestSum = sum;
      best = t;
    }
  }
  return best;
}

function restingPose(clip: FaceClip): Resting {
  let r = resting.get(clip);
  if (!r) {
    const end = sampleClip({ ...clip, loop: false }, clip.duration);
    const apex = sampleClip({ ...clip, loop: false }, apexTime(clip));
    r = {
      channels: Object.keys(end).map((name) => ({
        name,
        value: Math.max(end[name]!, (apex[name] ?? 0) * SETTLE_SHARE),
        freq: 0.35 + 0.45 * hash01(`${clip.name}:f:${name}`),
        phase: Math.PI * 2 * hash01(`${clip.name}:p:${name}`),
      })),
    };
    resting.set(clip, r);
  }
  return r;
}

/** Weights of an expression clip at time `t`: loops wrap, one-shots play out and then settle with a faint drift. */
export function sampleExpression(clip: FaceClip, t: number): Weights {
  if (clip.loop || t <= clip.duration) return sampleClip(clip, t);
  const end = sampleClip(clip, clip.duration);
  const k = Math.min(1, (t - clip.duration) / SETTLE_SECONDS);
  const ease = k * k * (3 - 2 * k);
  const out: Weights = {};
  for (const c of restingPose(clip).channels) {
    const drift = 1 + 0.07 * Math.sin(Math.PI * 2 * c.freq * t + c.phase) * ease;
    out[c.name] = clamp01(lerp(end[c.name] ?? 0, c.value, ease) * drift);
  }
  return out;
}

export interface ExpressionLayer {
  /** Crossfade to a clip. Passing the clip already playing does nothing. */
  set(clip: FaceClip, fadeSec?: number): void;
  step(dt: number): Weights;
  readonly current: string | undefined;
}

export function createExpressionLayer(): ExpressionLayer {
  let from: { clip: FaceClip; t: number } | undefined;
  let to: { clip: FaceClip; t: number } | undefined;
  let fade = 0;
  let fadeLen = 0.35;
  return {
    get current() {
      return to?.clip.name;
    },
    set(clip, fadeSec = 0.35) {
      if (to?.clip.name === clip.name) return;
      // Keep sampling the old clip while it fades out, otherwise the face snaps.
      from = to;
      to = { clip, t: 0 };
      fade = from ? 0 : 1;
      fadeLen = Math.max(0.01, fadeSec);
    },
    step(dt) {
      if (!to) return {};
      to.t += dt;
      if (!from) return sampleExpression(to.clip, to.t);
      from.t += dt;
      fade = Math.min(1, fade + dt / fadeLen);
      const w = blend(sampleExpression(from.clip, from.t), sampleExpression(to.clip, to.t), fade);
      if (fade >= 1) from = undefined;
      return w;
    },
  };
}

export interface OneShot {
  clip: FaceClip;
  t: number;
}

/** Additive clips (blink, brow flash) that run once and then drop out. */
export function createOneShots() {
  const active: OneShot[] = [];
  return {
    play(clip: FaceClip) {
      active.push({ clip, t: 0 });
    },
    step(dt: number): Weights[] {
      const out: Weights[] = [];
      for (let i = active.length - 1; i >= 0; i--) {
        const s = active[i]!;
        s.t += dt;
        if (s.t >= s.clip.duration) {
          active.splice(i, 1);
          continue;
        }
        out.push(sampleClip(s.clip, s.t));
      }
      return out;
    },
    get count() {
      return active.length;
    },
  };
}

export interface Blinker {
  /** Returns how many blinks start during this step (0, 1 or 2 for a double blink). */
  step(dt: number): number;
}

export function createBlinker(rt: FaceRuntime['blink'], rng: Rng): Blinker {
  let wait = between(rng, rt.intervalSeconds);
  let pendingSecond: number | undefined;
  return {
    step(dt) {
      let started = 0;
      if (pendingSecond !== undefined) {
        pendingSecond -= dt;
        if (pendingSecond <= 0) {
          pendingSecond = undefined;
          started++;
        }
      }
      wait -= dt;
      if (wait <= 0) {
        started++;
        wait = between(rng, rt.intervalSeconds);
        // The second blink of a double blink comes right behind the first.
        if (rng() < rt.doubleBlinkChance) pendingSecond = rt.durationSeconds + 0.12;
      }
      return started;
    },
  };
}

export interface GazeOffset {
  yaw: number;
  pitch: number;
}

export interface Gaze {
  /** Aim the eyes, in degrees from straight ahead. Positive yaw looks to the character's left. */
  setTarget(yawDeg: number, pitchDeg: number): void;
  step(dt: number): GazeOffset;
}

// Eyes jump in a few frames, they do not glide. The fast rate below is that jump, the slow one is the settle after a target change.
const SACCADE_RATE = 1 / 0.05;
const TRACK_RATE = 9;

export function createGaze(rt: FaceRuntime['saccade'], rng: Rng): Gaze {
  let target: GazeOffset = { yaw: 0, pitch: 0 };
  let saccade: GazeOffset = { yaw: 0, pitch: 0 };
  let saccadeGoal: GazeOffset = { yaw: 0, pitch: 0 };
  let wait = between(rng, rt.intervalSeconds);
  let current: GazeOffset = { yaw: 0, pitch: 0 };
  return {
    setTarget(yaw, pitch) {
      target = { yaw, pitch };
    },
    step(dt) {
      wait -= dt;
      if (wait <= 0) {
        wait = between(rng, rt.intervalSeconds);
        // Often go back to the point of interest, otherwise the gaze would random-walk away.
        if (rng() < rt.returnBias) saccadeGoal = { yaw: 0, pitch: 0 };
        else {
          const amp = between(rng, rt.amplitudeDegrees);
          const angle = rng() * Math.PI * 2;
          saccadeGoal = { yaw: Math.cos(angle) * amp, pitch: Math.sin(angle) * amp * 0.6 };
        }
      }
      const k = 1 - Math.exp(-dt * SACCADE_RATE);
      saccade = { yaw: lerp(saccade.yaw, saccadeGoal.yaw, k), pitch: lerp(saccade.pitch, saccadeGoal.pitch, k) };
      const t = 1 - Math.exp(-dt * TRACK_RATE);
      current = { yaw: lerp(current.yaw, target.yaw, t), pitch: lerp(current.pitch, target.pitch, t) };
      return { yaw: current.yaw + saccade.yaw, pitch: current.pitch + saccade.pitch };
    },
  };
}

/** Eye morph weights for a gaze direction, using the channel map from the face manifest. */
export function eyeWeights(offset: GazeOffset, rt: FaceRuntime['lookAt']): Weights {
  const out: Weights = {};
  const add = (names: string[], v: number) => {
    for (const n of names) out[n] = Math.max(out[n] ?? 0, clamp01(v));
  };
  const { maxDegrees: max, channels } = rt;
  if (offset.yaw > 0) add(channels.yawLeft, offset.yaw / max.yaw);
  else add(channels.yawRight, -offset.yaw / max.yaw);
  if (offset.pitch > 0) add(channels.up, offset.pitch / max.up);
  else add(channels.down, -offset.pitch / max.down);
  return out;
}

export interface ComposeInput {
  expression: Weights;
  /** Mouth shapes while speaking, undefined when silent. */
  lip?: Weights;
  eyes: Weights;
  additive: Weights[];
  runtime: Pick<FaceRuntime, 'lipSyncChannels' | 'lipSyncAttenuation'>;
}

// The expression may look somewhere (pondering looks up, shy looks down). Gaze owns the eyes, so the expression's share is reduced.
const EXPRESSION_GAZE_SHARE = 0.6;
const SIDES = ['Left', 'Right'] as const;

function mergeGaze(out: Weights, expression: Weights, eyes: Weights) {
  // Opposite directions subtract. Lighting eyeLookUp from the expression and eyeLookDown from the gaze would send the eye nowhere.
  for (const s of SIDES) {
    const get = (w: Weights, k: string) => w[`${k}${s}`] ?? 0;
    const pitch = (get(expression, 'eyeLookUp') - get(expression, 'eyeLookDown')) * EXPRESSION_GAZE_SHARE + get(eyes, 'eyeLookUp') - get(eyes, 'eyeLookDown');
    const yaw = (get(expression, 'eyeLookOut') - get(expression, 'eyeLookIn')) * EXPRESSION_GAZE_SHARE + get(eyes, 'eyeLookOut') - get(eyes, 'eyeLookIn');
    out[`eyeLookUp${s}`] = Math.max(0, pitch);
    out[`eyeLookDown${s}`] = Math.max(0, -pitch);
    out[`eyeLookOut${s}`] = Math.max(0, yaw);
    out[`eyeLookIn${s}`] = Math.max(0, -yaw);
  }
}

/**
 * Expression, then lip sync on its channels, then the additive layers (blink, brows) and eyes on top.
 * Layers add, and a few pairs that cannot be shown together are resolved so they do not fight: a blink closes
 * the wide eyes, open lips release a pressed mouth, rounded lips narrow a smile, and a raised brow flash lifts the lowered brow.
 */
export function composeFace(input: ComposeInput): Weights {
  const out: Weights = { ...input.expression };
  if (input.lip) {
    // Lip sync owns the mouth while speaking, the expression keeps a share so the smile does not vanish.
    for (const ch of input.runtime.lipSyncChannels) {
      if (out[ch] !== undefined) out[ch] = out[ch]! * input.runtime.lipSyncAttenuation;
    }
    for (const [k, v] of Object.entries(input.lip)) out[k] = (out[k] ?? 0) + v;
  }
  const extra: Weights = {};
  for (const layer of input.additive) for (const [k, v] of Object.entries(layer)) extra[k] = (extra[k] ?? 0) + v;
  for (const [k, v] of Object.entries(input.eyes)) if (!k.startsWith('eyeLook')) out[k] = (out[k] ?? 0) + v;
  for (const [k, v] of Object.entries(extra)) out[k] = (out[k] ?? 0) + v;
  mergeGaze(out, input.expression, input.eyes);

  const g = (k: string) => clamp01(out[k] ?? 0);
  const scale = (k: string, f: number) => {
    if (out[k] !== undefined) out[k] = out[k]! * f;
  };
  const open = clamp01(g('jawOpen') * 2.5);
  const round = Math.max(g('mouthFunnel'), g('mouthPucker'));
  const browUp = Math.max(extra.browInnerUp ?? 0, extra.browOuterUpLeft ?? 0, extra.browOuterUpRight ?? 0);
  for (const s of SIDES) {
    const blink = g(`eyeBlink${s}`);
    scale(`eyeWide${s}`, 1 - blink);
    scale(`eyeSquint${s}`, 1 - 0.4 * blink);
    scale(`mouthPress${s}`, 1 - open);
    scale(`mouthSmile${s}`, 1 - 0.5 * round);
    scale(`mouthStretch${s}`, 1 - 0.7 * g('mouthFunnel'));
    scale(`browDown${s}`, 1 - clamp01(browUp * 1.5));
  }
  scale('mouthClose', 1 - clamp01(g('jawOpen') * 3));
  scale('mouthRollLower', 1 - open);
  scale('mouthRollUpper', 1 - open);
  for (const k of Object.keys(out)) out[k] = clamp01(out[k]!);
  return out;
}
