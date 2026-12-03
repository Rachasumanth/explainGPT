import { describe, expect, it } from 'vitest';
import type { Shot } from '../lib/direction';
import {
  candidates, createCameraOperator, explicitFor, hasDrift, MIN_HOLD_MS, moveMs, planHold, pushInMs, PUSH_IN_MAX_MS, PUSH_IN_MIN_MS, shotDistance, subjectOf, travelMs, whileWalking,
  type LineShotContext,
} from './camera-operator';

const ctx = (over: Partial<LineShotContext> = {}): LineShotContext => ({ first: false, cut: false, emotion: 'neutral', pointsAtBoard: false, walking: false, ...over });

function setup(opts: { auto?: boolean; random?: () => number } = {}) {
  const moves: Array<{ shot: Shot; durationMs: number; drift: boolean }> = [];
  const state = { auto: opts.auto ?? true };
  // 0.5 gives an ordinary hold of 4 s over one line, and a key hold of 7.5 s over two lines.
  const op = createCameraOperator({ go: (shot, o) => moves.push({ shot, ...o }), auto: () => state.auto, random: opts.random ?? (() => 0.5) });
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
  it('frames the object by its size', () => {
    expect(candidates(ctx({ equipment: { partCue: false, complex: true } }))).toEqual(['lab_bench', 'object_closeup']);
    expect(candidates(ctx({ equipment: { partCue: true, complex: false } }))[0]).toBe('object_closeup');
    expect(candidates(ctx({ equipment: { partCue: false, complex: false } }))[0]).toBe('object_closeup');
  });
  it('goes wide while she walks, and shows the object instead of her face', () => {
    expect(candidates(ctx({ walking: true }))).toEqual(['wide']);
    expect(candidates(ctx({ emotion: 'amazed', equipment: { partCue: false, complex: false } }))[0]).toBe('object_closeup');
  });
});

describe('over the shoulder (DS-20)', () => {
  it('goes behind her shoulder when she turns to the board, and square on when she faces the class', () => {
    expect(candidates(ctx({ pointsAtBoard: true, turnsToBoard: true }))).toEqual(['ots_board', 'board_focus']);
    // Over her shoulder only while her body is turned: a glance at a highlight leaves her facing the class.
    expect(candidates(ctx({ pointsAtBoard: true, turnsToBoard: false }))).toEqual(['board_focus']);
    expect(candidates(ctx({ pointsAtBoard: true }))).toEqual(['board_focus']);
  });

  it('goes behind her shoulder when she leans toward the table, and uses the bench or the close-up when she does not', () => {
    expect(candidates(ctx({ equipment: { partCue: true, complex: false, leans: true } }))).toEqual(['ots_tool', 'object_closeup']);
    expect(candidates(ctx({ equipment: { partCue: false, complex: true, leans: true } }))).toEqual(['ots_tool', 'lab_bench']);
    for (const complex of [true, false]) {
      for (const partCue of [true, false]) {
        expect(candidates(ctx({ equipment: { partCue, complex, leans: false } }))).not.toContain('ots_tool');
      }
    }
  });

  it('follows her when she turns away from the class and back', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, pointsAtBoard: true, turnsToBoard: false }), 0);
    expect(moves[0]!.shot).toBe('board_focus');
    op.line(ctx({ pointsAtBoard: true, turnsToBoard: true }), 3000);
    expect(moves[1]!.shot).toBe('ots_board');
    op.line(ctx({ pointsAtBoard: true, turnsToBoard: false }), 6000);
    expect(moves[2]!.shot).toBe('board_focus');
  });

  it('leans in over the table only on the line where she leans', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, equipment: { partCue: true, complex: false, leans: false } }), 0);
    op.line(ctx({ equipment: { partCue: true, complex: false, leans: true } }), 3000);
    expect(moves.map((m) => m.shot)).toEqual(['object_closeup', 'ots_tool']);
  });
});

