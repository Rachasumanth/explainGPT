import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CHAT_MIN_PX, STAGE_MIN_PX, chatWidthPx, initialsOf, isWide, pctFromDrag } from './layout';
import { CHAT_PCT } from './prefs';

describe('layout math', () => {
  it('shows about 38% for the chat and never less than 380px', () => {
    expect(chatWidthPx(0.38, 1384)).toBeCloseTo(525.9, 0);
    expect(chatWidthPx(0.38, 900)).toBe(CHAT_MIN_PX);
  });

  it('leaves the stage at least its minimum width when the window allows it', () => {
    fc.assert(fc.property(fc.integer({ min: 800, max: 3000 }), fc.double({ min: CHAT_PCT.min, max: CHAT_PCT.max, noNaN: true }), (w, pct) => {
      const chat = chatWidthPx(pct, w);
      expect(chat).toBeGreaterThanOrEqual(CHAT_MIN_PX);
      expect(w - chat).toBeGreaterThanOrEqual(STAGE_MIN_PX);
    }));
  });

  it('turns a drag into a stored share that stays in bounds, for both sides', () => {
    fc.assert(fc.property(fc.integer({ min: 800, max: 3000 }), fc.integer({ min: -200, max: 3200 }), fc.constantFrom('right', 'left'), (w, x, side) => {
      const pct = pctFromDrag(x, w, side);
      expect(pct).toBeGreaterThanOrEqual(CHAT_PCT.min);
      expect(pct).toBeLessThanOrEqual(CHAT_PCT.max);
    }));
    expect(pctFromDrag(600, 1200, 'right')).toBeCloseTo(0.5);
    expect(pctFromDrag(600, 1200, 'left')).toBeCloseTo(0.5);
    expect(pctFromDrag(900, 1200, 'left')).toBeCloseTo(CHAT_MIN_PX / 1200 > CHAT_PCT.min ? CHAT_MIN_PX / 1200 : CHAT_PCT.min);
  });

  it('switches layout at 1024px', () => {
    expect(isWide(1023)).toBe(false);
    expect(isWide(1024)).toBe(true);
  });
});

describe('avatar initials', () => {
  it('uses the first letters of the address and G for guests', () => {
    expect(initialsOf('ann.lee@example.com')).toBe('AL');
    expect(initialsOf('bob@example.com')).toBe('BO');
    expect(initialsOf('x@example.com')).toBe('X');
    expect(initialsOf(undefined)).toBe('G');
    expect(initialsOf('@x.com')).toBe('G');
  });
});
