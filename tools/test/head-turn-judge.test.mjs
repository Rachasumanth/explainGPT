import { describe, expect, it } from 'vitest';
import { judge } from '../measure-head-turn.mjs';

const at = (t, over = {}) => ({ t, look: 'student', glance: false, shot: 'front', walking: false, rootYawDeg: 0, headVsChestDeg: 0, faceToCameraDeg: 0, beat: '', ...over });
const run = (n, f) => Array.from({ length: n }, (_, i) => at(i * 200, f(i)));

describe('head turn judge', () => {
  it('passes a head that stays inside 25 degrees of the chest', () => {
    expect(judge(run(50, () => ({ headVsChestDeg: 24 }))).ok).toBe(true);
  });

  it('fails a head held at 40 degrees on a board look', () => {
    const r = judge(run(60, () => ({ look: 'board', headVsChestDeg: 40, shot: 'ots_board' })));
    expect(r.ok).toBe(false);
    expect(r.boardSamplesOverLimit).toBeGreaterThan(0);
  });

  it('lets a glance swing the head, but not past its window', () => {
    const samples = run(40, (i) => (i >= 5 && i < 12 ? { look: 'board', glance: true, headVsChestDeg: 35 } : {}));
    expect(judge(samples).ok).toBe(true);
    expect(judge(run(40, () => ({ look: 'board', headVsChestDeg: 35 }))).ok).toBe(false);
  });

  it('fails a face that stays off the lens in a close shot, but not while she turns to it', () => {
    expect(judge(run(30, () => ({ look: 'camera', shot: 'teacher_close', faceToCameraDeg: 9 }))).ok).toBe(false);
    expect(judge(run(30, (i) => ({ look: 'camera', shot: 'teacher_close', faceToCameraDeg: i < 3 ? 9 : 1 }))).ok).toBe(true);
  });

  it('does not exempt an equipment look', () => {
    expect(judge(run(30, () => ({ look: 'equipment', headVsChestDeg: 36 }))).ok).toBe(false);
  });
});
