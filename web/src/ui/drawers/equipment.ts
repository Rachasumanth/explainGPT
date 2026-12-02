import type { CatalogEntry, EffectId, EquipmentApi } from '../../scene/api';
import { h } from '../dom';
import { icon } from '../icons';
import type { LayerHost } from '../layers';

export type EquipmentDeps = Pick<EquipmentApi, 'search' | 'showById' | 'current' | 'rotate' | 'explode' | 'reset' | 'effect'>;

const EXAMPLES = ['beaker', 'microscope', 'prism', 'magnet', 'circuit', 'water cycle', 'pendulum', 'lens'];

export const effectLabel = (id: string) => {
  const s = id.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export function openEquipment(layers: LayerHost, opener: HTMLElement | null, deps: EquipmentDeps) {
  let retry: ReturnType<typeof setTimeout> | undefined;
  layers.open({
    id: 'equipment',
    kind: 'drawer',
    title: 'Equipment',
    opener,
    onClose: () => clearTimeout(retry),
    build(body) {
      const query = h('input', { type: 'search', class: 'field', placeholder: 'Search 1,500 tools', 'aria-label': 'Search equipment', autocomplete: 'off' });
      const search = h('div', { class: 'search' }, icon('search', 18), query);
      const examples = h('div', { class: 'examples' });
      const detail = h('div', { class: 'eq-detail', hidden: true });
      const list = h('div', { class: 'list' });
      body.append(search, detail, examples, list);

      for (const q of EXAMPLES) {
        const b = h('button', { type: 'button', class: 'chip' }, h('span', {}, q));
        b.addEventListener('click', () => { query.value = q; runSearch(); });
        examples.append(b);
      }

      let selected: CatalogEntry | undefined = deps.current('primary')?.entry as CatalogEntry | undefined;
      let rotating = false;
      let exploded = false;
      const effectsOn = new Set<EffectId>();

      function renderDetail() {
        detail.hidden = !selected;
        if (!selected) return;
        const entry = selected;
        const rotate = h('button', { type: 'button', class: 'pill-btn', 'aria-pressed': String(rotating) }, 'Rotate');
        rotate.prepend(icon('rotate', 16));
        rotate.addEventListener('click', () => { rotating = !rotating; deps.rotate(rotating); renderDetail(); });
        const explode = h('button', { type: 'button', class: 'pill-btn', 'aria-pressed': String(exploded) }, 'Explode');
        explode.prepend(icon('explode', 16));
        explode.addEventListener('click', () => { exploded = !exploded; deps.explode(exploded ? 1 : 0); renderDetail(); });
        const reset = h('button', { type: 'button', class: 'pill-btn' }, 'Reset');
        reset.prepend(icon('reset', 16));
        reset.addEventListener('click', () => {
          deps.reset();
          selected = undefined;
          rotating = exploded = false;
          effectsOn.clear();
          renderDetail();
        });
        const effects = entry.effects.map((id) => {
          const on = effectsOn.has(id);
          const b = h('button', { type: 'button', class: 'pill-btn', 'aria-pressed': String(on) }, effectLabel(id));
          b.addEventListener('click', () => {
            const next = !effectsOn.has(id);
            // The scene says no when the effect does not suit the item. The toggle then stays off.
            if (deps.effect(id, { on: next }) || !next) {
              if (next) effectsOn.add(id); else effectsOn.delete(id);
            }
            renderDetail();
          });
          return b;
        });
        detail.replaceChildren(
          h('h3', {}, entry.name),
          h('p', { class: 'sub' }, `${entry.family} · ${entry.gradeBand}`),
          h('div', { class: 'btn-row' }, rotate, explode, reset),
          ...(effects.length ? [h('div', { class: 'sub-title' }, 'Effects'), h('div', { class: 'btn-row' }, ...effects)] : []),
        );
      }

      async function pick(entry: CatalogEntry) {
        const shown = await deps.showById(entry.id, 'primary');
        if (!shown) return;
        selected = shown.entry;
        rotating = exploded = false;
        effectsOn.clear();
        renderDetail();
      }

      function runSearch(attempt = 0) {
        clearTimeout(retry);
        const q = query.value.trim();
        examples.hidden = q.length > 0;
        if (!q) {
          list.replaceChildren();
          return;
        }
        const results = deps.search(q, 40);
        if (results.length === 0) {
          // The catalog file loads in the background, so a first search can come back empty.
          list.replaceChildren(h('p', { class: 'empty' }, attempt < 6 ? 'Searching…' : 'Nothing matches that.'));
          if (attempt < 6) retry = setTimeout(() => runSearch(attempt + 1), 500);
          return;
        }
        list.replaceChildren(
          ...results.map((entry) => {
            const b = h('button', { type: 'button', class: `row${selected?.id === entry.id ? ' current' : ''}` },
              h('div', { class: 'row-main' }, h('div', { class: 'row-title' }, entry.name), h('div', { class: 'row-sub' }, entry.family)),
            );
            b.addEventListener('click', () => void pick(entry));
            return b;
          }),
        );
      }
      query.addEventListener('input', () => runSearch());
      renderDetail();
    },
  });
}
