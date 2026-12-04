import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DESKTOP_MIN_WIDTH, PHONE_LANDSCAPE_MAX_HEIGHT, PHONE_MAX_WIDTH, keyboardInset, layoutFor } from './layout-mode';

const size = fc.record({ width: fc.integer({ min: 200, max: 4000 }), height: fc.integer({ min: 200, max: 4000 }) });

describe('layout mode properties', () => {
  it('always answers with one consistent layout', () => {
    fc.assert(
      fc.property(size, (s) => {
        const l = layoutFor(s);
        expect(l.orientation).toBe(s.width > s.height ? 'landscape' : 'portrait');
        // The bottom bar and the stacked column belong together, and only the phone has a bar or a menu.
        expect(l.nav === 'bottom').toBe(l.mode === 'phone' && l.stacked);
        expect(l.nav === 'menu').toBe(l.mode === 'phone' && !l.stacked);
        expect(l.nav === 'rail').toBe(l.mode !== 'phone');
        // A desktop is never stacked and a stacked layout is always portrait.
        if (l.mode === 'desktop') expect(l.stacked).toBe(false);
        if (l.stacked) expect(l.orientation).toBe('portrait');
      }),
    );
  });

  it('is desktop exactly from 1024 px wide', () => {
    fc.assert(fc.property(size, (s) => {
    expect(layoutFor(s).mode === 'desktop').toBe(s.width >= DESKTOP_MIN_WIDTH);
  }));
  });

  it('keeps every viewport under 640 px wide a phone', () => {
    fc.assert(fc.property(fc.integer({ min: 200, max: PHONE_MAX_WIDTH - 1 }), fc.integer({ min: 200, max: 4000 }), (width, height) => {
    expect(layoutFor({ width, height }).mode).toBe('phone');
  }));
  });

  it('keeps tablets at 640 to 1023 px wide unless the screen is on its side and short', () => {
    fc.assert(
      fc.property(fc.integer({ min: PHONE_MAX_WIDTH, max: DESKTOP_MIN_WIDTH - 1 }), fc.integer({ min: 200, max: 4000 }), (width, height) => {
        const l = layoutFor({ width, height });
        const sideways = width > height && height < PHONE_LANDSCAPE_MAX_HEIGHT;
        expect(l.mode).toBe(sideways ? 'phone' : 'tablet');
      }),
    );
  });

  it('only gets more room for the stage next to the chat as the viewport widens in portrait', () => {
    // Portrait never goes back from a column to a bar when it gets wider: the modes are ordered phone, tablet, desktop.
    const order = { phone: 0, tablet: 1, desktop: 2 } as const;
    fc.assert(
      fc.property(fc.integer({ min: 200, max: 3999 }), fc.integer({ min: 4000, max: 6000 }), (width, height) => {
        expect(order[layoutFor({ width: width + 1, height }).mode]).toBeGreaterThanOrEqual(order[layoutFor({ width, height }).mode]);
      }),
    );
  });
});

describe('keyboard inset properties', () => {
  it('stays between 0 and the layout height', () => {
    fc.assert(
      fc.property(fc.double({ min: -100, max: 3000, noNaN: true }), fc.double({ min: -100, max: 3000, noNaN: true }), fc.double({ min: -500, max: 1500, noNaN: true }), (layoutHeight, visualHeight, visualTop) => {
        const inset = keyboardInset({ layoutHeight, visualHeight, visualTop });
        expect(inset).toBeGreaterThanOrEqual(0);
        expect(inset).toBeLessThanOrEqual(Math.max(0, layoutHeight));
      }),
    );
  });

  it('grows by exactly what the visual viewport loses', () => {
    fc.assert(
      fc.property(fc.integer({ min: 400, max: 1200 }), fc.integer({ min: 0, max: 300 }), fc.integer({ min: 1, max: 100 }), (layoutHeight, lost, extra) => {
        const a = keyboardInset({ layoutHeight, visualHeight: layoutHeight - lost, visualTop: 0 });
        const b = keyboardInset({ layoutHeight, visualHeight: layoutHeight - lost - extra, visualTop: 0 });
        expect(b - a).toBe(extra);
      }),
    );
  });
});
