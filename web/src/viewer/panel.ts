import type { CatalogEntry } from '../scene/api';
import { h } from '../ui/dom';
import { categoryOf } from './filter';
import { formatKb, formatSize, type ItemStats } from './stats';

export interface PanelHandlers {
  /** Pointer or focus is over a node row. `null` when it leaves. */
  onHoverNode(name: string | null): void;
  onPickNode(name: string, on: boolean): void;
  onToggleEffect(id: string, on: boolean): boolean;
}

export interface Panel {
  el: HTMLElement;
  show(entry: CatalogEntry, stats: ItemStats | null, error?: string): void;
  /** Keeps the explode toggle in step with the toolbar button. */
  setEffect(id: string, on: boolean): void;
}

const row = (label: string, value: string) => h('div', { class: 'kv' }, h('dt', {}, label), h('dd', {}, value));
const section = (title: string, ...body: Array<Node | undefined>) => h('section', { class: 'panel-section' }, h('h3', {}, title), ...body);

export function createPanel(handlers: PanelHandlers): Panel {
  const el = h('aside', { class: 'panel' });
  const effectBoxes = new Map<string, HTMLInputElement>();

  function nodeList(entry: CatalogEntry, stats: ItemStats | null): HTMLElement {
    const inFile = new Set(stats?.partNames ?? []);
    const listed = new Set(entry.nodes);
    // File nodes first, then catalog-only names, so a mismatch is visible in the list itself.
    const names = stats ? [...stats.partNames, ...entry.nodes.filter((n) => !inFile.has(n))] : [...entry.nodes];
    const list = h('ul', { class: 'nodes' });
    let sticky: HTMLButtonElement | null = null;
    for (const name of names) {
      const btn = h('button', { class: 'node', type: 'button', 'aria-pressed': 'false', 'data-node': name }, name);
      const warn = stats && !inFile.has(name) ? 'not in file' : stats && !listed.has(name) ? 'not in catalog' : '';
      if (warn) btn.append(h('span', { class: 'node-warn' }, warn));
      btn.addEventListener('pointerenter', () => handlers.onHoverNode(name));
      btn.addEventListener('pointerleave', () => handlers.onHoverNode(null));
      btn.addEventListener('focus', () => handlers.onHoverNode(name));
      btn.addEventListener('blur', () => handlers.onHoverNode(null));
      btn.addEventListener('click', () => {
        const on = btn.getAttribute('aria-pressed') !== 'true';
        if (sticky && sticky !== btn) {
          sticky.setAttribute('aria-pressed', 'false');
          handlers.onPickNode(sticky.dataset.node ?? '', false);
        }
        btn.setAttribute('aria-pressed', String(on));
        sticky = on ? btn : null;
        handlers.onPickNode(name, on);
      });
      list.append(h('li', {}, btn));
    }
    return list;
  }

  function effects(entry: CatalogEntry): HTMLElement {
    effectBoxes.clear();
    const list = h('ul', { class: 'effects' });
    for (const id of entry.effects) {
      const box = h('input', { type: 'checkbox' });
      const note = h('span', { class: 'effect-note' });
      box.addEventListener('change', () => {
        const started = handlers.onToggleEffect(id, box.checked);
        // A false return means the classroom code refused to start it, which is worth seeing.
        note.textContent = box.checked && !started ? 'did not start' : '';
        if (box.checked && !started) box.checked = false;
      });
      effectBoxes.set(id, box);
      list.append(h('li', {}, h('label', {}, box, h('span', {}, id), note)));
    }
    return list;
  }

  return {
    el,
    show(entry, stats, error) {
      const parts: Array<Node | undefined> = [
        h('h2', { class: 'panel-title' }, entry.name),
        error ? h('div', { class: 'panel-error' }, error) : undefined,
        section('Catalog',
          h('dl', {},
            row('id', entry.id),
            row('family', entry.family),
            row('category', categoryOf(entry)),
            row('grade', entry.gradeBand),
            row('subjects', entry.subjects.join(', ')),
            row('effects', entry.effects.length ? String(entry.effects.length) : 'none'),
          ),
          h('div', { class: 'tags' }, ...entry.tags.map((t) => h('span', { class: 'chip' }, t))),
        ),
        stats ? section('File',
          h('dl', {},
            row('size', formatKb(stats.bytes)),
            row('triangles', stats.triangles.toLocaleString('en-US')),
            row('vertices', stats.vertices.toLocaleString('en-US')),
            row('bounds', formatSize(stats.size)),
          ),
        ) : undefined,
        section(`Nodes (${entry.nodes.length})`, nodeList(entry, stats)),
        section('Effects', effects(entry)),
      ];
      el.replaceChildren(...parts.filter((p): p is Node => !!p));
    },
    setEffect(id, on) {
      const box = effectBoxes.get(id);
      if (box) box.checked = on;
    },
  };
}
