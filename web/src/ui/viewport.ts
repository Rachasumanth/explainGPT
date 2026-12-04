import { isTouchFirst, keyboardInset, keyboardOpen, layoutFor, type LayoutInfo } from './layout-mode';

export interface ViewportState extends LayoutInfo {
  touch: boolean;
  keyboard: boolean;
  /** Pixels the on-screen keyboard covers. */
  keyboardPx: number;
}

export interface ViewportWatch {
  get(): ViewportState;
  subscribe(fn: (s: ViewportState) => void): () => void;
  dispose(): void;
}

function read(win: Window): ViewportState {
  const vv = win.visualViewport;
  const inset = vv ? keyboardInset({ layoutHeight: win.innerHeight, visualHeight: vv.height, visualTop: vv.offsetTop }) : 0;
  const touch = isTouchFirst({
    coarsePointer: win.matchMedia?.('(pointer: coarse)').matches ?? false,
    noHover: win.matchMedia?.('(hover: none)').matches ?? false,
    maxTouchPoints: win.navigator.maxTouchPoints ?? 0,
  });
  const info = layoutFor({ width: win.innerWidth, height: win.innerHeight });
  // A desktop browser has no on-screen keyboard, so a shrunken visual viewport there is pinch zoom, not a keyboard.
  const keyboard = touch && keyboardOpen(inset);
  return { ...info, touch, keyboard, keyboardPx: keyboard ? inset : 0 };
}

/**
 * RS-1, RS-11: mirrors the viewport into `data-*` attributes and two CSS variables on the root element, so the stylesheet
 * does all the layout and nothing in the page is rebuilt when the window, the orientation or the keyboard changes.
 * `--vvh` and `--vvt` follow the visual viewport, which is what iOS shrinks for the keyboard while `100dvh` stays put.
 */
export function watchViewport(win: Window = window, root: HTMLElement = win.document.documentElement): ViewportWatch {
  const listeners = new Set<(s: ViewportState) => void>();
  let state = read(win);
  let frame = 0;

  function apply(next: ViewportState) {
    root.dataset.layout = next.mode;
    root.dataset.orient = next.orientation;
    root.dataset.nav = next.nav;
    root.dataset.touch = String(next.touch);
    root.dataset.kb = String(next.keyboard);
    const vv = win.visualViewport;
    root.style.setProperty('--vvh', `${Math.round(vv?.height ?? win.innerHeight)}px`);
    root.style.setProperty('--vvt', `${Math.round(vv?.offsetTop ?? 0)}px`);
  }
  apply(state);

  // One update per frame: iOS fires a burst of resize and scroll events while the keyboard slides in.
  const schedule = () => {
    if (frame) return;
    frame = win.requestAnimationFrame(() => {
      frame = 0;
      const next = read(win);
      const changed = JSON.stringify(next) !== JSON.stringify(state);
      state = next;
      apply(next);
      if (changed) for (const fn of listeners) fn(next);
    });
  };

  const vv = win.visualViewport;
  win.addEventListener('resize', schedule);
  win.addEventListener('orientationchange', schedule);
  vv?.addEventListener('resize', schedule);
  vv?.addEventListener('scroll', schedule);
  const media = [win.matchMedia?.('(pointer: coarse)'), win.matchMedia?.('(hover: none)')].filter((m): m is MediaQueryList => !!m);
  for (const m of media) m.addEventListener('change', schedule);

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose() {
      if (frame) win.cancelAnimationFrame(frame);
      frame = 0;
      win.removeEventListener('resize', schedule);
      win.removeEventListener('orientationchange', schedule);
      vv?.removeEventListener('resize', schedule);
      vv?.removeEventListener('scroll', schedule);
      for (const m of media) m.removeEventListener('change', schedule);
      listeners.clear();
    },
  };
}
