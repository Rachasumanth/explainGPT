import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { EMOTIONS } from '../lib/schema';
import { SHOTS, type Shot } from '../lib/direction';
import { createCameraOperator, MIN_HOLD_MS, PUSH_IN_MAX_MS, PUSH_IN_MIN_MS, subjectOf, type LineShotContext } from './camera-operator';

const lineArb = fc.record({
  first: fc.boolean(),
  cut: fc.boolean(),
  explicit: fc.option(fc.constantFrom(...SHOTS), { nil: undefined }),
  emotion: fc.constantFrom(...EMOTIONS),
  pointsAtBoard: fc.boolean(),
  turnsToBoard: fc.boolean(),
  equipment: fc.option(fc.record({ partCue: fc.boolean(), complex: fc.boolean(), leans: fc.boolean() }), { nil: undefined }),
  walking: fc.boolean(),
});
const stepArb = fc.record({ ctx: lineArb, gapMs: fc.integer({ min: 0, max: 9000 }), idleMs: fc.integer({ min: 0, max: 9000 }), sentenceStart: fc.boolean() });
type Step = { ctx: LineShotContext; gapMs: number; idleMs: number; sentenceStart: boolean };

function run(input: Step[], seed = 0.5) {
  // `first` is the opening line of a lesson. It never comes in the middle of one.
  const steps = input.map((s, i) => (i === 0 ? s : { ...s, ctx: { ...s.ctx, first: false } }));
  const moves: Array<{ step: number; at: number; shot: Shot; durationMs: number; cut: boolean; viaUpdate: boolean; sentenceStart: boolean }> = [];
  let t = 0;
  let cutNext = false;
  let inUpdate = false;
  let boundary = true;
  let stepNo = 0;
  // A small deterministic stream, so a failing case replays.
  let n = seed;
  const random = () => (n = (n * 9301 + 0.49297) % 1);
  const op = createCameraOperator({
    go: (shot, o) => moves.push({ step: stepNo, at: t, shot, durationMs: o.durationMs, cut: cutNext, viaUpdate: inUpdate, sentenceStart: boundary }),
    auto: () => true,
    random,
  });
  for (const s of steps) {
    stepNo++;
    t += s.gapMs;
    cutNext = s.ctx.cut;
    op.line(s.ctx, t);
    t += s.idleMs;
    cutNext = false;
    inUpdate = true;
    boundary = s.sentenceStart;
    op.update(t, s.sentenceStart);
    inUpdate = false;
    boundary = true;
  }
  return moves;
}

describe('camera operator invariants (DS-12, DS-18, DS-19)', () => {
  it('holds every shot 2.5 s unless the move is a cut on a beat change', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 1, maxLength: 60 }), fc.double({ min: 0, max: 0.999, noNaN: true }), (steps, seed) => {
        const moves = run(steps, seed);
        for (let i = 1; i < moves.length; i++) {
          if (!moves[i]!.cut) expect(moves[i]!.at - moves[i - 1]!.at).toBeGreaterThanOrEqual(MIN_HOLD_MS);
        }
      }),
    );
  });

  it('moves in one of three ways: a 1 ms cut, an ease of 0.6 to 1.2 s, or a push-in of 1.8 to 3.2 s', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 1, maxLength: 60 }), (steps) => {
        const moves = run(steps);
        moves.forEach((m, i) => {
          if (m.durationMs === 1) expect(i === 0 || m.cut).toBe(true);
          else {
            const ease = m.durationMs >= 600 && m.durationMs <= 1200;
            const pushIn = m.durationMs >= PUSH_IN_MIN_MS && m.durationMs <= PUSH_IN_MAX_MS;
            expect(ease || pushIn).toBe(true);
          }
        });
      }),
    );
  });

  it('only cuts when the subject changes', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 2, maxLength: 60 }), (steps) => {
        const moves = run(steps);
        for (let i = 1; i < moves.length; i++) {
          if (moves[i]!.durationMs === 1) expect(subjectOf(moves[i]!.shot)).not.toBe(subjectOf(moves[i - 1]!.shot));
        }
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

  it('does not go back to the framing of her it just left, unless the director asked for it', () => {
    const rules = lineArb.map((c) => ({ ...c, explicit: undefined }));
    fc.assert(
      fc.property(fc.array(fc.record({ ctx: rules, gapMs: fc.integer({ min: 0, max: 9000 }), idleMs: fc.integer({ min: 0, max: 9000 }), sentenceStart: fc.boolean() }), { minLength: 3, maxLength: 60 }), (steps) => {
        const moves = run(steps);
        for (let i = 2; i < moves.length; i++) {
          const [a, b, c] = [moves[i - 2]!.shot, moves[i - 1]!.shot, moves[i]!.shot];
          if (subjectOf(a) === 'teacher' && subjectOf(b) === 'teacher' && subjectOf(c) === 'teacher') expect(c).not.toBe(a);
        }
      }),
    );
  });

  it('only moves in the middle of a line when a sentence starts', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 1, maxLength: 60 }), (steps) => {
        for (const m of run(steps)) if (m.viaUpdate) expect(m.sentenceStart).toBe(true);
      }),
    );
  });

  it('goes over her shoulder only on a line where her body is turned to the board', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 1, maxLength: 60 }), (steps) => {
        const fixed = steps.map((s, i) => (i === 0 ? s : { ...s, ctx: { ...s.ctx, first: false } }));
        for (const m of run(steps)) {
          if (m.shot === 'ots_board') expect(fixed[m.step - 1]!.ctx.turnsToBoard).toBe(true);
        }
      }),
    );
  });

  it('never moves in on her face on a line where her body is turned to the board', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 1, maxLength: 60 }), (steps) => {
        const fixed = steps.map((s, i) => (i === 0 ? s : { ...s, ctx: { ...s.ctx, first: false } }));
        for (const m of run(steps)) {
          const c = fixed[m.step - 1]!.ctx;
          // The opening line and a walk are framed by their own rules.
          if (c.turnsToBoard && c.pointsAtBoard && !c.first && !c.equipment && !c.walking) expect(['teacher_close', 'face_closeup']).not.toContain(m.shot);
        }
      }),
    );
  });
});
