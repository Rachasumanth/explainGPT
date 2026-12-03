import { describe, expect, it } from 'vitest';
import { bodyTurn, headOnChest, limitsOf, OPEN_STANCE_MAX, planGaze, splitSum, splitTurn } from './gaze-turn';

const deg = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

describe('body turn', () => {
  it('stays square for the student, the camera and the table', () => {
    for (const w of [-135, -40, 0, 40, 135]) expect(bodyTurn(deg(w), 'face')).toBe(0);
  });

  it('does not turn for a glance, only the head and eyes go', () => {
    expect(bodyTurn(deg(135), 'glance')).toBe(0);
  });

  it('opens into a three quarter stance for a board far behind her shoulder', () => {
    const b = toDeg(bodyTurn(deg(135), 'board'));
    expect(b).toBeGreaterThanOrEqual(50);
    expect(b).toBeLessThanOrEqual(70);
    expect(bodyTurn(deg(-135), 'board')).toBeCloseTo(-OPEN_STANCE_MAX);
  });

  it('leaves the body alone when the board is nearly in front', () => {
    expect(bodyTurn(deg(20), 'board')).toBe(0);
  });
});

describe('split of a turn', () => {
  it('gives the head the biggest share of a small turn', () => {
    const s = splitTurn(deg(10), 'face');
    expect(s.head).toBeGreaterThan(s.neck);
    expect(s.neck).toBeGreaterThan(s.spine03);
    expect(s.eyes).toBe(0);
    expect(splitSum(s)).toBeCloseTo(deg(10));
  });

  it('keeps the head within 25 degrees of the chest on a held look and twists the spine instead', () => {
    const s = splitTurn(deg(70), 'board');
    expect(toDeg(headOnChest(s))).toBeLessThanOrEqual(25 + 1e-9);
    expect(s.spine03 + s.spine05).toBeGreaterThan(deg(40));
    expect(s.eyes).toBe(0);
  });

  it('lets the head go further for a glance, with the spine barely moving', () => {
    const s = splitTurn(deg(135), 'glance');
    expect(toDeg(headOnChest(s))).toBeGreaterThan(25);
    expect(toDeg(headOnChest(s))).toBeLessThanOrEqual(40 + 1e-9);
    expect(toDeg(s.spine03)).toBeLessThanOrEqual(8 + 1e-9);
  });

  it('hands what no bone can take to the eyes', () => {
    const s = splitTurn(deg(170), 'face');
    expect(s.eyes).toBeGreaterThan(0);
    expect(splitSum(s)).toBeCloseTo(deg(170));
  });

  it('mirrors for the other side', () => {
    const l = splitTurn(deg(55), 'board');
    const r = splitTurn(deg(-55), 'board');
    expect(r.head).toBeCloseTo(-l.head);
    expect(r.spine05).toBeCloseTo(-l.spine05);
  });
});

describe('plan for the board behind her right shoulder', () => {
  it('reaches 135 degrees with the body at about 65, no bone over its limit and the head within 25 of the chest', () => {
    const p = planGaze(deg(135), 'board');
    const lim = limitsOf('board');
    expect(toDeg(p.body)).toBeCloseTo(65);
    expect(p.split.eyes).toBe(0);
    expect(Math.abs(p.split.neck)).toBeLessThanOrEqual(lim.neck + 1e-9);
    expect(Math.abs(p.split.head)).toBeLessThanOrEqual(lim.head + 1e-9);
    expect(Math.abs(headOnChest(p.split))).toBeLessThanOrEqual(lim.headOnChest + 1e-9);
    expect(p.body + splitSum(p.split)).toBeCloseTo(deg(135));
  });
});
