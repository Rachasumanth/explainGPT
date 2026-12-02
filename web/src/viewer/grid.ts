import type { CatalogEntry } from '../scene/api';
import { h } from '../ui/dom';
import { THUMB_H, THUMB_W, type Thumbs } from './thumbs';

const MIN_CARD_W = 210;
const GAP = 12;
const INFO_H = 74;
const BUFFER_ROWS = 1;

export interface Grid {
  el: HTMLElement;
  setEntries(entries: readonly CatalogEntry[]): void;
  /** Redraws the card of `id`, called when its thumbnail finished or failed. */
  refresh(id: string): void;
  /** Marks the open item so its card keeps a highlight. */
  setActive(id: string | null): void;
  /** Scrolls so the card of `id` is visible, used when arrow keys move through the list. */
  reveal(id: string): void;
  relayout(): void;
  dispose(): void;
}

interface Layout { cols: number; cardW: number; rowH: number }

export function layoutFor(width: number): Layout {
  const cols = Math.max(1, Math.floor((width + GAP) / (MIN_CARD_W + GAP)));
  const cardW = (width - GAP * (cols - 1)) / cols;
  return { cols, cardW, rowH: Math.round((cardW * THUMB_H) / THUMB_W) + INFO_H + GAP };
}

/** Index range of rows that must exist for a scroll position, with a buffer on each side. */
export function visibleRows(scrollTop: number, viewH: number, rowH: number, rowCount: number): [number, number] {
  const first = Math.max(0, Math.floor(scrollTop / rowH) - BUFFER_ROWS);
  const last = Math.min(rowCount - 1, Math.ceil((scrollTop + viewH) / rowH) + BUFFER_ROWS - 1);
  return [first, last];
}

interface Card { el: HTMLButtonElement; canvas: HTMLCanvasElement; note: HTMLElement }

export function createGrid(o: { thumbs: Thumbs; onOpen(id: string): void }): Grid {
  const sizer = h('div', { class: 'grid-sizer' });
  const el = h('div', { class: 'grid', tabindex: -1 }, sizer);
  let entries: readonly CatalogEntry[] = [];
  let layout = layoutFor(800);
  let active: string | null = null;
  const cards = new Map<number, Card>();
  const byId = new Map<string, Card>();

  function paint(entry: CatalogEntry, card: Card) {
    const err = o.thumbs.error(entry.id);
    card.el.classList.toggle('failed', !!err);
    card.note.textContent = err ?? '';
    const bmp = o.thumbs.peek(entry.id);
    const ctx = card.canvas.getContext('2d');
    if (bmp && ctx) ctx.drawImage(bmp, 0, 0, card.canvas.width, card.canvas.height);
    card.canvas.classList.toggle('ready', !!bmp);
  }

  function build(entry: CatalogEntry): Card {
    const canvas = h('canvas', { class: 'thumb', width: THUMB_W, height: THUMB_H });
    const note = h('div', { class: 'card-error' });
    const el = h('button', { class: 'card', type: 'button', 'data-id': entry.id },
      canvas,
      h('div', { class: 'card-name', title: entry.name }, entry.name),
      h('div', { class: 'card-meta' }, h('span', { class: 'chip' }, entry.family), h('span', { class: 'card-id' }, entry.id)),
      note,
    );
    el.addEventListener('click', () => o.onOpen(entry.id));
    return { el, canvas, note };
  }

  function render() {
    const rowCount = Math.ceil(entries.length / layout.cols);
    sizer.style.height = `${Math.max(0, rowCount * layout.rowH - GAP)}px`;
    const [r0, r1] = visibleRows(el.scrollTop, el.clientHeight, layout.rowH, rowCount);
    const from = r0 * layout.cols;
    const to = Math.min(entries.length, (r1 + 1) * layout.cols);

    for (const [i, c] of cards) {
      if (i >= from && i < to) continue;
      c.el.remove();
      cards.delete(i);
      byId.delete(c.el.dataset.id ?? '');
    }
    for (let i = from; i < to; i++) {
      const entry = entries[i] as CatalogEntry;
      let c = cards.get(i);
      if (!c) {
        c = build(entry);
        cards.set(i, c);
        byId.set(entry.id, c);
        sizer.append(c.el);
        paint(entry, c);
      }
      const row = Math.floor(i / layout.cols);
      c.el.style.width = `${layout.cardW}px`;
      c.el.style.transform = `translate(${(i % layout.cols) * (layout.cardW + GAP)}px, ${row * layout.rowH}px)`;
      c.el.classList.toggle('active', entry.id === active);
    }
    // Ids in on-screen order first, so the thumbnails the user is looking at render before the buffer rows.
    const visFrom = Math.floor(el.scrollTop / layout.rowH) * layout.cols;
    const visTo = Math.ceil((el.scrollTop + el.clientHeight) / layout.rowH) * layout.cols;
    const ids: string[] = [];
    for (let i = Math.max(from, visFrom); i < Math.min(to, visTo); i++) ids.push((entries[i] as CatalogEntry).id);
    for (let i = from; i < to; i++) { const id = (entries[i] as CatalogEntry).id; if (!ids.includes(id)) ids.push(id); }
    o.thumbs.want(ids);
  }

  let frame = 0;
  const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; render(); }); };
  el.addEventListener('scroll', schedule, { passive: true });
  const ro = new ResizeObserver(() => {
    if (!el.clientWidth) return;
    layout = layoutFor(el.clientWidth - 32);
    for (const c of cards.values()) c.el.remove();
    cards.clear();
    byId.clear();
    schedule();
  });
  ro.observe(el);

  return {
    el,
    setEntries(next) {
      entries = next;
      for (const c of cards.values()) c.el.remove();
      cards.clear();
      byId.clear();
      el.scrollTop = 0;
      render();
    },
    refresh(id) {
      const c = byId.get(id);
      const entry = entries.find((e) => e.id === id);
      if (c && entry) paint(entry, c);
    },
    setActive(id) {
      active = id;
      for (const [i, c] of cards) c.el.classList.toggle('active', (entries[i] as CatalogEntry).id === id);
    },
    reveal(id) {
      const i = entries.findIndex((e) => e.id === id);
      if (i < 0) return;
      const top = Math.floor(i / layout.cols) * layout.rowH;
      if (top < el.scrollTop || top + layout.rowH > el.scrollTop + el.clientHeight) el.scrollTop = Math.max(0, top - layout.rowH);
    },
    relayout: schedule,
    dispose() {
      ro.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
