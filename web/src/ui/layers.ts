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

// One drawer or modal at a time. Opening another replaces the current one.
export function createLayerHost(root: HTMLElement): LayerHost {
  let active: { layer: Layer; el: HTMLElement; spec: LayerSpec } | undefined;
  const listeners = new Set<(id: string | undefined) => void>();

  const notify = () => {
    for (const fn of listeners) fn(active?.layer.id);
  };

  function teardown(entry: NonNullable<typeof active>, restoreFocus: boolean) {
    entry.el.classList.remove('open');
    entry.el.setAttribute('aria-hidden', 'true');
    entry.el.setAttribute('inert', '');
    document.removeEventListener('keydown', onKey, true);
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
      if (active) closeActive(false);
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
      active = { layer, el, spec };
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
