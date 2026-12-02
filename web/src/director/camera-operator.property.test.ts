import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { EMOTIONS } from '../lib/schema';
import { SHOTS, type Shot } from '../lib/direction';
import { createCameraOperator, MIN_HOLD_MS, type LineShotContext } from './camera-operator';

const lineArb = fc.record({
  first: fc.boolean(),
  cut: fc.boolean(),
  explicit: fc.option(fc.constantFrom(...SHOTS), { nil: undefined }),
  emotion: fc.constantFrom(...EMOTIONS),
  pointsAtBoard: fc.boolean(),
  equipment: fc.option(fc.record({ partCue: fc.boolean(), complex: fc.boolean() }), { nil: undefined }),
  walking: fc.boolean(),
});
const stepArb = fc.record({ ctx: lineArb, gapMs: fc.integer({ min: 0, max: 9000 }), idleMs: fc.integer({ min: 0, max: 9000 }) });

function run(steps: Array<{ ctx: LineShotContext; gapMs: number; idleMs: number }>) {
  const moves: Array<{ at: number; shot: Shot; durationMs: number; cut: boolean }> = [];
  let t = 0;
  let cutNext = false;
  const op = createCameraOperator({ go: (shot, o) => moves.push({ at: t, shot, durationMs: o.durationMs, cut: cutNext }), auto: () => true });
  for (const s of steps) {
    t += s.gapMs;
    cutNext = s.ctx.cut;
    op.line(s.ctx, t);
    t += s.idleMs;
    cutNext = false;
    op.update(t);
  }
  return moves;
}

describe('camera operator invariants (DS-12)', () => {
  it('holds every shot 2.5 s unless the move is a cut on a beat change', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 1, maxLength: 60 }), (steps) => {
        const moves = run(steps);
        for (let i = 1; i < moves.length; i++) {
          if (!moves[i]!.cut) expect(moves[i]!.at - moves[i - 1]!.at).toBeGreaterThanOrEqual(MIN_HOLD_MS);
        }
      }),
    );
  });

  it('eases every move over 0.6 to 1.2 s and cuts in 1 ms, and only a beat change cuts after the first move', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 1, maxLength: 60 }), (steps) => {
        const moves = run(steps);
        moves.forEach((m, i) => {
          if (m.durationMs === 1) expect(i === 0 || m.cut).toBe(true);
          else {
            expect(m.durationMs).toBeGreaterThanOrEqual(600);
            expect(m.durationMs).toBeLessThanOrEqual(1200);
          }
        });
      }),
    );
  });

  it('never moves to the shot it already has', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 1, maxLength: 60 }), (steps) => {
        const moves = run(steps);
        for (let i = 1; i < moves.length; i++) expect(moves[i]!.shot).not.toBe(moves[i - 1]!.shot);
      }),
    );
  });
});
