/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TEMPLATE_TOPICS } from '../../lesson/template-data';
import { createCatalogSearch, normalizeCatalog } from './entries';

const dir = new URL('../../../public/models/equipment/', import.meta.url);
const file = existsSync(new URL('catalog.v2.json', dir)) ? 'catalog.v2.json' : 'catalog.json';
const index = createCatalogSearch(normalizeCatalog(JSON.parse(readFileSync(new URL(file, dir), 'utf8'))));

// What each built-in lesson asks for must come back as the object the lesson means, and never as a lookalike word.
const EXPECT: Record<string, string> = {
  'water cycle': 'water_cycle', plant: 'plant', pendulum: 'pendulum', 'circuit board': 'circuit_simple', 'circuit board parallel': 'parallel_circuit',
  'cell model': 'animal_cell', 'periodic table': 'periodic_table', 'beaker indicator': 'ph_indicator', 'optical bench': 'optical_bench',
  mirror: 'plane_mirror', prism: 'prism', 'spring oscillator': 'spring_oscillator', 'ripple tank': 'ripple_tank', 'solar system': 'solar_system',
  'fraction circle': 'fraction_circles', 'newtons cradle': 'newtons_cradle',
};

describe('template lessons find their objects', () => {
  const queries = [...new Set(TEMPLATE_TOPICS.flatMap((t) => t.beats.map((b) => b.equip).filter((q): q is string => !!q)))];
  it('knows every query the lessons use', () => {
    expect(queries.sort()).toEqual(Object.keys(EXPECT).sort());
  });
  it.each(Object.entries(EXPECT))('"%s" gives %s first', (query, id) => {
    expect(index.search(query, 3)[0]?.entry.id).toBe(id);
  });
  it('does not turn rocket into rock or the other way', () => {
    expect(index.search('rocket')[0]?.entry.id).toBe('rocket');
    expect(index.search('rocket').map((c) => c.entry.id)).not.toContain('rocks_minerals');
    expect(index.search('rock').map((c) => c.entry.id)).not.toContain('rocket');
  });
  it('points at part ids the lessons use', () => {
    const wc = index.get('water_cycle');
    expect(wc?.nodes).toEqual(expect.arrayContaining(['part_evaporation', 'part_cloud_0']));
    expect(index.get('solar_system')?.nodes).toContain('part_planet');
  });
});
