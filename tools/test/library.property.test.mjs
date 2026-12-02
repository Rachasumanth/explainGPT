import fc from 'fast-check';
import { describe, it } from 'vitest';
import { planPacks } from '../anim/pack-plan.mjs';
import { pickWindow } from '../anim/windows.mjs';

describe('window choice (property)', () => {
  const modes = fc.oneof(fc.constantFrom('start', 'end', 'jump', 'active', 'calm'), fc.double({ min: -5, max: 50, noNaN: true }));
  it('always returns a window that lies inside the source clip', () => {
    fc.assert(fc.property(
      fc.double({ min: 0.5, max: 60, noNaN: true }), fc.double({ min: 0.1, max: 1, noNaN: true }), modes, fc.integer({ min: 0, max: 4 }),
      fc.array(fc.double({ min: 0, max: 3, noNaN: true }), { minLength: 5, maxLength: 200 }),
      (dur, share, at, rank, series) => {
        const rate = 10;
        const n = Math.max(2, Math.floor(dur * rate) + 1);
        const pad = (i) => series[i % series.length];
        const info = { dur, rate, height: Array.from({ length: n }, (_, i) => pad(i)), energy: Array.from({ length: n }, (_, i) => pad(i + 3)) };
        const w = dur * share;
        const t0 = pickWindow(info, w, at, rank);
        return t0 >= 0 && t0 + w <= dur + 1e-9;
      },
    ));
  });
});

describe('pack plan (property)', () => {
  const entry = fc.record({
    intent: fc.constantFrom('idle', 'walk', 'emphasize', 'trace', 'open'),
    category: fc.constantFrom('lesson_core', 'core_teacher', 'daily', 'conversational', 'locomotion', 'seated', 'dance', 'reaction', 'greeting', 'idle_posture', 'talk_gesture'),
  });
  it('keeps every clip in exactly one pack, whatever the mix of categories', () => {
    fc.assert(fc.property(fc.array(entry, { maxLength: 300 }), (list) => {
      const entries = list.map((e, i) => ({ ...e, name: `clip_${i}` }));
      const all = planPacks(entries).flatMap((p) => [...p.names]);
      return all.length === entries.length && new Set(all).size === entries.length;
    }));
  });
});
