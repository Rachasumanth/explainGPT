/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '../scene/api';
import { applyFilters, categoryOf, facetsFor, makeViewable, neighbour, NO_FILTERS, readFilters, readId, writeUrl } from './filter';

const entries = JSON.parse(readFileSync(new URL('../../public/models/equipment/catalog.json', import.meta.url), 'utf8')) as CatalogEntry[];
const v = makeViewable(entries);

describe('categories', () => {
  it('every family in the catalog has a category', async () => {
    const other = entries.filter((e) => categoryOf(e) === 'other').map((e) => e.family);
    expect([...new Set(other)]).toEqual([]);
  });

  it('matches the families the generator defines', async () => {
    const path = new URL('../../../tools/equipment/families/index.mjs', import.meta.url).href;
    const { families } = (await import(/* @vite-ignore */ path)) as { families: { id: string; category: string }[] };
    const fromTools = Object.fromEntries(families.map((f) => [f.id, f.category]));
    const fromViewer = Object.fromEntries(entries.map((e) => [e.family, categoryOf(e)]));
    expect(fromViewer).toEqual(fromTools);
  });
});

describe('applyFilters', () => {
  it('returns everything in catalog order with no filters', () => {
    expect(applyFilters(v, NO_FILTERS).map((e) => e.id)).toEqual(entries.map((e) => e.id));
  });

  it('combines facets with AND', () => {
    const f = { ...NO_FILTERS, subject: 'chemistry', grade: '6-8', effect: 'bubble_rise' };
    const got = applyFilters(v, f);
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((e) => e.subjects.includes('chemistry') && e.gradeBand === '6-8' && e.effects.includes('bubble_rise'))).toBe(true);
    expect(got.length).toBe(entries.filter((e) => e.subjects.includes('chemistry') && e.gradeBand === '6-8' && e.effects.includes('bubble_rise')).length);
  });

  it('filters by category and family', () => {
    const cat = applyFilters(v, { ...NO_FILTERS, category: 'optics' });
    expect(cat.length).toBeGreaterThan(0);
    expect(cat.every((e) => categoryOf(e) === 'optics')).toBe(true);
    expect(applyFilters(v, { ...NO_FILTERS, category: 'optics', family: 'beaker' })).toEqual([]);
  });

  it('a query narrows the list and the best name match comes first', () => {
    const got = applyFilters(v, { ...NO_FILTERS, query: 'beaker' });
    expect(got[0]?.family).toBe('beaker');
    expect(got.length).toBeLessThan(entries.length);
  });

  it('a query that matches nothing gives an empty list', () => {
    expect(applyFilters(v, { ...NO_FILTERS, query: 'zzzzqqqq' })).toEqual([]);
  });
});

describe('facetsFor', () => {
  it('counts add up to the catalog size for single-valued facets', () => {
    const f = facetsFor(v, NO_FILTERS);
    for (const k of ['category', 'family', 'grade'] as const) expect(f[k].reduce((n, o) => n + o.count, 0)).toBe(1500);
  });

  it('orders grade bands youngest first', () => {
    expect(facetsFor(v, NO_FILTERS).grade.map((o) => o.value)).toEqual(['K-2', '3-5', '6-8', '9-12']);
  });

  it('keeps the other values of a facet visible while one is selected', () => {
    const f = facetsFor(v, { ...NO_FILTERS, grade: '6-8' });
    expect(f.grade.length).toBe(4);
    expect(f.family.every((o) => o.count > 0)).toBe(true);
  });
});

describe('neighbour', () => {
  const list = entries.slice(0, 3);
  it('steps and wraps', () => {
    expect(neighbour(list, list[0]!.id, 1)).toBe(list[1]);
    expect(neighbour(list, list[0]!.id, -1)).toBe(list[2]);
    expect(neighbour(list, list[2]!.id, 1)).toBe(list[0]);
  });
  it('starts at the first item when the open id is not in the list, and handles an empty list', () => {
    expect(neighbour(list, 'nope', 1)).toBe(list[0]);
    expect(neighbour(list, null, -1)).toBe(list[0]);
    expect(neighbour([], 'a', 1)).toBeUndefined();
  });
});

describe('url state', () => {
  it('round trips id and filters', () => {
    const f = { ...NO_FILTERS, query: 'water cycle', grade: '3-5', effect: 'rain_streaks' };
    const s = writeUrl(f, 'water_cycle-showcase');
    expect(readId(s)).toBe('water_cycle-showcase');
    expect(readFilters(s)).toEqual(f);
  });
  it('omits empty values', () => {
    expect(writeUrl(NO_FILTERS, null)).toBe('?');
    expect(readId('?q=x')).toBeNull();
  });
});
