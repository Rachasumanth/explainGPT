import { afterEach, describe, expect, it } from 'vitest';
import { createLipSync } from '../teacher/lipsync';
import { ampToIntensity, levelFromRms, readAmplitude, rms, setAmplitudeSource, SILENCE_LEVEL } from './amplitude';

afterEach(() => setAmplitudeSource(null));

describe('amplitude source', () => {
  it('is null until an engine sets one', () => {
    expect(readAmplitude()).toBeNull();
  });
  it('clamps to 0..1 and drops non-finite values', () => {
    setAmplitudeSource(() => 3);
    expect(readAmplitude()).toBe(1);
    setAmplitudeSource(() => -1);
    expect(readAmplitude()).toBe(0);
    setAmplitudeSource(() => NaN);
    expect(readAmplitude()).toBeNull();
  });
  it('computes rms and a level for speech loudness', () => {
    expect(rms([])).toBe(0);
    expect(rms([0.5, -0.5, 0.5, -0.5])).toBeCloseTo(0.5);
    expect(levelFromRms(0.2)).toBeGreaterThan(0.8);
    expect(levelFromRms(2)).toBe(1);
  });
  it('opens wider for louder sound, never fully shut while speaking', () => {
    expect(ampToIntensity(SILENCE_LEVEL)).toBeGreaterThan(0.4);
    expect(ampToIntensity(1)).toBe(1);
    expect(ampToIntensity(0.8)).toBeGreaterThan(ampToIntensity(0.2));
  });
});

// The hook in teacher/lipsync.ts: real loudness shapes the mouth, the text timeline still picks the shape.
describe('lip sync with real amplitude', () => {
  const jaw = (amp: number | null, ms = 50) => {
    setAmplitudeSource(amp === null ? null : () => amp);
    const lip = createLipSync('Water moves around the planet in a cycle.');
    lip.start(0);
    let w = 0;
    for (let t = 0; t <= ms; t += 16) w = lip.update(t, 0.016).weights.jawOpen ?? 0;
    return w;
  };

  it('is unchanged when no real audio plays', () => {
    expect(jaw(null)).toBeGreaterThan(0);
  });
  it('opens wider for loud audio than for quiet audio', () => {
    expect(jaw(0.9)).toBeGreaterThan(jaw(0.15));
  });
  it('closes the mouth when the audio is silent between words', () => {
    expect(jaw(0.0, 200)).toBeLessThan(0.01);
  });
});
