// RS-1 to RS-4: which of the three layouts a viewport gets. Pure, so the boundaries can be tested without a browser.
// `viewport.ts` reads the real window and writes the result to `data-*` attributes that the CSS keys on.

export type LayoutMode = 'phone' | 'tablet' | 'desktop';
export type Orientation = 'portrait' | 'landscape';
/** Where the main navigation lives: the left rail, a bar at the bottom, or behind a menu button. */
export type NavPlacement = 'rail' | 'bottom' | 'menu';

export interface ViewportSize {
  width: number;
  height: number;
}

export interface LayoutInfo {
  mode: LayoutMode;
  orientation: Orientation;
  nav: NavPlacement;
  /** The stage sits above the chat (one column) instead of beside it. */
  stacked: boolean;
}

/** Under this width the page is a phone, in portrait or not (RS-1). */
export const PHONE_MAX_WIDTH = 640;
/** From this width up the desktop layout applies (UI-1). */
export const DESKTOP_MIN_WIDTH = 1024;
/** A landscape viewport shorter than this is a phone on its side, whatever its width (RS-4). */
export const PHONE_LANDSCAPE_MAX_HEIGHT = 500;

export function orientationOf({ width, height }: ViewportSize): Orientation {
  return width > height ? 'landscape' : 'portrait';
}

export function layoutFor(size: ViewportSize): LayoutInfo {
  const orientation = orientationOf(size);
  const { width, height } = size;
  if (width >= DESKTOP_MIN_WIDTH) return { mode: 'desktop', orientation, nav: 'rail', stacked: false };
  // A phone on its side: stage large on the left, compact chat on the right, navigation behind a menu button.
  if (orientation === 'landscape' && height < PHONE_LANDSCAPE_MAX_HEIGHT) return { mode: 'phone', orientation, nav: 'menu', stacked: false };
  if (width < PHONE_MAX_WIDTH) return { mode: 'phone', orientation, nav: 'bottom', stacked: true };
  // Tablets keep the rail. Portrait stacks the stage over the chat, landscape puts them side by side (RS-3).
  return { mode: 'tablet', orientation, nav: 'rail', stacked: orientation === 'portrait' };
}

export interface KeyboardInput {
  /** `window.innerHeight`, the layout viewport. */
  layoutHeight: number;
  /** `visualViewport.height`. */
  visualHeight: number;
  /** `visualViewport.offsetTop`, non-zero when the browser scrolled the page up for the keyboard. */
  visualTop: number;
}

/** Share of the layout viewport the on-screen keyboard has to cover before the layout gives way to it. */
export const KEYBOARD_MIN_PX = 120;

/** Pixels the keyboard covers at the bottom of the layout viewport. Never negative, 0 when the numbers do not make sense. */
export function keyboardInset({ layoutHeight, visualHeight, visualTop }: KeyboardInput): number {
  if (![layoutHeight, visualHeight, visualTop].every(Number.isFinite) || layoutHeight <= 0 || visualHeight <= 0) return 0;
  return Math.max(0, Math.min(layoutHeight, layoutHeight - visualHeight - Math.max(0, visualTop)));
}

export const keyboardOpen = (inset: number): boolean => inset >= KEYBOARD_MIN_PX;

export interface TouchInput {
  /** `matchMedia('(pointer: coarse)')`. */
  coarsePointer: boolean;
  /** `matchMedia('(hover: none)')`. */
  noHover: boolean;
  maxTouchPoints: number;
}

/** A touch-first device gets 44 px targets. A desktop with a touch screen and a mouse keeps the compact desktop sizes. */
export function isTouchFirst({ coarsePointer, noHover, maxTouchPoints }: TouchInput): boolean {
  return coarsePointer || (noHover && maxTouchPoints > 0);
}
