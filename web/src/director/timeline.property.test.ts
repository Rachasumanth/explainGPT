import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { EMOTIONS, GESTURES } from '../lib/schema';
import { buildLine } from './timeline';

const cueArb = fc.record({
  action: fc.stringMatching(/^[a-z_]{1,20}$/),
  part: fc.option(fc.stringMatching(/^[a-z_]{1,20}$/), { nil: undefined }),
});
const lineArb = fc.record({
  text: fc.string({ minLength: 2, maxLength: 300 }),
  emotion: fc.constantFrom(...EMOTIONS),
  gesture: fc.constantFrom(...GESTURES),
  equipment: fc.array(cueArb, { maxLength: 3 }),
  highlight: fc.option(fc.integer({ min: 0, max: 20 }), { nil: undefined }),
});

describe('line timeline invariants (DS-15)', () => {
  it('keeps every cue inside the line, in time order, with every cue the line asked for', () => {
    fc.assert(
      fc.property(lineArb, fc.double({ min: 0.5, max: 1.5, noNaN: true }), (line, rate) => {
        const t = buildLine(line, 0, rate);
        const times = t.cues.map((c) => c.atMs);
        expect(times).toEqual([...times].sort((a, b) => a - b));
        for (const ms of times) {
          expect(ms).toBeGreaterThanOrEqual(0);
          expect(ms).toBeLessThanOrEqual(Math.max(0, t.lip.totalMs));
        }
        expect(t.cues.filter((c) => c.action.kind === 'equipment')).toHaveLength(line.equipment.length);
        expect(t.cues.filter((c) => c.action.kind === 'gesture')).toHaveLength(1);
        expect(t.cues.filter((c) => c.action.kind === 'highlight')).toHaveLength(line.highlight === undefined ? 0 : 1);
      }),
    );
  });
});
