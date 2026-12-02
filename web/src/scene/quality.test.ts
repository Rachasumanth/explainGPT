import { describe, expect, it } from 'vitest';
import { defaultLimits, featuresOf, initialQuality, initialTier, MAX_LEVEL, stepQuality, stepTier, tierLabel, type TierState } from './quality';

const limits = defaultLimits(2);
const feed = (s: ReturnType<typeof initialQuality>, fps: number, n: number) => {
  for (let i = 0; i < n; i++) s = stepQuality(s, fps, limits);
  return s;
};

describe('quality scaler', () => {
  it('starts at the device ratio, capped at 2', () => {
    expect(initialQuality(defaultLimits(3)).pixelRatio).toBe(2);
    expect(initialQuality(defaultLimits(1)).pixelRatio).toBe(1);
  });

  it('ignores a single slow second', () => {
    expect(feed(initialQuality(limits), 20, 1).pixelRatio).toBe(2);
  });

  it('drops after two slow seconds and keeps dropping to the floor', () => {
    let s = feed(initialQuality(limits), 20, 2);
    expect(s.pixelRatio).toBe(1.85);
    s = feed(s, 20, 100);
    expect(s.pixelRatio).toBe(limits.min);
  });

  it('a good second resets the slow streak', () => {
    let s = feed(initialQuality(limits), 20, 1);
    s = feed(s, 50, 1);
    s = feed(s, 20, 1);
    expect(s.pixelRatio).toBe(2);
  });

  it('recovers after a run of fast seconds', () => {
    let s = feed(initialQuality(limits), 20, 4);
    expect(s.pixelRatio).toBe(1.7);
    s = feed(s, 60, 5);
    expect(s.pixelRatio).toBe(1.7);
    s = feed(s, 60, 1);
    expect(s.pixelRatio).toBe(1.85);
  });

  it('waits twice as long after a raise that was followed by a drop', () => {
    let s = feed(initialQuality(limits), 20, 2);
    s = feed(s, 60, 6);
    expect(s.pixelRatio).toBe(2);
    s = feed(s, 20, 2);
    expect(s.pixelRatio).toBe(1.85);
    s = feed(s, 60, 6);
    expect(s.pixelRatio).toBe(1.85);
    s = feed(s, 60, 6);
    expect(s.pixelRatio).toBe(2);
  });
});

describe('feature tiers', () => {
  const run = (s: TierState, fps: number, n: number) => {
    for (let i = 0; i < n; i++) s = stepTier(s, fps, limits);
    return s;
  };

  it('starts with everything on', () => {
    const s = initialTier(limits);
    expect(featuresOf(s.level)).toEqual({ ssao: true, bloom: true, shadowSize: 2048, contactSize: 256 });
    expect(tierLabel(s, limits)).toBe('high');
  });

  it('drops SSAO, then bloom, then shadow size, in that order, before touching the pixel ratio', () => {
    let s = initialTier(limits);
    s = run(s, 20, 2);
    expect(featuresOf(s.level)).toMatchObject({ ssao: false, bloom: true, shadowSize: 2048 });
    s = run(s, 20, 2);
    expect(featuresOf(s.level)).toMatchObject({ ssao: false, bloom: false, shadowSize: 2048 });
    s = run(s, 20, 2);
    expect(featuresOf(s.level)).toMatchObject({ ssao: false, bloom: false, shadowSize: 1024 });
    expect(s.pixelRatio).toBe(2);
    s = run(s, 20, 2);
    expect(s.pixelRatio).toBe(1.85);
    expect(tierLabel(s, limits)).toBe('low shadows, scaled 1.85x');
  });

  it('ignores a single slow second', () => {
    expect(run(initialTier(limits), 20, 1).level).toBe(0);
  });

  it('recovers the pixel ratio first and the features after it', () => {
    let s = run(initialTier(limits), 20, 8);
    expect(s.level).toBe(MAX_LEVEL);
    expect(s.pixelRatio).toBe(1.85);
    s = run(s, 60, 6);
    expect(s.pixelRatio).toBe(2);
    expect(s.level).toBe(MAX_LEVEL);
    s = run(s, 60, 6);
    expect(s.level).toBe(MAX_LEVEL - 1);
    expect(s.pixelRatio).toBe(2);
  });

  it('never goes outside the level range or below the minimum ratio', () => {
    const s = run(initialTier(limits), 5, 300);
    expect(s.level).toBe(MAX_LEVEL);
    expect(s.pixelRatio).toBe(limits.min);
    const up = run(s, 100, 2000);
    expect(up.level).toBe(0);
    expect(up.pixelRatio).toBe(limits.max);
  });

  it('waits longer after a raise that was followed by a drop', () => {
    let s = run(initialTier(limits), 20, 2);
    s = run(s, 60, 6);
    expect(s.level).toBe(0);
    s = run(s, 20, 2);
    expect(s.level).toBe(1);
    s = run(s, 60, 6);
    expect(s.level).toBe(1);
    s = run(s, 60, 6);
    expect(s.level).toBe(0);
  });
});
