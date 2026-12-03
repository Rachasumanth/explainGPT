/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EFFECT_IDS } from '../../lib/schema';
import { buildIndex, stem, tokenize } from './catalog';
import { normalizeCatalog } from './entries';

// The viewer's filter box keeps this prefix-friendly index, so typing half a word still narrows the grid.
const entries = normalizeCatalog(JSON.parse(readFileSync(new URL('../../../public/models/equipment/catalog.json', import.meta.url), 'utf8')));
const index = buildIndex(entries);
const top = (q: string) => index.search(q, 1)[0];

describe('tokenizing', () => {
  it('lowercases, splits on punctuation and drops filler words', () => {
    expect(tokenize('The Water-Cycle model')).toEqual(['water', 'cycle']);
  });
  it('singularises plurals', () => {
    expect(stem('batteries')).toBe('battery');
    expect(stem('lenses')).toBe('lens');
    expect(stem('lens')).toBe('lens');
    expect(stem('magnets')).toBe('magnet');
    expect(stem('glass')).toBe('glass');
    expect(stem('cactus')).toBe('cactus');
  });
});

describe('catalog file', () => {
  it('has unique ids, parts, and only known effect ids', () => {
    expect(entries.length).toBeGreaterThan(67);
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    const known = new Set<string>(EFFECT_IDS);
    for (const e of entries) {
      expect(e.parts?.length).toBeGreaterThan(2);
      for (const f of e.effects) expect(known.has(f)).toBe(true);
      for (const a of e.actions ?? []) for (const fx of a.effects ?? []) expect(known.has(fx.id)).toBe(true);
    }
  });
});

describe('viewer filter index', () => {
  it.each([['water cycle', 'water_cycle'], ['heart', 'heart'], ['battery', 'battery'], ['microscope', 'microscope'], ['volcano', 'volcano'], ['plant cell', 'plant_cell'], ['prism', 'prism'], ['solar system', 'solar_system']])('"%s" gives %s', (query, id) => {
    expect(top(query)?.id).toBe(id);
  });

  it.each([['battery', 'battery'], ['lemon battery', 'lemon_battery'], ['volcano', 'volcano'], ['volcano experiment', 'volcano_experiment'], ['baking soda volcano', 'volcano_experiment'], ['magnet', 'bar_magnet'], ['candle', 'candle'], ['heart', 'heart'], ['rocket', 'rocket']])('ranks the object that is the word first: "%s" gives %s', (query, id) => {
    expect(top(query)?.id).toBe(id);
  });

  it('finds every built entry first by its own name', () => {
    for (const e of entries) expect(top(e.name)?.id, e.name).toBe(e.id);
  });

  it('handles plurals and filler words', () => {
    expect(top('the batteries')?.id).toBe('battery');
    expect(top('a model of the heart')?.id).toBe('heart');
  });

  it('returns nothing for gibberish or an empty query', () => {
    expect(index.search('qzxv wkjh')).toEqual([]);
    expect(index.search('   ')).toEqual([]);
    expect(index.search('the of')).toEqual([]);
  });

  it('respects the limit and is stable', () => {
    expect(index.search('cell', 2)).toHaveLength(2);
    expect(index.search('lens', 5).map((e) => e.id)).toEqual(index.search('lens', 5).map((e) => e.id));
  });
});
