import { h, iconButton } from './dom';
import { icon } from './icons';

export interface Layer {
  readonly id: string;
  close(): void;
}

export interface LayerSpec {
  id: string;
  kind: 'drawer' | 'modal';
  title: string;
  /** The control that opened it. Focus goes back here on close (UI-24). */
  opener?: HTMLElement | null;
  /** Wider modal, for the library and the slide view. */
  wide?: boolean;
  build(body: HTMLElement, layer: Layer): void;
  onClose?(): void;
}

export interface LayerHost {
  open(spec: LayerSpec): Layer;
  close(): void;
  currentId(): string | undefined;
  subscribe(fn: (id: string | undefined) => void): () => void;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const CLOSE_MS = 200;
/** How far the header is dragged down before a release closes the sheet (RS-6). */
export const SWIPE_CLOSE_PX = 90;
export const SWIPE_FLING_PX_PER_MS = 0.6;

/** Pure rule for the swipe: far enough, or fast enough in the downward direction. */
export function shouldCloseOnSwipe(dy: number, elapsedMs: number): boolean {
  if (!(dy > 0)) return false;
  return dy >= SWIPE_CLOSE_PX || (dy >= 24 && dy / Math.max(1, elapsedMs) >= SWIPE_FLING_PX_PER_MS);
}

const isPhone = () => document.documentElement.dataset.layout === 'phone';

// One drawer or modal at a time. Opening another replaces the current one.
export function createLayerHost(root: HTMLElement): LayerHost {
  let active: { layer: Layer; el: HTMLElement; spec: LayerSpec; pushed: boolean } | undefined;
  const listeners = new Set<(id: string | undefined) => void>();
  let carryHistory = false;

  const notify = () => {
    for (const fn of listeners) fn(active?.layer.id);
  };

  function teardown(entry: NonNullable<typeof active>, restoreFocus: boolean) {
    entry.el.classList.remove('open');
    entry.el.setAttribute('aria-hidden', 'true');
    entry.el.setAttribute('inert', '');
    document.removeEventListener('keydown', onKey, true);
    // Closing by any other way than the back button takes the history entry back out, so Back does not land on a dead step.
    if (entry.pushed) {
      window.removeEventListener('popstate', onPop);
      // Replacing one sheet with another keeps the single history step it already has.
      if (!carryHistory && window.history.state?.explainLayer === entry.layer.id) window.history.back();
    }
    entry.spec.onClose?.();
    const opener = entry.spec.opener;
    if (restoreFocus && opener && opener.isConnected) opener.focus();
    setTimeout(() => entry.el.remove(), CLOSE_MS);
  }

  function closeActive(restoreFocus = true) {
    const entry = active;
    if (!entry) return;
    active = undefined;
    teardown(entry, restoreFocus);
    notify();
  }

  // The back button closes a sheet on a phone instead of leaving the page (RS-6).
  function onPop() {
    const entry = active;
    if (!entry) return;
    entry.pushed = false;
    closeActive();
  }

  function trackSwipe(head: HTMLElement, panel: HTMLElement, close: () => void) {
    head.addEventListener('pointerdown', (e) => {
      if (!isPhone() || (e.target as HTMLElement).closest('button')) return;
      const startY = e.clientY;
      const startT = e.timeStamp;
      let dy = 0;
      head.setPointerCapture(e.pointerId);
      panel.classList.add('dragging');
      const move = (ev: PointerEvent) => {
        dy = Math.max(0, ev.clientY - startY);
        panel.style.setProperty('--sheet-drag', `${dy}px`);
      };
      const end = (ev: PointerEvent) => {
        head.removeEventListener('pointermove', move);
        head.removeEventListener('pointerup', end);
        head.removeEventListener('pointercancel', end);
        panel.classList.remove('dragging');
        panel.style.removeProperty('--sheet-drag');
        if (ev.type === 'pointerup' && shouldCloseOnSwipe(dy, ev.timeStamp - startT)) close();
      };
      head.addEventListener('pointermove', move);
      head.addEventListener('pointerup', end);
      head.addEventListener('pointercancel', end);
    });
  }

  function onKey(e: KeyboardEvent) {
    if (!active) return;
    if (e.key === 'Escape') {
      // An open menu inside the layer takes the first Escape.
      if (document.querySelector('.menu')) return;
      // An inline editor (thread rename) takes Escape to cancel itself.
      if ((e.target as HTMLElement | null)?.closest?.('[data-handles-escape]')) return;
      e.stopPropagation();
      closeActive();
      return;
    }
    if (e.key !== 'Tab') return;
    const nodes = [...active.el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => !n.hasAttribute('hidden'));
    if (nodes.length === 0) {
      e.preventDefault();
      return;
    }
    const first = nodes[0]!;
    const last = nodes[nodes.length - 1]!;
    const at = document.activeElement;
    if (e.shiftKey && (at === first || !active.el.contains(at))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (at === last || !active.el.contains(at))) {
      e.preventDefault();
      first.focus();
    }
  }

  return {
    open(spec) {
      const hadStep = !!active?.pushed;
      if (active) {
        carryHistory = hadStep;
        closeActive(false);
        carryHistory = false;
      }
      const layer: Layer = { id: spec.id, close: () => { if (active?.layer === layer) closeActive(); } };
      const body = h('div', { class: 'layer-body' });
      const closeBtn = iconButton('Close', icon('close', 20));
      closeBtn.addEventListener('click', () => layer.close());
      const titleId = `layer-title-${spec.id}`;
      const panel = h(
        'div',
        { class: `layer-panel ${spec.kind}${spec.wide ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: -1 },
        h('header', { class: 'layer-head' }, h('h2', { id: titleId, class: 'layer-title' }, spec.title), closeBtn),
        body,
      );
      const backdrop = h('div', { class: 'layer-backdrop' });
      backdrop.addEventListener('click', () => layer.close());
      const el = h('div', { class: `layer ${spec.kind}` }, backdrop, panel);
      root.append(el);
      active = { layer, el, spec, pushed: false };
      if (isPhone()) {
        if (hadStep) window.history.replaceState({ explainLayer: spec.id }, '');
        else window.history.pushState({ explainLayer: spec.id }, '');
        active.pushed = true;
        window.addEventListener('popstate', onPop);
      }
      trackSwipe(panel.querySelector<HTMLElement>('.layer-head')!, panel, () => layer.close());
      spec.build(body, layer);
      document.addEventListener('keydown', onKey, true);
      // Reading the layout first makes the browser paint the closed state, so the transition runs. A frame callback
      // would do the same but can be late while the 3D view is busy.
      void el.offsetWidth;
      el.classList.add('open');
      const first = panel.querySelector<HTMLElement>('input, textarea, select');
      (first ?? panel).focus();
      notify();
      return layer;
    },
    close: () => closeActive(),
    currentId: () => active?.layer.id,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
