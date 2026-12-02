import { describe, expect, it } from 'vitest';
import type { Shot } from '../lib/direction';
import { candidates, createCameraOperator, hasDrift, LONG_HOLD_MS, MIN_HOLD_MS, moveMs, shotDistance, type LineShotContext } from './camera-operator';

const ctx = (over: Partial<LineShotContext> = {}): LineShotContext => ({ first: false, cut: false, emotion: 'neutral', pointsAtBoard: false, walking: false, ...over });

function setup(auto = true) {
  const moves: Array<{ shot: Shot; durationMs: number; drift: boolean }> = [];
  const state = { auto };
  const op = createCameraOperator({ go: (shot, o) => moves.push({ shot, ...o }), auto: () => state.auto });
  return { op, moves, state };
}

describe('shot rules (DS-11)', () => {
  it('opens the lesson with a two-shot or a front shot', () => {
    expect(candidates(ctx({ first: true }))).toEqual(['two_shot', 'front']);
  });
  it('goes close on strong emotion', () => {
    for (const emotion of ['amazed', 'enthusiastic', 'empathetic', 'warm_welcome', 'serious'] as const) {
      expect(candidates(ctx({ emotion }))[0]).toBe('teacher_close');
    }
    expect(candidates(ctx({ emotion: 'neutral' }))[0]).toBe('front');
  });
  it('frames the board when the line points at it', () => {
    expect(candidates(ctx({ pointsAtBoard: true }))).toEqual(['board_focus', 'ots_board']);
  });
  it('frames the object by its size and by whether a part is named', () => {
    expect(candidates(ctx({ equipment: { partCue: false, complex: true } }))).toEqual(['lab_bench', 'ots_tool']);
    expect(candidates(ctx({ equipment: { partCue: true, complex: false } }))[0]).toBe('ots_tool');
    expect(candidates(ctx({ equipment: { partCue: false, complex: false } }))[0]).toBe('object_closeup');
  });
  it('goes wide while she walks, and shows the object instead of her face', () => {
    expect(candidates(ctx({ walking: true }))).toEqual(['wide']);
    expect(candidates(ctx({ emotion: 'amazed', equipment: { partCue: false, complex: false } }))[0]).toBe('object_closeup');
  });
});

