import { describe, expect, it } from 'vitest';
import { brightestAzimuth, rotationToAlign } from './environment';

const W = 256;
const H = 128;

// A dim sky with one bright patch centred on column `cx`.
const patch = (cx: number) => (x: number, y: number) => (Math.abs(x - cx) < 12 && Math.abs(y - H / 2) < 12 ? 20 : 0.2);

describe('brightestAzimuth', () => {
  it('finds the centre column of the image at azimuth 0', () => {
    expect(brightestAzimuth(W, H, patch(W / 2))).toBeCloseTo(0, 1);
  });

  it('maps columns to azimuth the way the equirect lookup does', () => {
    // u = 0.75 is a quarter turn: atan2(z, x) = +pi/2.
    expect(brightestAzimuth(W, H, patch(W * 0.75))).toBeCloseTo(Math.PI / 2, 1);
    expect(brightestAzimuth(W, H, patch(W * 0.25))).toBeCloseTo(-Math.PI / 2, 1);
  });

  it('is not pulled around by a uniform sky', () => {
    expect(Math.abs(brightestAzimuth(W, H, () => 1))).toBeLessThan(0.1);
  });
});

describe('rotationToAlign', () => {
  it('turns the peak onto the target', () => {
    expect(rotationToAlign(0.5, 0.2)).toBeCloseTo(0.3);
    expect(rotationToAlign(1, 1)).toBe(0);
  });
});