describe('camera operator (DS-12)', () => {
  it('cuts instantly on a beat change that changes the subject, and eases otherwise', () => {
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
    op.line(ctx({ cut: true, explicit: 'ots_board', pointsAtBoard: true, turnsToBoard: true }), 0);
    op.update(60_000);
    expect(moves.map((m) => m.shot)).toEqual(['ots_board']);
  });

  it('squares an over-the-shoulder shot that she is not turned for, and never starts a close shot of her while she is turned to the board', () => {
    expect(explicitFor({ explicit: 'ots_board', turnsToBoard: false })).toBe('board_focus');
    expect(explicitFor({ explicit: 'ots_board', turnsToBoard: true })).toBe('ots_board');
    expect(explicitFor({ explicit: 'teacher_close', turnsToBoard: true })).toBe('ots_board');
    expect(explicitFor({ explicit: 'face_closeup', turnsToBoard: true })).toBe('ots_board');
    expect(explicitFor({ explicit: 'teacher_close', turnsToBoard: false })).toBe('teacher_close');
    const { op, moves } = setup();
    op.line(ctx({ cut: true, explicit: 'teacher_close', pointsAtBoard: true, turnsToBoard: true }), 0);
    expect(moves.map((m) => m.shot)).toEqual(['ots_board']);
  });

  it('does not vary a framing of her into the over-the-shoulder shot while she faces the class', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, emotion: 'amazed' }), 0);
    for (let t = 3000; t < 90_000; t += 3000) {
      op.line(ctx({ emotion: 'neutral' }), t);
      op.update(t + 1500);
    }
    expect(moves.map((m) => m.shot)).not.toContain('ots_board');
  });

  it('does nothing while the student holds a camera tab, and picks up again on reframe (DS-13)', () => {
    const { op, moves, state } = setup({ auto: false });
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

  it('prefers the candidate nearest to the current shot', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, first: true }), 0);
    op.line(ctx({ emotion: 'serious' }), 3000);
    expect(shotDistance('two_shot', moves[1]!.shot)).toBeLessThanOrEqual(shotDistance('two_shot', 'face_closeup'));
  });

  it('never repeats a move to the same shot over a whole lesson of random lines', () => {
    const { op, moves } = setup();
    const emotions = ['neutral', 'amazed', 'curious', 'serious', 'happy'] as const;
    let t = 0;
    for (let i = 0; i < 200; i++) {
      op.line(ctx({ cut: i % 7 === 0, first: i === 0, emotion: emotions[(i * 3) % 5]!, pointsAtBoard: i % 4 === 0, turnsToBoard: i % 8 === 0, walking: i % 11 === 0 }), t);
      t += 700 + ((i * 37) % 3000);
      op.update(t);
    }
    for (let i = 1; i < moves.length; i++) expect(moves[i]!.shot).not.toBe(moves[i - 1]!.shot);
  });
});

