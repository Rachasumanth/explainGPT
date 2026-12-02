import { describe, expect, it } from 'vitest';
import { createCatalogSearch, normalizeCatalog, normalizeEntry } from './entries';

const v2 = {
  id: 'rocket', name: 'Rocket', aliases: ['launch vehicle'], description: 'A two-stage launch rocket.', category: 'earth_space', subjects: ['space'], gradeBand: '6-8', tier: 1, displayScale: 0.0125,
  parts: [{ id: 'part_nose', label: 'Nose cone', description: 'Cap.' }, { id: 'part_engine', label: 'Engine', description: 'Burns.' }, { id: 'part_fin', label: 'Fin', description: 'Steers.' }],
  actions: [{ id: 'ignite', label: 'Ignite', description: 'Lights the engine.', parts: ['part_engine'], params: {}, durationSec: 1, loop: true, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_engine' }] }],
  file: 'rocket.glb', bytes: 1000,
};
const rock = { ...v2, id: 'rocks_minerals', name: 'Rock samples', aliases: ['rock', 'mineral'], description: 'Granite and basalt.', parts: [{ id: 'part_stone', label: 'Stone', description: 'A stone.' }], actions: [], category: 'earth_space' };

describe('normalizeEntry', () => {
  it('keeps v2 fields and derives the v1 fields the old readers use', () => {
    const e = normalizeEntry(v2);
    expect(e?.nodes).toEqual(['part_nose', 'part_engine', 'part_fin']);
    expect(e?.effects).toEqual(expect.arrayContaining(['highlight_outline', 'label_pop', 'explode_parts', 'flame_flicker']));
    expect(e?.displayScale).toBe(0.0125);
    expect(e?.actions?.[0]?.id).toBe('ignite');
  });

  it('skips rows that do not parse', () => {
    expect(normalizeCatalog([v2, { id: 'broken' }, null, rock])).toHaveLength(2);
    expect(normalizeCatalog({ not: 'a list' })).toEqual([]);
  });
});

describe('catalog search over normalized entries', () => {
  const index = createCatalogSearch(normalizeCatalog([v2, rock]));
  it('finds the rocket for rocket and nothing for a word that only shares a prefix', () => {
    expect(index.search('rocket')[0]?.entry.id).toBe('rocket');
    expect(index.search('rock').map((c) => c.entry.id)).toEqual(['rocks_minerals']);
  });
});
