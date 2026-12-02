import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { h } from '../ui/dom';
import type { CatalogEntry } from '../scene/api';
import { loadCatalog } from './catalog-load';
import { createCheckPanel } from './checkpanel';
import { createDetail } from './detail';
import { applyFilters, facetsFor, makeViewable, neighbour, NO_FILTERS, readFilters, readId, writeUrl, type FacetOption, type Filters, type Viewable } from './filter';
import { createGrid } from './grid';
import { createThumbs } from './thumbs';
import './viewer.css';

const MODELS = '/models';

const FACET_LABELS = { category: 'Category', family: 'Family', subject: 'Subject', grade: 'Grade band', effect: 'Effect' } as const;
type FacetKey = keyof typeof FACET_LABELS;

async function start(root: HTMLElement) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let viewable: Viewable;
  try {
    viewable = makeViewable(await loadCatalog(MODELS));
  } catch (e) {
    root.replaceChildren(h('div', { class: 'fatal' }, `Could not load the catalog: ${e instanceof Error ? e.message : String(e)}`));
    return;
  }

  let filters: Filters = readFilters(location.search);
  let list: CatalogEntry[] = [];
  let openId: string | null = null;

  const thumbs = createThumbs({ modelsUrl: MODELS, loader, onReady: (id) => grid.refresh(id) });
  const grid = createGrid({ thumbs, onOpen: (id) => void open(id) });
  const detail = createDetail({ modelsUrl: MODELS, loader, onClose: closeDetail, onStep: (d) => step(d) });
  const check = createCheckPanel({ modelsUrl: MODELS, loader, onOpen: (id) => void open(id) });

  const search = h('input', { class: 'search', type: 'search', placeholder: 'Search name, tag, subject', 'aria-label': 'Search equipment', value: filters.query });
  const count = h('div', { class: 'count' });
  const selects = {} as Record<FacetKey, HTMLSelectElement>;
  const selectRows: HTMLElement[] = [];
  for (const key of Object.keys(FACET_LABELS) as FacetKey[]) {
    const sel = h('select', { id: `f-${key}` });
    sel.addEventListener('change', () => { filters = { ...filters, [key]: sel.value }; refresh(); });
    selects[key] = sel;
    selectRows.push(h('label', { class: 'field' }, h('span', {}, FACET_LABELS[key]), sel));
  }
  const clear = h('button', { class: 'btn', type: 'button' }, 'Clear filters');
  clear.addEventListener('click', () => { filters = { ...NO_FILTERS }; search.value = ''; refresh(); });

  let debounce = 0;
  search.addEventListener('input', () => {
    window.clearTimeout(debounce);
    debounce = window.setTimeout(() => { filters = { ...filters, query: search.value }; refresh(); }, 150);
  });

  const side = h('aside', { class: 'sidebar' },
    h('div', { class: 'brand' }, h('span', { class: 'brand-mark' }, ''), h('span', {}, 'Equipment viewer')),
    search, count, ...selectRows, clear, check.el,
  );
  const main = h('main', { class: 'main' }, grid.el, detail.el);
  const notice = h('div', { class: 'notice', hidden: true });
  main.append(notice);
  root.replaceChildren(side, main);

  function fillSelect(key: FacetKey, options: FacetOption[]) {
    const sel = selects[key];
    const wanted = filters[key];
    sel.replaceChildren(h('option', { value: '' }, 'All'));
    for (const o of options) sel.append(h('option', { value: o.value }, `${o.value} (${o.count})`));
    if (wanted && !options.some((o) => o.value === wanted)) filters = { ...filters, [key]: '' };
    sel.value = filters[key];
  }

  function refresh() {
    const facets = facetsFor(viewable, filters);
    for (const key of Object.keys(FACET_LABELS) as FacetKey[]) fillSelect(key, facets[key]);
    list = applyFilters(viewable, filters);
    count.textContent = `${list.length} of ${viewable.entries.length} items`;
    grid.setEntries(list);
    check.setEntries(list);
    history.replaceState(null, '', writeUrl(filters, openId));
  }

  function say(text: string) {
    notice.textContent = text;
    notice.hidden = !text;
  }

  async function open(id: string) {
    const entry = viewable.index.get(id);
    if (!entry) { say(`No item with id "${id}" in the catalog.`); return; }
    say('');
    openId = id;
    grid.setActive(id);
    grid.reveal(id);
    history.replaceState(null, '', writeUrl(filters, id));
    await detail.open(entry, { index: list.findIndex((e) => e.id === id), total: list.length });
  }

  function closeDetail() {
    openId = null;
    detail.close();
    grid.setActive(null);
    history.replaceState(null, '', writeUrl(filters, null));
    grid.relayout();
  }

  function step(delta: 1 | -1) {
    const next = neighbour(list, openId, delta);
    if (next) void open(next.id);
  }

  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement | null;
    const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    if (e.key === 'Escape' && detail.isOpen()) { closeDetail(); return; }
    if (typing) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });

  // Read the deep link first: refresh() rewrites the URL from the state, which has no open item yet.
  const first = readId(location.search);
  refresh();
  if (first) await open(first);
}

const root = document.getElementById('viewer');
if (root) void start(root);
