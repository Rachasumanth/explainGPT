import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCatalogIndex, headNoun, searchCatalog, stem, tokenize, type SearchableEntry } from './catalog-search';

const e = (id: string, name: string, extra: Partial<SearchableEntry> = {}): SearchableEntry => ({ id, name, ...extra });

const CATALOG: SearchableEntry[] = [
  e('rocket', 'Rocket', { aliases: ['spacecraft', 'launch vehicle', 'space rocket'], description: 'A two-stage launch rocket with a payload fairing.', parts: [{ label: 'Nose cone' }, { label: 'Engine cluster' }] }),
  e('rocks_minerals', 'Rock samples', { aliases: ['rock', 'mineral', 'quartz'], description: 'Granite, basalt and sandstone laid out for comparison.' }),
  e('rock_cycle', 'Rock cycle', { aliases: ['igneous sedimentary metamorphic'], description: 'How rock melts, cools, erodes and is pressed into new rock.' }),
  e('cake', 'Cake', { aliases: ['birthday cake', 'sponge cake', 'layer cake'], description: 'A layered sponge cake with icing and a candle.' }),
  e('candle', 'Candle', { description: 'A wax candle with a wick and a flame.' }),
  e('animal_cell', 'Animal cell', { aliases: ['cell', 'cell model'], description: 'A cell with a nucleus and mitochondria.' }),
  e('plant_cell', 'Plant cell', { aliases: ['chloroplast cell'], description: 'A cell with a wall, a vacuole and chloroplasts.' }),
  e('plant', 'Plant', { aliases: ['flowering plant'], description: 'Roots, stem, leaves and a flower.' }),
  e('heart', 'Human heart', { aliases: ['heartbeat'], description: 'Four chambers that beat to pump blood.' }),
  e('newtons_cradle', "Newton's cradle", { aliases: ['newtons cradle', 'momentum balls'], description: 'Five steel balls on strings.' }),
  e('beaker', 'Beaker', { description: 'A glass beaker.' }),
  e('ph_indicator', 'pH indicator', { aliases: ['indicator', 'universal indicator'], description: 'Strips that change colour.' }),
];

const ids = (q: string, limit?: number) => searchCatalog(CATALOG, q, limit).map((c) => c.entry.id);

describe('stem and tokenize', () => {
  it('reduces plurals and keeps the usual exceptions', () => {
    expect(stem('batteries')).toBe('battery');
    expect(stem('volcanoes')).toBe('volcano');
    expect(stem('leaves')).toBe('leaf');
    expect(stem('lenses')).toBe('lens');
    expect(stem('shoes')).toBe('shoe');
    expect(stem('glass')).toBe('glass');
    expect(stem('rocket')).toBe('rocket');
    expect(stem('rocket')).not.toBe(stem('rock'));
  });

  it('ignores apostrophes and stop words', () => {
    expect(tokenize("Newton's cradle of the lab")).toEqual(['newton', 'cradle', 'lab']);
  });

  it('takes the last non-generic word as the head noun', () => {
    expect(headNoun(tokenize('plant cell'))).toBe('cell');
    expect(headNoun(tokenize('rocket model'))).toBe('rocket');
    expect(headNoun(tokenize('how does a rocket work'))).toBe('rocket');
  });
});

