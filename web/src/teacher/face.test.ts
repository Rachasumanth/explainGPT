import { describe, expect, it } from 'vitest';
import base from '../../public/anim/face_base.json';
import manifest from '../../public/anim/face_manifest.json';
import {
  composeFace,
  createBlinker,
  createExpressionLayer,
  createGaze,
  createOneShots,
  eyeWeights,
  sampleChannel,
  sampleClip,
  sampleExpression,
  type FaceClip,
  type FaceRuntime,
} from './face';

const rt = manifest.runtime as unknown as FaceRuntime;
const baseClips = base.clips as unknown as FaceClip[];
const blink = baseClips.find((c) => c.name === 'blink')!;
const happy = baseClips.find((c) => c.name === 'happy_bright')!;
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

describe('sampling', () => {
  it('interpolates linearly and holds the ends', () => {
    const tr = { times: [0, 1, 3], values: [0, 1, 0] };
    expect(sampleChannel(tr, -1)).toBe(0);
    expect(sampleChannel(tr, 0.5)).toBeCloseTo(0.5);
    expect(sampleChannel(tr, 2)).toBeCloseTo(0.5);
    expect(sampleChannel(tr, 9)).toBe(0);
  });

  it('closes the eyes at the middle of the blink clip and opens them at the ends', () => {
    expect(sampleClip(blink, 0).eyeBlinkLeft).toBe(0);
    expect(sampleClip(blink, 0.055).eyeBlinkLeft).toBe(1);
    expect(sampleClip(blink, 0.12).eyeBlinkRight).toBe(0);
  });

  it('wraps looping clips without a seam', () => {
    const a = sampleClip(happy, 0.001);
    const b = sampleClip(happy, happy.duration + 0.001);
    for (const k of Object.keys(a)) expect(b[k]).toBeCloseTo(a[k]!, 2);
  });
});

describe('expression layer', () => {
  const other: FaceClip = { name: 'x', duration: 2, loop: true, additive: false, tracks: { jawOpen: { times: [0, 2], values: [0.4, 0.4] } } };

  it('crossfades from the old clip to the new one', () => {
    const layer = createExpressionLayer();
    layer.set(happy);
    layer.step(0.1);
    const smile = sampleClip(happy, 0.1).mouthSmileLeft ?? 0;
    layer.set(other, 0.4);
    const mid = layer.step(0.2);
    expect(mid.jawOpen).toBeGreaterThan(0.05);
    expect(mid.jawOpen).toBeLessThan(0.4);
    expect(mid.mouthSmileLeft).toBeGreaterThan(0);
    expect(mid.mouthSmileLeft).toBeLessThan(smile + 0.01);
    layer.step(0.5);
    const done = layer.step(0.1);
    expect(done.jawOpen).toBeCloseTo(0.4);
    expect(done.mouthSmileLeft ?? 0).toBeCloseTo(0);
  });

  it('ignores setting the clip that is already playing', () => {
    const layer = createExpressionLayer();
    layer.set(happy);
    layer.step(1);
    const before = layer.step(0.01);
    layer.set(happy);
    expect(layer.step(0.01).mouthSmileLeft).toBeCloseTo(sampleClip(happy, 1.02).mouthSmileLeft!, 1);
    expect(before).toBeDefined();
  });
});

describe('one shots', () => {
  it('runs a clip once and drops it', () => {
    const shots = createOneShots();
    shots.play(blink);
    expect(shots.step(0.05)).toHaveLength(1);
    expect(shots.step(0.1)).toHaveLength(0);
    expect(shots.count).toBe(0);
  });
});

describe('blinker', () => {
  it('blinks every 2 to 6 seconds', () => {
    const b = createBlinker({ ...rt.blink, doubleBlinkChance: 0 }, seeded(7));
    const at: number[] = [];
    for (let i = 0; i < 60 * 120; i++) if (b.step(1 / 60) > 0) at.push(i / 60);
    expect(at.length).toBeGreaterThan(120 / 6 - 2);
    expect(at.length).toBeLessThan(120 / 2 + 2);
    const gaps = at.slice(1).map((t, i) => t - at[i]!);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1.95);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(6.05);
  });

  it('sometimes blinks twice in a row', () => {
    const b = createBlinker({ ...rt.blink, doubleBlinkChance: 1 }, seeded(3));
    const at: number[] = [];
    for (let i = 0; i < 60 * 20; i++) if (b.step(1 / 60) > 0) at.push(i / 60);
    expect(at.length % 2).toBe(0);
    expect(at[1]! - at[0]!).toBeLessThan(0.5);
  });
});

describe('gaze', () => {
  it('settles on the target and keeps small saccades around it', () => {
    const g = createGaze(rt.saccade, seeded(11));
    g.setTarget(20, -5);
    let last = { yaw: 0, pitch: 0 };
    const yaws: number[] = [];
    for (let i = 0; i < 60 * 10; i++) {
      last = g.step(1 / 60);
      if (i > 120) yaws.push(last.yaw);
    }
    const mean = yaws.reduce((a, b) => a + b, 0) / yaws.length;
    expect(mean).toBeGreaterThan(18);
    expect(mean).toBeLessThan(22);
    expect(Math.max(...yaws) - Math.min(...yaws)).toBeGreaterThan(0.5);
    expect(Math.max(...yaws) - Math.min(...yaws)).toBeLessThan(2 * rt.saccade.amplitudeDegrees[1] + 1);
  });
});

