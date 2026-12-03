import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bodyTurn, headOnChest, limitsOf, planGaze, splitSum, splitTurn, splitWithClip, type GazeMode } from './gaze-turn';

const MODES: GazeMode[] = ['face', 'glance', 'board'];
const modeArb = fc.constantFrom(...MODES);
const yawArb = fc.double({ min: -Math.PI, max: Math.PI, noNaN: true });
const EPS = 1e-9;

describe('gaze split invariants', () => {
  it('never puts a bone over its limit, nor the head over its limit against the chest', () => {
    fc.assert(
      fc.property(yawArb, modeArb, (wanted, mode) => {
        const { split } = planGaze(wanted, mode);
        const lim = limitsOf(mode);
        expect(Math.abs(split.spine03)).toBeLessThanOrEqual(lim.spine03 + EPS);
        expect(Math.abs(split.spine05)).toBeLessThanOrEqual(lim.spine05 + EPS);
        expect(Math.abs(split.neck)).toBeLessThanOrEqual(lim.neck + EPS);
        expect(Math.abs(split.head)).toBeLessThanOrEqual(lim.head + EPS);
        expect(Math.abs(headOnChest(split))).toBeLessThanOrEqual(lim.headOnChest + EPS);
      }),
    );
  });

  it('never lets the head pass the room it was given, and still adds up', () => {
    fc.assert(
      fc.property(yawArb, modeArb, fc.double({ min: -0.5, max: 1, noNaN: true }), (wanted, mode, room) => {
        const s = splitTurn(wanted, mode, room);
        expect(Math.abs(headOnChest(s))).toBeLessThanOrEqual(Math.max(0, room) + EPS);
        expect(splitSum(s)).toBeCloseTo(wanted, 9);
      }),
    );
  });

  it('keeps the head within the limit of the chest whatever the clip did, and still adds up', () => {
    fc.assert(
      fc.property(yawArb, modeArb, fc.double({ min: -Math.PI / 2, max: Math.PI / 2, noNaN: true }), (rest, mode, clip) => {
        const s = splitWithClip(rest, mode, clip);
        const lim = limitsOf(mode);
        expect(Math.abs(clip + headOnChest(s))).toBeLessThanOrEqual(lim.headOnChest + EPS);
        expect(splitSum(s)).toBeCloseTo(rest, 9);
      }),
    );
  });

  it('adds up to the turn that was asked for, body included', () => {
    fc.assert(
      fc.property(yawArb, modeArb, (wanted, mode) => {
        const p = planGaze(wanted, mode);
        expect(p.body + splitSum(p.split)).toBeCloseTo(wanted, 9);
      }),
    );
  });

  it('only uses the eyes once every bone is at its limit', () => {
    fc.assert(
      fc.property(yawArb, modeArb, (wanted, mode) => {
        const { split } = planGaze(wanted, mode);
        if (Math.abs(split.eyes) < EPS) return;
        const lim = limitsOf(mode);
        expect(Math.abs(split.spine03)).toBeCloseTo(lim.spine03, 6);
        expect(Math.abs(split.spine05)).toBeCloseTo(lim.spine05, 6);
        expect(Math.abs(headOnChest(split))).toBeCloseTo(lim.headOnChest, 6);
      }),
    );
  });

  it('keeps every part on the side of the target', () => {
    fc.assert(
      fc.property(yawArb, modeArb, (wanted, mode) => {
        const p = planGaze(wanted, mode);
        const s = Math.sign(wanted);
        for (const v of [p.body, p.split.spine03, p.split.spine05, p.split.neck, p.split.head, p.split.eyes]) expect(v * s).toBeGreaterThanOrEqual(-EPS);
      }),
    );
  });

  it('is mirror symmetric', () => {
    fc.assert(
      fc.property(yawArb, modeArb, (wanted, mode) => {
        const a = planGaze(wanted, mode);
        const b = planGaze(-wanted, mode);
        expect(b.body).toBeCloseTo(-a.body, 12);
        expect(b.split.head).toBeCloseTo(-a.split.head, 12);
        expect(b.split.spine03).toBeCloseTo(-a.split.spine03, 12);
      }),
    );
  });

  it('gives the head more of a bigger turn, never less', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: Math.PI, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), modeArb, (a, f, mode) => {
        const small = splitTurn(a * f, mode);
        const big = splitTurn(a, mode);
        expect(headOnChest(big)).toBeGreaterThanOrEqual(headOnChest(small) - EPS);
        expect(big.spine03 + big.spine05).toBeGreaterThanOrEqual(small.spine03 + small.spine05 - EPS);
      }),
    );
  });

  it('turns the body only for a held board look, and never past the open stance', () => {
    fc.assert(
      fc.property(yawArb, modeArb, (wanted, mode) => {
        const b = bodyTurn(wanted, mode);
        if (mode !== 'board') expect(b).toBe(0);
        expect(Math.abs(b)).toBeLessThanOrEqual((65 * Math.PI) / 180 + EPS);
        expect(Math.abs(b)).toBeLessThanOrEqual(Math.abs(wanted) + EPS);
      }),
    );
  });
});
