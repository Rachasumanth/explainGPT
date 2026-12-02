import type { CatalogEntry } from '../scene/api';
import { buildIndex, type CatalogIndex } from '../scene/equipment/catalog';
import familyCategories from './family-categories.json';

export interface Filters {
  query: string;
  category: string;
  family: string;
  subject: string;
  grade: string;
  effect: string;
}

export const NO_FILTERS: Filters = { query: '', category: '', family: '', subject: '', grade: '', effect: '' };

export const GRADE_ORDER = ['K-2', '3-5', '6-8', '9-12'];

/** v2 entries carry their category. v1 entries have none (their schema is strict), so the viewer maps the family to it. */
export function categoryOf(entry: CatalogEntry): string {
  if (entry.category) return entry.category;
  return (familyCategories as Record<string, string>)[entry.family] ?? 'other';
}

export interface Viewable {
  entries: readonly CatalogEntry[];
  index: CatalogIndex;
}

export function makeViewable(entries: readonly CatalogEntry[]): Viewable {
  return { entries, index: buildIndex(entries) };
}

function matchesFacets(e: CatalogEntry, f: Filters): boolean {
  return (
    (!f.category || categoryOf(e) === f.category) &&
    (!f.family || e.family === f.family) &&
    (!f.subject || e.subjects.includes(f.subject)) &&
    (!f.grade || e.gradeBand === f.grade) &&
    (!f.effect || e.effects.includes(f.effect as CatalogEntry['effects'][number]))
  );
}

/**
 * Entries that pass every facet, in catalog order. A query narrows the list and sorts it by relevance
 * (the catalog index breaks ties by catalog order, so the result is stable).
 */
export function applyFilters(v: Viewable, f: Filters): CatalogEntry[] {
  const q = f.query.trim();
  const base = q ? v.index.search(q, v.entries.length) : v.entries;
  return base.filter((e) => matchesFacets(e, f));
}

export interface FacetOption { value: string; count: number }
export interface Facets {
  category: FacetOption[];
  family: FacetOption[];
  subject: FacetOption[];
  grade: FacetOption[];
  effect: FacetOption[];
}

function tally(values: Iterable<string>): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of values) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
}

function options(m: Map<string, number>, order?: string[]): FacetOption[] {
  const out = [...m].map(([value, count]) => ({ value, count }));
  if (order) out.sort((a, b) => order.indexOf(a.value) - order.indexOf(b.value));
  else out.sort((a, b) => a.value.localeCompare(b.value));
  return out;
}

/**
 * Option lists for the sidebar selects. Counts come from the entries that match everything except the facet
 * itself, so picking a value never hides the other values of its own select.
 */
export function facetsFor(v: Viewable, f: Filters): Facets {
  const base = f.query.trim() ? v.index.search(f.query, v.entries.length) : [...v.entries];
  const without = (key: keyof Omit<Filters, 'query'>) => base.filter((e) => matchesFacets(e, { ...f, [key]: '' }));
  return {
    category: options(tally(without('category').map(categoryOf))),
    family: options(tally(without('family').map((e) => e.family))),
    subject: options(tally(without('subject').flatMap((e) => e.subjects))),
    grade: options(tally(without('grade').map((e) => e.gradeBand)), GRADE_ORDER),
    effect: options(tally(without('effect').flatMap((e) => e.effects))),
  };
}

/** Previous or next id in the list, wrapping at both ends. Unknown ids start from the first item. */
export function neighbour(list: readonly CatalogEntry[], id: string | null, delta: 1 | -1): CatalogEntry | undefined {
  if (list.length === 0) return undefined;
  const i = list.findIndex((e) => e.id === id);
  if (i < 0) return list[0];
  return list[(i + delta + list.length) % list.length];
}

export function readFilters(search: string): Filters {
  const p = new URLSearchParams(search);
  return {
    query: p.get('q') ?? '',
    category: p.get('category') ?? '',
    family: p.get('family') ?? '',
    subject: p.get('subject') ?? '',
    grade: p.get('grade') ?? '',
    effect: p.get('effect') ?? '',
  };
}

/** Query string for the current filters and open item. Empty values are left out so URLs stay short. */
export function writeUrl(f: Filters, id: string | null): string {
  const p = new URLSearchParams();
  if (id) p.set('id', id);
  if (f.query) p.set('q', f.query);
  for (const k of ['category', 'family', 'subject', 'grade', 'effect'] as const) if (f[k]) p.set(k, f[k]);
  const s = p.toString();
  return s ? `?${s}` : '?';
}

export function readId(search: string): string | null {
  return new URLSearchParams(search).get('id');
}
