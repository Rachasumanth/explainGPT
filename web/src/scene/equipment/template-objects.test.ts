/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TEMPLATE_TOPICS } from '../../lesson/template-data';
import { createCatalogSearch, normalizeCatalog } from './entries';

const dir = new URL('../../../public/models/equipment/', import.meta.url);
// Built-in lessons name catalog ids. Every id, action and part they use must exist, or the beat falls back to the board only.
const entries = normalizeCatalog(JSON.parse(readFileSync(new URL('catalog.json', dir), 'utf8')));
const index = createCatalogSearch(entries);
const byId = new Map(entries.map((e) => [e.id, e]));

describe('template lessons name real catalog objects', () => {
  const beats = TEMPLATE_TOPICS.flatMap((t) => t.beats.filter((b) => b.obj).map((b) => ({ at: `${t.id}: ${b.title}`, obj: b.obj!, act: b.act, point: b.point })));
  it('uses the objects the task list names', () => {
    expect([...new Set(beats.map((b) => b.obj))].sort()).toEqual(
      ['animal_cell', 'fraction_circles', 'newtons_cradle', 'optical_bench', 'parallel_circuit', 'pendulum', 'periodic_table', 'ph_indicator', 'plane_mirror', 'plant', 'prism', 'ripple_tank', 'circuit_simple', 'solar_system', 'spring_oscillator', 'water_cycle'].sort(),
    );
  });
  it.each(beats.map((b) => [b.at, b] as const))('%s names an object, action and part that exist', (_at, b) => {
    const entry = byId.get(b.obj);
    expect(entry, `object ${b.obj}`).toBeDefined();
    if (b.act) expect(entry!.actions?.map((a) => a.id), `action ${b.act} of ${b.obj}`).toContain(b.act);
    if (b.point) expect(entry!.nodes, `part ${b.point} of ${b.obj}`).toContain(b.point);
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
