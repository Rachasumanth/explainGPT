import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createLoadProgress } from './load-progress';

describe('load progress', () => {
  it('weights files by their share of the wait', () => {
    const seen: number[] = [];
    const p = createLoadProgress({ a: 3, b: 1 }, (f) => seen.push(f));
    p.done('a');
    expect(p.fraction()).toBeCloseTo(0.75);
    p.report('b', 50, 100);
    expect(p.fraction()).toBeCloseTo(0.875);
    p.done('b');
    expect(seen.at(-1)).toBe(1);
  });

  it('ignores files it was not told about and totals it cannot use', () => {
    const p = createLoadProgress({ a: 1 }, () => undefined);
    p.report('other', 5, 10);
    p.report('a', 5, 0);
    expect(p.fraction()).toBe(0);
  });

  it('never goes backwards and never passes 1, whatever the loader reports', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.constantFrom('a', 'b', 'c'), fc.integer({ min: -10, max: 500 }), fc.integer({ min: -10, max: 400 }), fc.boolean())), (events) => {
        const seen: number[] = [];
        const p = createLoadProgress({ a: 5, b: 3, c: 1 }, (f) => seen.push(f));
        for (const [file, loaded, total, finish] of events) (finish ? p.done(file) : p.report(file, loaded, total));
        for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]!);
        for (const f of seen) {
          expect(f).toBeGreaterThanOrEqual(0);
          expect(f).toBeLessThanOrEqual(1);
        }
      }),
    );
  });
});
