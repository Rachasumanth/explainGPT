import type { CatalogEntry, ObjectAction } from '../scene/api';
import { h } from '../ui/dom';
import { categoryOf } from './filter';
import { formatKb, formatSize, type ItemStats } from './stats';

export interface PanelHandlers {
  /** Pointer or focus is over a node row. `null` when it leaves. */
  onHoverNode(name: string | null): void;
  onPickNode(name: string, on: boolean): void;
  onToggleEffect(id: string, on: boolean): boolean;
  /** Runs an action of the object. `off` asks it to stop or run backwards. Resolves false when the runtime refused it. */
  onAction(id: string, off: boolean): Promise<boolean>;
}

export interface Panel {
  el: HTMLElement;
  show(entry: CatalogEntry, stats: ItemStats | null, error?: string): void;
  /** Keeps the explode toggle in step with the toolbar button. */
  setEffect(id: string, on: boolean): void;
  /** Fills the actions list once the object is on the stage. Common actions come first. */
  setActions(actions: readonly ObjectAction[]): void;
}

const row = (label: string, value: string) => h('div', { class: 'kv' }, h('dt', {}, label), h('dd', {}, value));
const section = (title: string, ...body: Array<Node | undefined>) => h('section', { class: 'panel-section' }, h('h3', {}, title), ...body);

export function createPanel(handlers: PanelHandlers): Panel {
  const el = h('aside', { class: 'panel' });
  const effectBoxes = new Map<string, HTMLInputElement>();
  const actionsEl = h('div', { class: 'actions' });

  function actionButtons(actions: readonly ObjectAction[]) {
    actionsEl.replaceChildren();
    const COMMON = new Set(['highlight', 'isolate', 'explode', 'assemble', 'rotate', 'reset', 'label']);
    const groups: Array<[string, ObjectAction[]]> = [['Object', actions.filter((a) => !COMMON.has(a.id))], ['Common', actions.filter((a) => COMMON.has(a.id))]];
    for (const [title, list] of groups) {
      if (!list.length) continue;
      const wrap = h('div', { class: 'action-row' });
      for (const a of list) {
        const btn = h('button', { class: 'btn action', type: 'button', title: a.description, 'data-action': a.id }, a.label);
        const note = h('span', { class: 'effect-note' });
        // Looping and reversible actions are switches. One-shot actions just run.
        const toggles = a.loop || (a.reversible && a.id !== 'assemble');
        btn.addEventListener('click', async () => {
          const off = toggles && btn.getAttribute('aria-pressed') === 'true';
          btn.disabled = true;
          const ok = await handlers.onAction(a.id, off);
          btn.disabled = false;
          note.textContent = ok ? '' : 'refused';
          if (toggles && ok) btn.setAttribute('aria-pressed', String(!off));
          if (a.id === 'reset' || a.id === 'assemble') for (const b of actionsEl.querySelectorAll('button[aria-pressed]')) b.setAttribute('aria-pressed', 'false');
        });
        if (toggles) btn.setAttribute('aria-pressed', 'false');
        wrap.append(h('span', { class: 'action-item' }, btn, note));
      }
      actionsEl.append(h('h4', {}, title), wrap);
    }
    if (!actionsEl.childElementCount) actionsEl.append(h('div', { class: 'effect-note' }, 'none'));
  }

  function nodeList(entry: CatalogEntry, stats: ItemStats | null): HTMLElement {
    const inFile = new Set(stats?.partNames ?? []);
    const listed = new Set(entry.nodes);
    // File nodes first, then catalog-only names, so a mismatch is visible in the list itself.
    const names = stats ? [...stats.partNames, ...entry.nodes.filter((n) => !inFile.has(n))] : [...entry.nodes];
    const list = h('ul', { class: 'nodes' });
    const meta = new Map((entry.parts ?? []).map((p) => [p.id, p]));
    let sticky: HTMLButtonElement | null = null;
    for (const name of names) {
      const info = meta.get(name);
      const btn = h('button', { class: 'node', type: 'button', 'aria-pressed': 'false', 'data-node': name, title: info?.description || name }, info?.label ?? name);
      if (info) btn.append(h('span', { class: 'node-id' }, name));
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
        section(`Actions`, actionsEl),
        section(`Parts (${entry.nodes.length})`, nodeList(entry, stats)),
        section('Effects', effects(entry)),
      ];
      actionsEl.replaceChildren(h('div', { class: 'effect-note' }, 'loading'));
      el.replaceChildren(...parts.filter((p): p is Node => !!p));
    },
    setActions(actions) { actionButtons(actions); },
    setEffect(id, on) {
      const box = effectBoxes.get(id);
      if (box) box.checked = on;
    },
  };
}