describe('eyeWeights', () => {
  it('maps yaw and pitch to the manifest channels and clamps at the limit', () => {
    const left = eyeWeights({ yaw: 15, pitch: 0 }, rt.lookAt);
    expect(left.eyeLookOutLeft).toBeCloseTo(0.5);
    expect(left.eyeLookInRight).toBeCloseTo(0.5);
    expect(left.eyeLookInLeft).toBeUndefined();
    const right = eyeWeights({ yaw: -90, pitch: 0 }, rt.lookAt);
    expect(right.eyeLookInLeft).toBe(1);
    const down = eyeWeights({ yaw: 0, pitch: -14 }, rt.lookAt);
    expect(down.eyeLookDownLeft).toBeCloseTo(0.5);
  });
});

describe('composeFace', () => {
  const runtime = { lipSyncChannels: rt.lipSyncChannels, lipSyncAttenuation: rt.lipSyncAttenuation };

  it('attenuates the expression on mouth channels only while lip sync is active', () => {
    const expression = { jawOpen: 0.5, mouthSmileLeft: 0.6 };
    const silent = composeFace({ expression, eyes: {}, additive: [], runtime });
    expect(silent.jawOpen).toBe(0.5);
    const speaking = composeFace({ expression, lip: { jawOpen: 0.3 }, eyes: {}, additive: [], runtime });
    expect(speaking.jawOpen).toBeCloseTo(0.5 * rt.lipSyncAttenuation + 0.3);
    expect(speaking.mouthSmileLeft).toBe(0.6);
  });

  it('adds blink and brow layers on top and clamps to 1', () => {
    const w = composeFace({
      expression: { eyeBlinkLeft: 0.3, browInnerUp: 0.9 },
      eyes: {},
      additive: [{ eyeBlinkLeft: 1 }, { browInnerUp: 0.5 }],
      runtime,
    });
    expect(w.eyeBlinkLeft).toBe(1);
    expect(w.browInnerUp).toBe(1);
  });
});

describe('expression that has played out', () => {
  const release: FaceClip = {
    name: 'release',
    duration: 1,
    loop: false,
    additive: false,
    tracks: { mouthSmileLeft: { times: [0, 1], values: [0.8, 0] }, jawOpen: { times: [0, 1], values: [0.1, 0.1] } },
  };

  it('settles at a share of its apex instead of going blank', () => {
    const during = sampleExpression(release, 0.5);
    expect(during.mouthSmileLeft).toBeCloseTo(0.4);
    const after = sampleExpression(release, 5);
    expect(after.mouthSmileLeft).toBeGreaterThan(0.25);
    expect(after.mouthSmileLeft).toBeLessThan(0.45);
    expect(after.jawOpen).toBeCloseTo(0.1, 1);
  });

  it('keeps moving faintly while it holds, and stays in 0..1', () => {
    const seen = new Set<number>();
    for (let t = 2; t < 6; t += 0.25) seen.add(Math.round(sampleExpression(release, t).mouthSmileLeft! * 1000));
    expect(seen.size).toBeGreaterThan(3);
    for (const v of Object.values(sampleExpression(release, 3))) expect(v >= 0 && v <= 1).toBe(true);
  });
});

describe('composeFace conflicts', () => {
  const runtime = { lipSyncChannels: rt.lipSyncChannels, lipSyncAttenuation: rt.lipSyncAttenuation };

  it('closes wide eyes during a blink and does not keep a pressed mouth under an open jaw', () => {
    const w = composeFace({
      expression: { eyeWideLeft: 0.8, mouthPressLeft: 0.6, eyeBlinkLeft: 0 },
      lip: { jawOpen: 0.5 },
      eyes: {},
      additive: [{ eyeBlinkLeft: 1 }],
      runtime,
    });
    expect(w.eyeWideLeft).toBeCloseTo(0);
    expect(w.mouthPressLeft).toBeLessThan(0.05);
  });

  it('narrows a smile while the lips are rounded for speech', () => {
    const w = composeFace({ expression: { mouthSmileLeft: 0.8 }, lip: { mouthFunnel: 1 }, eyes: {}, additive: [], runtime });
    expect(w.mouthSmileLeft).toBeLessThan(0.5);
  });

  it('lifts a lowered brow when a brow flash fires', () => {
    const w = composeFace({ expression: { browDownLeft: 0.6 }, eyes: {}, additive: [{ browOuterUpLeft: 0.7 }], runtime });
    expect(w.browDownLeft).toBeLessThan(0.1);
  });

  it('subtracts opposite eye directions instead of lighting both', () => {
    const w = composeFace({ expression: { eyeLookUpLeft: 0.5 }, eyes: { eyeLookDownLeft: 0.5 }, additive: [], runtime });
    expect((w.eyeLookUpLeft ?? 0) * (w.eyeLookDownLeft ?? 0)).toBe(0);
    expect(w.eyeLookDownLeft).toBeCloseTo(0.2);
  });

  it('keeps the gaze when the expression looks elsewhere only by a share', () => {
    const w = composeFace({ expression: { eyeLookOutLeft: 1 }, eyes: { eyeLookOutLeft: 0.4 }, additive: [], runtime });
    expect(w.eyeLookOutLeft).toBeCloseTo(1);
    const calm = composeFace({ expression: {}, eyes: { eyeLookOutLeft: 0.4 }, additive: [], runtime });
    expect(calm.eyeLookOutLeft).toBeCloseTo(0.4);
  });

  it('never leaves 0..1 with every layer at full strength', () => {
    const all: Record<string, number> = {};
    for (const k of Object.keys(manifest.runtime.lookAt.channels)) all[k] = 1;
    const full = Object.fromEntries(['jawOpen', 'mouthSmileLeft', 'browInnerUp', 'eyeBlinkLeft', 'eyeLookUpLeft', 'mouthFunnel'].map((k) => [k, 1]));
    const w = composeFace({ expression: full, lip: full, eyes: full, additive: [full, full], runtime });
    for (const v of Object.values(w)) expect(v >= 0 && v <= 1).toBe(true);
  });
});
