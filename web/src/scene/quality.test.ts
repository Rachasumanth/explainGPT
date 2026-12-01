import { describe, expect, it } from 'vitest';
import { defaultLimits, initialQuality, stepQuality } from './quality';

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
