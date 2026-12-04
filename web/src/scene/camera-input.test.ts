import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ORBIT_PER_PX, TAP, ZOOM_LIMITS, clampZoom, createGestureTracker, pinchZoom, type PointerSample } from './camera-input';

function rig(accepts = () => true) {
  const log: string[] = [];
  let zoom = 1;
  const orbit = { dx: 0, dy: 0 };
  const tracker = createGestureTracker({
    orbit: (dx, dy) => { orbit.dx += dx; orbit.dy += dy; },
    zoom: (z) => { zoom = z; log.push(`zoom ${z.toFixed(2)}`); },
    reset: () => { zoom = 1; log.push('reset'); },
    currentZoom: () => zoom,
    accepts,
  });
  const ev = (type: PointerSample['type'], id: number, x: number, y: number, t: number, kind = 'touch'): PointerSample => ({ type, id, kind, x, y, t });
  return { tracker, ev, log, orbit, zoom: () => zoom };
}

describe('pinch zoom', () => {
  it('shrinks the camera distance when the fingers spread, and stays inside the limits', () => {
    expect(pinchZoom(1, 100, 200)).toBeCloseTo(0.6, 5);
    expect(pinchZoom(1, 100, 125)).toBeCloseTo(0.8, 5);
    expect(pinchZoom(1, 100, 50)).toBe(ZOOM_LIMITS.max);
  });

  it('keeps every result inside the limits for any finger distances and any start', () => {
    fc.assert(
      fc.property(fc.double({ min: -5, max: 5, noNaN: true }), fc.double({ min: -10, max: 4000, noNaN: true }), fc.double({ min: -10, max: 4000, noNaN: true }), (start, a, b) => {
        const z = pinchZoom(start, a, b);
        expect(z).toBeGreaterThanOrEqual(ZOOM_LIMITS.min);
        expect(z).toBeLessThanOrEqual(ZOOM_LIMITS.max);
      }),
    );
    expect(clampZoom(Number.NaN)).toBe(1);
  });
});

describe('gesture tracker', () => {
  it('turns one finger into orbit movement', () => {
    const r = rig();
    r.tracker.feed(r.ev('down', 1, 100, 100, 0));
    r.tracker.feed(r.ev('move', 1, 120, 90, 16));
    r.tracker.feed(r.ev('move', 1, 150, 90, 32));
    expect(r.orbit).toEqual({ dx: 50, dy: -10 });
    expect(r.tracker.active()).toBe(true);
    r.tracker.feed(r.ev('up', 1, 150, 90, 48));
    expect(r.tracker.active()).toBe(false);
    expect(ORBIT_PER_PX.yaw).toBeGreaterThan(0);
  });

  it('pinches with two fingers and does not orbit while it does', () => {
    const r = rig();
    r.tracker.feed(r.ev('down', 1, 100, 100, 0));
    r.tracker.feed(r.ev('down', 2, 200, 100, 5));
    r.tracker.feed(r.ev('move', 2, 300, 100, 20));
    expect(r.zoom()).toBeCloseTo(0.6, 2);
    expect(r.orbit).toEqual({ dx: 0, dy: 0 });
  });

  it('carries on as an orbit when one of two fingers lifts, from where it is', () => {
    const r = rig();
    r.tracker.feed(r.ev('down', 1, 100, 100, 0));
    r.tracker.feed(r.ev('down', 2, 200, 100, 5));
    r.tracker.feed(r.ev('up', 2, 200, 100, 30));
    r.tracker.feed(r.ev('move', 1, 110, 100, 40));
    expect(r.orbit.dx).toBe(10);
  });

  it('resets on a double tap and not on a slow second tap, a drag or a tap far away', () => {
    const r = rig();
    const tap = (x: number, y: number, t: number) => {
      r.tracker.feed(r.ev('down', 1, x, y, t));
      r.tracker.feed(r.ev('up', 1, x, y, t + 60));
    };
    tap(100, 100, 0);
    tap(104, 98, 200);
    expect(r.log).toEqual(['reset']);
    tap(100, 100, 1000);
    tap(100, 100, 1000 + TAP.doubleMs + 200);
    tap(100, 100, 3000);
    tap(300, 300, 3200);
    expect(r.log).toEqual(['reset']);
    // A drag between two taps breaks the pair.
    tap(100, 100, 5000);
    r.tracker.feed(r.ev('down', 1, 100, 100, 5100));
    r.tracker.feed(r.ev('move', 1, 160, 100, 5120));
    r.tracker.feed(r.ev('up', 1, 160, 100, 5140));
    tap(160, 100, 5200);
    expect(r.log).toEqual(['reset']);
  });

  it('ignores pointers the camera does not accept', () => {
    const r = rig((() => false) as () => boolean);
    r.tracker.feed(r.ev('down', 1, 0, 0, 0, 'mouse'));
    r.tracker.feed(r.ev('move', 1, 50, 0, 10, 'mouse'));
    expect(r.orbit.dx).toBe(0);
  });

  it('survives any sequence of events without throwing or leaving a pointer stuck', () => {
    const sample = fc.record({
      type: fc.constantFrom('down', 'move', 'up', 'cancel'),
      id: fc.integer({ min: 0, max: 3 }),
      kind: fc.constantFrom('touch', 'mouse', 'pen'),
      x: fc.integer({ min: -50, max: 500 }),
      y: fc.integer({ min: -50, max: 500 }),
      t: fc.integer({ min: 0, max: 100000 }),
    });
    fc.assert(
      fc.property(fc.array(sample, { maxLength: 80 }), (events) => {
        const r = rig();
        for (const e of events) r.tracker.feed(e as PointerSample);
        for (const id of [0, 1, 2, 3]) r.tracker.feed({ type: 'cancel', id, kind: 'touch', x: 0, y: 0, t: 200000 });
        expect(r.tracker.active()).toBe(false);
        expect(r.zoom()).toBeGreaterThanOrEqual(ZOOM_LIMITS.min);
        expect(r.zoom()).toBeLessThanOrEqual(ZOOM_LIMITS.max);
      }),
    );
  });
});