describe('hold rhythm (DS-18)', () => {
  it('holds an ordinary shot 3 to 5 s and a key moment 6 to 9 s, over one to three lines and two to three lines', () => {
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      const ordinary = planHold(false, () => r);
      expect(ordinary.holdMs).toBeGreaterThanOrEqual(3000);
      expect(ordinary.holdMs).toBeLessThanOrEqual(5000);
      expect(ordinary.holdLines).toBeGreaterThanOrEqual(1);
      expect(ordinary.holdLines).toBeLessThanOrEqual(3);
      const key = planHold(true, () => r);
      expect(key.holdMs).toBeGreaterThanOrEqual(6000);
      expect(key.holdMs).toBeLessThanOrEqual(9000);
      expect(key.holdLines).toBeGreaterThanOrEqual(2);
    }
    const lines = new Set([0.1, 0.7, 0.95].map((r) => planHold(false, () => r).holdLines));
    expect(lines).toEqual(new Set([1, 2, 3]));
  });

  it('changes the shot on the next line when the hold is one line, and holds one shot across two lines otherwise', () => {
    const one = setup({ random: () => 0.1 });
    one.op.line(ctx({ cut: true }), 0);
    one.op.line(ctx(), 4000);
    expect(one.moves.map((m) => m.shot)).toEqual(['front', 'teacher_close']);

    const two = setup({ random: () => 0.7 });
    two.op.line(ctx({ cut: true }), 0);
    two.op.line(ctx(), 4500);
    expect(two.moves.map((m) => m.shot)).toEqual(['front']);
    two.op.line(ctx(), 9000);
    expect(two.moves.map((m) => m.shot)).toEqual(['front', 'teacher_close']);
  });

  it('does not move before the planned time even when the lines are over', () => {
    const { op, moves } = setup({ random: () => 0.1 });
    op.line(ctx({ cut: true }), 0);
    op.line(ctx(), 2600);
    expect(moves).toHaveLength(1);
  });

  it('holds a key moment longer than an ordinary shot', () => {
    const key = setup();
    key.op.line(ctx({ cut: true, emotion: 'amazed' }), 0);
    key.op.line(ctx({ emotion: 'neutral' }), 4000);
    key.op.line(ctx({ emotion: 'neutral' }), 7000);
    expect(key.moves.map((m) => m.shot)).toEqual(['teacher_close']);
    key.op.line(ctx({ emotion: 'neutral' }), 8000);
    expect(key.moves).toHaveLength(2);

    const plain = setup();
    plain.op.line(ctx({ cut: true }), 0);
    plain.op.line(ctx(), 4000);
    expect(plain.moves).toHaveLength(2);
  });

  it('varies a fitting shot on a long line instead of holding it for ever', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true }), 0);
    op.update(5000);
    expect(moves).toHaveLength(1);
    op.update(6600);
    expect(moves.map((m) => m.shot)).toEqual(['front', 'teacher_close']);
  });
});

describe('no ping-pong (DS-19)', () => {
  it('does not swap two framings of her back and forth', () => {
    const { op, moves } = setup({ random: () => 0.1 });
    let t = 0;
    op.line(ctx({ cut: true }), t);
    for (let i = 0; i < 12; i++) {
      t += 4000;
      op.line(ctx({ emotion: i % 2 ? 'amazed' : 'neutral' }), t);
    }
    expect(moves.length).toBeGreaterThan(3);
    for (let i = 2; i < moves.length; i++) expect(moves[i]!.shot).not.toBe(moves[i - 2]!.shot);
  });

  it('goes on to a third angle after a push-in instead of back to the one it left', () => {
    const { op, moves } = setup({ random: () => 0.1 });
    op.line(ctx({ cut: true }), 0);
    op.line(ctx(), 4000);
    op.line(ctx(), 8000);
    expect(moves.map((m) => m.shot)).toEqual(['front', 'teacher_close', 'hero_angle']);
  });

  it('stays put when the only other framing is the one it came from', () => {
    const { op, moves } = setup({ random: () => 0.1 });
    op.line(ctx({ cut: true, emotion: 'amazed' }), 0);
    op.line(ctx({ emotion: 'neutral' }), 4000);
    op.line(ctx({ emotion: 'neutral' }), 8000);
    const shots = moves.map((m) => m.shot);
    for (let i = 2; i < shots.length; i++) expect(shots[i]).not.toBe(shots[i - 2]);
  });
});

describe('push-in and drift (DS-12)', () => {
  it('moves in on the same subject slowly, and keeps ordinary speed for a change of subject', () => {
    expect(pushInMs('front', 'teacher_close')).toBeGreaterThanOrEqual(PUSH_IN_MIN_MS);
    expect(pushInMs('front', 'face_closeup')).toBeLessThanOrEqual(PUSH_IN_MAX_MS);
    expect(pushInMs('front', 'face_closeup')).toBeGreaterThan(pushInMs('front', 'teacher_close'));
    expect(travelMs('front', 'teacher_close')).toBe(pushInMs('front', 'teacher_close'));
    expect(travelMs('front', 'board_focus')).toBe(moveMs('front', 'board_focus'));
    // Pulling back on the same subject is not a push-in, but it is not a snap either.
    expect(travelMs('teacher_close', 'hero_angle')).toBeGreaterThanOrEqual(1000);
    expect(travelMs('teacher_close', 'hero_angle')).toBeLessThanOrEqual(1200);
  });

  it('pushes in when she gets excited instead of cutting, even on a beat change', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true }), 0);
    op.line(ctx({ cut: true, emotion: 'amazed' }), 3000);
    expect(moves[1]).toMatchObject({ shot: 'teacher_close' });
    expect(moves[1]!.durationMs).toBeGreaterThanOrEqual(PUSH_IN_MIN_MS);
  });

  it('groups the shots by subject', () => {
    expect(subjectOf('front')).toBe('teacher');
    expect(subjectOf('ots_board')).toBe('board');
    expect(subjectOf('ots_tool')).toBe('object');
    expect(subjectOf('two_shot')).toBe('room');
  });
});

