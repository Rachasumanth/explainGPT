import { describe, expect, it } from 'vitest';
import { layoutFor, visibleRows } from './grid';

describe('layoutFor', () => {
  it('fills the width with equal cards and at least one column', () => {
    for (const w of [120, 400, 800, 1080, 1900]) {
      const l = layoutFor(w);
      expect(l.cols).toBeGreaterThanOrEqual(1);
      expect(l.cols * l.cardW + (l.cols - 1) * 12).toBeCloseTo(w, 5);
    }
  });
  it('does not shrink cards below the minimum when there is room', () => {
    expect(layoutFor(1080).cardW).toBeGreaterThanOrEqual(210);
  });
});

describe('visibleRows', () => {
  it('returns the on-screen rows plus one buffer row each side, clamped to the list', () => {
    expect(visibleRows(0, 600, 200, 100)).toEqual([0, 3]);
    expect(visibleRows(1000, 600, 200, 100)).toEqual([4, 8]);
    expect(visibleRows(19000, 600, 200, 100)).toEqual([94, 98]);
  });
  it('windows a 1500 item list down to a few dozen cards', () => {
    const { cols, rowH } = layoutFor(1080);
    const [a, b] = visibleRows(50_000, 900, rowH, Math.ceil(1500 / cols));
    expect((b - a + 1) * cols).toBeLessThan(60);
  });
});