describe('camera operator (DS-12)', () => {
  it('cuts instantly on a beat change and eases otherwise', () => {
    const { op, moves } = setup();
    op.line(ctx({ first: true, cut: true }), 0);
    expect(moves[0]).toMatchObject({ shot: 'two_shot', durationMs: 1 });
    op.line(ctx({ pointsAtBoard: true }), MIN_HOLD_MS + 1);
    expect(moves[1]!.durationMs).toBeGreaterThanOrEqual(600);
    expect(moves[1]!.durationMs).toBeLessThanOrEqual(1200);
    op.line(ctx({ cut: true, emotion: 'amazed' }), MIN_HOLD_MS * 2);
    expect(moves[2]).toMatchObject({ shot: 'teacher_close', durationMs: 1 });
  });

  it('holds every shot at least 2.5 s, then applies the shot that waited', () => {
    const { op, moves } = setup();
    op.line(ctx({ first: true, cut: true }), 0);
    op.line(ctx({ pointsAtBoard: true }), 1000);
    expect(moves).toHaveLength(1);
    op.update(2000);
    expect(moves).toHaveLength(1);
    op.update(MIN_HOLD_MS);
    expect(moves).toHaveLength(2);
    expect(moves[1]!.shot).toBe('board_focus');
  });

  it('does not move when the line wants the shot it already has', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true }), 0);
    op.line(ctx(), 3000);
    op.line(ctx(), 4000);
    expect(moves).toHaveLength(1);
  });

  it('swaps to a neighbouring framing when a shot has run too long', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true }), 0);
    expect(moves[0]!.shot).toBe('front');
    op.update(LONG_HOLD_MS + 10);
    expect(moves[1]!.shot).toBe('hero_angle');
    expect(shotDistance('front', 'hero_angle')).toBe(1);
    op.update(2 * LONG_HOLD_MS + 20);
    expect(moves[2]!.shot).toBe('front');
  });

  it('breaks a long board shot with the two-shot instead of another board crop, and goes back on the next board line', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, pointsAtBoard: true }), 0);
    expect(moves[0]!.shot).toBe('board_focus');
    op.update(LONG_HOLD_MS + 10);
    expect(moves[1]!.shot).toBe('two_shot');
    op.line(ctx({ pointsAtBoard: true }), LONG_HOLD_MS + 10 + MIN_HOLD_MS);
    expect(moves[2]!.shot).toBe('board_focus');
  });

  it('prefers the candidate nearest to the current shot', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, first: true }), 0);
    // two_shot to a strong-emotion line: teacher_close and face_closeup, the closer one by framing steps wins
    op.line(ctx({ emotion: 'serious' }), 3000);
    expect(shotDistance('two_shot', moves[1]!.shot)).toBeLessThanOrEqual(shotDistance('two_shot', 'face_closeup'));
  });

  it('takes longer for wider moves, always within 0.6 to 1.2 s', () => {
    expect(moveMs('front', 'hero_angle')).toBe(600);
    expect(moveMs('face_closeup', 'overview')).toBe(1200);
    const shots: Shot[] = ['wide', 'overview', 'front', 'face_closeup', 'table', 'board', 'ots_tool', 'student_pov'];
    for (const a of shots) for (const b of shots) {
      expect(moveMs(a, b)).toBeGreaterThanOrEqual(600);
      expect(moveMs(a, b)).toBeLessThanOrEqual(1200);
    }
    expect(moveMs('front', 'overview')).toBeGreaterThan(moveMs('front', 'hero_angle'));
  });

  it('adds handheld drift on close shots only', () => {
    expect(hasDrift('teacher_close')).toBe(true);
    expect(hasDrift('face_closeup')).toBe(true);
    expect(hasDrift('wide')).toBe(false);
    expect(hasDrift('overview')).toBe(false);
    expect(hasDrift('board')).toBe(false);
  });

  it('keeps a shot the beat director asked for, and does not swap it on a long hold', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, explicit: 'ots_board' }), 0);
    op.update(LONG_HOLD_MS * 3);
    expect(moves.map((m) => m.shot)).toEqual(['ots_board']);
  });

  it('does nothing while the student holds a camera tab, and picks up again on reframe (DS-13)', () => {
    const { op, moves, state } = setup(false);
    op.line(ctx({ cut: true, first: true }), 0);
    op.update(10_000);
    expect(moves).toHaveLength(0);
    state.auto = true;
    op.reframe(10_000);
    expect(moves).toHaveLength(1);
    expect(moves[0]!.shot).toBe('front');
  });

  it('tells when the teacher should look into the lens (DS-14)', () => {
    const { op } = setup();
    op.line(ctx({ cut: true, emotion: 'amazed' }), 0);
    expect(op.looksAtCamera()).toBe(true);
    op.line(ctx({ cut: true, pointsAtBoard: true }), 100);
    expect(op.looksAtCamera()).toBe(false);
  });

  it('never repeats a move to the same shot over a whole lesson of random lines', () => {
    const { op, moves } = setup();
    const emotions = ['neutral', 'amazed', 'curious', 'serious', 'happy'] as const;
    let t = 0;
    for (let i = 0; i < 200; i++) {
      op.line(ctx({ cut: i % 7 === 0, first: i === 0, emotion: emotions[(i * 3) % 5]!, pointsAtBoard: i % 4 === 0, walking: i % 11 === 0 }), t);
      t += 700 + ((i * 37) % 3000);
      op.update(t);
    }
    for (let i = 1; i < moves.length; i++) expect(moves[i]!.shot).not.toBe(moves[i - 1]!.shot);
  });
});