describe('cuts on a sentence start (DS-19)', () => {
  it('waits for a sentence start before it applies a shot that waited for its hold', () => {
    const { op, moves } = setup();
    op.line(ctx({ first: true, cut: true }), 0);
    op.line(ctx({ pointsAtBoard: true }), 1000);
    op.update(3000, false);
    op.update(3400, false);
    expect(moves).toHaveLength(1);
    op.update(3800, true);
    expect(moves.map((m) => m.shot)).toEqual(['two_shot', 'board_focus']);
  });

  it('varies a long line only where a sentence starts', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true }), 0);
    for (let t = 6600; t < 9000; t += 50) op.update(t, false);
    expect(moves).toHaveLength(1);
    op.update(9000, true);
    expect(moves).toHaveLength(2);
  });
});

describe('walking to the table (object in frame)', () => {
  const lean = { partCue: true, complex: false, leans: true };

  it('keeps a shoulder or close shot of the object off while she walks, and shows the bench', () => {
    expect(candidates(ctx({ walking: true, equipment: lean }))).toEqual(['lab_bench']);
    expect(candidates(ctx({ walking: true, equipment: { partCue: false, complex: false } }))).toEqual(['lab_bench']);
    expect(candidates(ctx({ walking: false, equipment: lean }))[0]).toBe('ots_tool');
  });
  it('uses the square-on board instead of the shoulder while she walks', () => {
    expect(candidates(ctx({ walking: true, pointsAtBoard: true, turnsToBoard: true }))).toEqual(['board_focus']);
    expect(whileWalking('ots_board')).toBe('board_focus');
    expect(whileWalking('front')).toBe('front');
  });
  it('holds the bench for a shot the beat asked for until she arrives, then cuts to it', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, explicit: 'ots_tool', equipment: lean, walking: true }), 0);
    expect(moves.map((m) => m.shot)).toEqual(['lab_bench']);
    op.update(1000);
    expect(moves).toHaveLength(1);
    op.arrived(3000);
    expect(moves.map((m) => m.shot)).toEqual(['lab_bench', 'ots_tool']);
    op.arrived(9000);
    expect(moves).toHaveLength(2);
  });
  it('moves to the shot the rules give for the line once she has arrived', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, equipment: lean, walking: true }), 0);
    op.arrived(4000);
    expect(moves.map((m) => m.shot)).toEqual(['lab_bench', 'ots_tool']);
  });
  it('keeps holding the bench for a later line that begins before she has arrived', () => {
    const { op, moves } = setup();
    op.line(ctx({ cut: true, equipment: lean, walking: true }), 0);
    op.line(ctx({ equipment: lean }), 3000);
    expect(moves.map((m) => m.shot)).toEqual(['lab_bench']);
    op.arrived(4000);
    expect(moves.map((m) => m.shot)).toEqual(['lab_bench', 'ots_tool']);
    op.line(ctx({ cut: true, equipment: lean }), 9000);
    expect(moves).toHaveLength(2);
  });
  it('does nothing on arrival when the line was not walking, or the camera is on manual', () => {
    const a = setup();
    a.op.line(ctx({ cut: true, equipment: lean }), 0);
    a.op.arrived(4000);
    expect(a.moves.map((m) => m.shot)).toEqual(['ots_tool']);
    const b = setup({ auto: false });
    b.op.arrived(4000);
    expect(b.moves).toHaveLength(0);
  });
});
