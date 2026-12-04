// RS-7: one finger orbits, two fingers pinch, a double tap puts the view back. Pure: pointer events go in as plain
// objects, the camera director reads the results. That keeps the gesture rules testable without a browser.

export const ZOOM_LIMITS = { min: 0.6, max: 1.5 } as const;
/** Radians of orbit per pixel dragged. */
export const ORBIT_PER_PX = { yaw: 0.0045, pitch: 0.0035 } as const;
export const TAP = { maxMs: 280, maxMovePx: 10, doubleMs: 320, doublePx: 36 } as const;

export const clampZoom = (z: number): number => (Number.isFinite(z) ? Math.min(ZOOM_LIMITS.max, Math.max(ZOOM_LIMITS.min, z)) : 1);

/** Fingers moving apart bring the camera closer, so the distance multiplier shrinks by the ratio the fingers grew. */
export function pinchZoom(startZoom: number, startDistance: number, distance: number): number {
  if (!(startDistance > 0) || !(distance > 0)) return clampZoom(startZoom);
  return clampZoom(startZoom * (startDistance / distance));
}

export interface PointerSample {
  type: 'down' | 'move' | 'up' | 'cancel';
  id: number;
  /** 'mouse', 'touch' or 'pen'. */
  kind: string;
  x: number;
  y: number;
  /** Milliseconds on any steady clock. */
  t: number;
}

export interface GestureHandlers {
  /** Pointer movement in pixels since the last event, from a single finger. */
  orbit(dx: number, dy: number): void;
  zoom(zoom: number): void;
  reset(): void;
  currentZoom(): number;
  /** Whether a pointer of this kind may move the camera right now. Touch always may, a mouse only while orbiting is on. */
  accepts(kind: string): boolean;
}

export interface GestureTracker {
  feed(e: PointerSample): void;
  /** True while a finger or button is down on the stage and moving the camera. */
  active(): boolean;
}

export function createGestureTracker(h: GestureHandlers): GestureTracker {
  const down = new Map<number, { x: number; y: number; startX: number; startY: number; startT: number; kind: string }>();
  let pinch: { distance: number; zoom: number } | null = null;
  let lastTap: { x: number; y: number; t: number } | null = null;
  let moved = false;

  const distance = () => {
    const [a, b] = [...down.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  return {
    active: () => down.size > 0 && moved,
    feed(e) {
      if (e.type === 'down') {
        if (!h.accepts(e.kind)) return;
        down.set(e.id, { x: e.x, y: e.y, startX: e.x, startY: e.y, startT: e.t, kind: e.kind });
        if (down.size === 1) moved = false;
        if (down.size === 2) pinch = { distance: distance(), zoom: h.currentZoom() };
        return;
      }
      const p = down.get(e.id);
      if (!p) return;
      if (e.type === 'move') {
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        p.x = e.x;
        p.y = e.y;
        if (Math.hypot(e.x - p.startX, e.y - p.startY) > TAP.maxMovePx) moved = true;
        if (down.size === 1) h.orbit(dx, dy);
        else if (down.size === 2 && pinch) h.zoom(pinchZoom(pinch.zoom, pinch.distance, distance()));
        return;
      }
      // up or cancel
      down.delete(e.id);
      pinch = null;
      if (down.size === 1) {
        // Lifting one of two fingers: the other carries on as an orbit from where it is.
        const rest = [...down.values()][0]!;
        rest.startX = rest.x;
        rest.startY = rest.y;
        moved = true;
        return;
      }
      if (down.size > 0) return;
      const wasTap = e.type === 'up' && !moved && e.t - p.startT <= TAP.maxMs;
      moved = false;
      if (!wasTap) {
        lastTap = null;
        return;
      }
      if (lastTap && e.t - lastTap.t <= TAP.doubleMs && Math.hypot(e.x - lastTap.x, e.y - lastTap.y) <= TAP.doublePx) {
        lastTap = null;
        h.reset();
      } else {
        lastTap = { x: e.x, y: e.y, t: e.t };
      }
    },
  };
}