describe('searchCatalog', () => {
  it('does not match rock for rocket, and rocket finds only the rocket', () => {
    const r = ids('rocket');
    expect(r[0]).toBe('rocket');
    expect(r).not.toContain('rocks_minerals');
    expect(r).not.toContain('rock_cycle');
  });

  it('does not match rocket for rock', () => {
    expect(ids('rock')).not.toContain('rocket');
    expect(ids('rock')).toEqual(expect.arrayContaining(['rocks_minerals', 'rock_cycle']));
  });

  it('finds cake for cake, plurals and flavoured queries', () => {
    expect(ids('cake')[0]).toBe('cake');
    expect(ids('cakes')[0]).toBe('cake');
    expect(ids('strawberry cake')[0]).toBe('cake');
    expect(ids('pine cake')[0]).toBe('cake');
  });

  it('returns nothing when no entry shares a stem with the head noun', () => {
    expect(ids('dragon')).toEqual([]);
    expect(ids('quantum chromodynamics')).toEqual([]);
    expect(ids('')).toEqual([]);
    expect(ids('the of and')).toEqual([]);
  });

  it('ranks the exact name over entries that only mention the word', () => {
    expect(ids('plant')[0]).toBe('plant');
    expect(ids('plant cell')[0]).toBe('plant_cell');
    expect(ids('cell model')[0]).toBe('animal_cell');
  });

  it('reads the template lesson queries', () => {
    expect(ids("newtons cradle")[0]).toBe('newtons_cradle');
    expect(ids('beaker indicator')[0]).toBe('ph_indicator');
  });

  it('matches descriptions and part labels with a lower weight than names', () => {
    expect(ids('flame')[0]).toBe('candle');
    expect(ids('nose cone')[0]).toBe('rocket');
  });

  it('caps the list at 8 and reports scores in descending order', () => {
    const many = Array.from({ length: 20 }, (_, i) => e(`cake_${String(i).padStart(2, '0')}`, `Cake ${i}`));
    const r = searchCatalog(many, 'cake');
    expect(r).toHaveLength(8);
    expect(r.map((c) => c.score)).toEqual([...r.map((c) => c.score)].sort((a, b) => b - a));
    expect(searchCatalog(many, 'cake', 3)).toHaveLength(3);
  });

  it('breaks score ties by id', () => {
    const r = searchCatalog([e('b_cake', 'Cake'), e('a_cake', 'Cake')], 'cake');
    expect(r.map((c) => c.entry.id)).toEqual(['a_cake', 'b_cake']);
  });

  it('exposes get by id', () => {
    expect(buildCatalogIndex(CATALOG).get('heart')?.name).toBe('Human heart');
  });
});

describe('exact and misspelled names', () => {
  const found = (q: string) => searchCatalog(CATALOG, q)[0];

  it('marks the entry whose name or alias is in the query, and puts it first', () => {
    expect(found('explain how a rocket works')).toMatchObject({ exact: true, entry: { id: 'rocket' } });
    expect(found('space rocket')).toMatchObject({ exact: true, entry: { id: 'rocket' } });
    expect(searchCatalog(CATALOG, 'rock cycle')[0]).toMatchObject({ exact: true, entry: { id: 'rock_cycle' } });
  });

  it('finds the rocket for a misspelling, and never the rock', () => {
    const r = searchCatalog(CATALOG, 'roket');
    expect(r[0]).toMatchObject({ exact: true, entry: { id: 'rocket' } });
    expect(r.map((c) => c.entry.id)).not.toContain('rocks_minerals');
  });

  it('does not correct words that are not close to a name, or that change the first letter', () => {
    expect(searchCatalog(CATALOG, 'french revolution')).toEqual([]);
    expect(searchCatalog(CATALOG, 'fandle')).toEqual([]);
  });
});

describe('real catalog ranking', () => {
  const real = JSON.parse(readFileSync(new URL('../../../web/public/models/equipment/catalog.json', import.meta.url), 'utf8')) as SearchableEntry[];
  const index = buildCatalogIndex(real);
  const first = (q: string) => index.search(q, 1)[0]?.entry.id;

  it.each([['battery', 'battery'], ['lemon battery', 'lemon_battery'], ['volcano', 'volcano'], ['volcano experiment', 'volcano_experiment'], ['baking soda volcano', 'volcano_experiment'], ['magnet', 'bar_magnet'], ['candle', 'candle'], ['heart', 'heart'], ['rocket', 'rocket']])('"%s" gives %s', (query, id) => {
    expect(first(query)).toBe(id);
  });

  it('finds every built entry first by its own name', () => {
    for (const entry of real) expect(first(entry.name), entry.name).toBe(entry.id);
  });
});
