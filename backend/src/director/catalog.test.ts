import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { catalogCandidates, catalogEntry, createCatalogPort, loadCatalogFile, parseCatalogEntries } from './catalog';
import { ROCK, ROCKET } from './testing';

describe('catalog port', () => {
  it('is empty until entries are passed in, so object beats are board only', () => {
    expect(catalogCandidates('rocket')).toEqual([]);
    expect(catalogEntry('rocket')).toBeUndefined();
  });

  it('searches with the shared token index and never returns a rock for a rocket', () => {
    const port = createCatalogPort([ROCK, ROCKET]);
    expect(port.candidates('rocket').map((c) => c.id)).toEqual(['rocket']);
    expect(port.candidates('rock').map((c) => c.id)).toEqual(['rock']);
    expect(port.candidates('volcano')).toEqual([]);
    expect(port.entry('rocket')?.parts.map((p) => p.id)).toContain('part_engine');
  });

  it('returns at most 8 candidates, with their score', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ ...ROCKET, id: `rocket_${i}` }));
    const found = createCatalogPort(many).candidates('rocket');
    expect(found).toHaveLength(8);
    expect(found[0]!.score).toBeGreaterThan(0);
  });

  it('skips catalog entries without parts and actions, like the old variant entries', () => {
    const entries = parseCatalogEntries([
      { id: 'abacus-r10-a', name: 'Abacus', family: 'abacus', tags: ['a', 'b', 'c'], nodes: ['part_x'], effects: ['glow_pulse'] },
      { id: 'cake', name: 'Cake', description: 'Sponge.', parts: [{ id: 'part_layer', label: 'Layer' }], actions: [] },
    ]);
    expect(entries.map((e) => e.id)).toEqual(['cake']);
    expect(parseCatalogEntries({ not: 'a list' })).toEqual([]);
  });
});

// The built catalog, when it is there. These are the topics a lesson is judged on: the object that is the topic wins,
// a typo still finds it, and a topic with no object finds none.
const BUILT = resolve(import.meta.dirname, '../../../web/public/models/equipment/catalog.json');
describe.skipIf(!existsSync(BUILT))('built catalog', () => {
  const port = createCatalogPort(existsSync(BUILT) ? loadCatalogFile(BUILT) : []);
  const top = (q: string) => port.candidates(q)[0];

  it.each([
    ['rocket', 'rocket'],
    ['roket', 'rocket'],
    ['explain how a rocket works', 'rocket'],
    ['rocket engine fuel tank', 'rocket'],
    ['how do space shuttles land', 'space_shuttle'],
    ['heart', 'heart'],
  ])('%s -> %s as the exact match', (query, id) => {
    expect(top(query)).toMatchObject({ id, exact: true });
  });

  it('finds the leaf for photosynthesis', () => {
    expect(top('explain photosynthesis')?.id).toMatch(/leaf|plant/);
  });

  it('finds no object for a topic without one', () => {
    expect(port.candidates('explain the french revolution')).toEqual([]);
  });
});
