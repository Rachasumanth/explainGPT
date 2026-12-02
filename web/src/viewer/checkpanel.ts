import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CatalogEntry } from '../scene/api';
import { h } from '../ui/dom';
import { checkAll } from './checkall';
import type { ItemResult, Report } from './report';

export interface CheckPanel {
  el: HTMLElement;
  /** The filtered list changes, so the button label shows how many items a run would cover. */
  setEntries(entries: readonly CatalogEntry[]): void;
}

const MAX_LISTED = 200;

export function createCheckPanel(o: { modelsUrl: string; loader: GLTFLoader; onOpen(id: string): void }): CheckPanel {
  let entries: readonly CatalogEntry[] = [];
  let abort: AbortController | null = null;
  let downloadUrl: string | null = null;

  const start = h('button', { class: 'btn primary', type: 'button' }, 'Check all');
  const cancel = h('button', { class: 'btn', type: 'button', hidden: true }, 'Cancel');
  const bar = h('progress', { class: 'check-bar', max: 1, value: 0, hidden: true });
  const line = h('div', { class: 'check-line' });
  const download = h('a', { class: 'btn', hidden: true, download: 'equipment-report.json' }, 'Download report (JSON)');
  const list = h('ul', { class: 'check-list' });
  const el = h('section', { class: 'check' }, h('h3', {}, 'Check all'), h('div', { class: 'row' }, start, cancel), bar, line, download, list);

  function summary(r: Report): string {
    const kinds = Object.entries(r.byKind).map(([k, n]) => `${k}: ${n}`).join(', ');
    return `${r.loaded} of ${r.checked} load, ${r.withProblems} with problems${kinds ? ` (${kinds})` : ''}`;
  }

  function listProblems(items: readonly ItemResult[]) {
    list.replaceChildren();
    for (const r of items.slice(0, MAX_LISTED)) {
      const b = h('button', { class: 'check-item', type: 'button', title: r.problems.map((p) => `${p.kind}: ${p.detail}`).join('\n') },
        h('span', { class: 'check-id' }, r.id), h('span', { class: 'check-kinds' }, [...new Set(r.problems.map((p) => p.kind))].join(', ')));
      b.addEventListener('click', () => o.onOpen(r.id));
      list.append(h('li', {}, b));
    }
    if (items.length > MAX_LISTED) list.append(h('li', { class: 'check-more' }, `${items.length - MAX_LISTED} more in the report`));
  }

  function setRunning(on: boolean) {
    start.disabled = on;
    cancel.hidden = !on;
    bar.hidden = !on && bar.value === 0;
  }

  start.addEventListener('click', async () => {
    if (abort || entries.length === 0) return;
    abort = new AbortController();
    delete el.dataset.done;
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = null;
    download.hidden = true;
    list.replaceChildren();
    bar.max = entries.length;
    bar.value = 0;
    bar.hidden = false;
    setRunning(true);
    const found: ItemResult[] = [];
    try {
      const { report } = await checkAll(entries, {
        modelsUrl: o.modelsUrl,
        loader: o.loader,
        signal: abort.signal,
        onProgress(p, last) {
          bar.value = p.done;
          line.textContent = `${p.done} / ${p.total} checked, ${p.failures} with problems`;
          if (!last.ok) { found.push(last); if (found.length <= MAX_LISTED) listProblems(found); }
        },
      });
      line.textContent = summary(report);
      listProblems(report.items);
      downloadUrl = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
      download.href = downloadUrl;
      download.hidden = false;
      el.dataset.done = 'true';
    } catch (e) {
      line.textContent = abort.signal.aborted ? `Cancelled after ${bar.value} items` : `Check stopped: ${e instanceof Error ? e.message : String(e)}`;
    } finally {
      abort = null;
      setRunning(false);
    }
  });
  cancel.addEventListener('click', () => abort?.abort());

  return {
    el,
    setEntries(next) {
      entries = next;
      start.textContent = `Check all (${next.length})`;
    },
  };
}
