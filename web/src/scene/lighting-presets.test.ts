import { describe, expect, it } from 'vitest';
import { LIGHTING_PRESETS } from '../lib/direction';
import { blendState, isLightingPreset, lampDirection, PRESETS, smoothstep, stateOf } from './lighting-presets';

describe('preset table', () => {
  it('has exactly the presets of the direction contract', () => {
    expect(Object.keys(PRESETS).sort()).toEqual([...LIGHTING_PRESETS].sort());
  });

  it('keeps the key brighter than the fill in every preset', () => {
    for (const p of Object.values(PRESETS)) expect(p.key.intensity).toBeGreaterThan(p.fill.intensity);
  });

  it('puts the key on one side of the lens and the fill on the other, and the rim behind the subject', () => {
    for (const p of Object.values(PRESETS)) {
      expect(Math.sign(p.key.azimuth)).toBe(-Math.sign(p.fill.azimuth));
      expect(Math.abs(p.rim.azimuth)).toBeGreaterThan(120);
    }
  });

  it('accepts only known names', () => {
    expect(isLightingPreset('lab_cool')).toBe(true);
    expect(isLightingPreset('__proto__')).toBe(false);
    expect(isLightingPreset(3)).toBe(false);
  });
});

describe('lampDirection', () => {
  // Camera looks down -z, so its right is +x.
  const view = { x: 0, z: -1 };

  it('azimuth 0 sits at the camera, raised by the elevation', () => {
    const d = lampDirection(view, 0, 30);
    expect(d.x).toBeCloseTo(0);
    expect(d.z).toBeCloseTo(Math.cos(Math.PI / 6));
    expect(d.y).toBeCloseTo(0.5);
  });

  it('negative azimuth goes to the camera left and positive to its right', () => {
    expect(lampDirection(view, -40, 20).x).toBeLessThan(0);
    expect(lampDirection(view, 40, 20).x).toBeGreaterThan(0);
  });

  it('follows the camera when it turns', () => {
    // Camera now looks down +x, its right is +z. A lamp at +50 degrees must be on +z.
    const d = lampDirection({ x: 1, z: 0 }, 50, 0);
    expect(d.z).toBeGreaterThan(0.5);
    expect(d.x).toBeLessThan(0);
  });

  it('puts a rim lamp behind the subject, away from the camera', () => {
    const d = lampDirection(view, 160, 35);
    expect(d.z).toBeLessThan(0);
  });

  it('returns unit vectors for any view length', () => {
    const d = lampDirection({ x: 3, z: -4 }, -77, 41);
    expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1);
  });
});

describe('blendState', () => {
  const a = stateOf('classroom_day');
  const b = stateOf('dramatic_reveal');

  it('returns the endpoints at 0 and 1', () => {
    const start = blendState(a, b, 0);
    const end = blendState(a, b, 1);
    expect(start.exposure).toBe(a.exposure);
    expect(end.exposure).toBe(b.exposure);
    expect(end.key.color.getHexString()).toBe(b.key.color.getHexString());
    expect(end.rim.intensity).toBe(b.rim.intensity);
  });

  it('moves colours, intensities, angles and exposure together at the midpoint', () => {
    const m = blendState(a, b, 0.5);
    expect(m.key.intensity).toBeCloseTo((a.key.intensity + b.key.intensity) / 2);
    expect(m.key.azimuth).toBeCloseTo((a.key.azimuth + b.key.azimuth) / 2);
    expect(m.env).toBeCloseTo((a.env + b.env) / 2);
    expect(m.exposure).toBeCloseTo((a.exposure + b.exposure) / 2);
  });

  it('does not change its inputs', () => {
    const before = a.key.color.getHexString();
    blendState(a, b, 0.7);
    expect(a.key.color.getHexString()).toBe(before);
  });

  it('smoothstep clamps and is monotonic', () => {
    expect(smoothstep(-1)).toBe(0);
    expect(smoothstep(2)).toBe(1);
    expect(smoothstep(0.3)).toBeLessThan(smoothstep(0.6));
  });
});
