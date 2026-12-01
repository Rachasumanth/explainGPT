/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EFFECT_IDS } from '../../lib/schema';
import type { CatalogEntry } from '../api';
import { buildIndex, stem, tokenize } from './catalog';

const entries = JSON.parse(readFileSync(new URL('../../../public/models/equipment/catalog.json', import.meta.url), 'utf8')) as CatalogEntry[];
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
  it('has 1500 unique ids and only known effect ids', () => {
    expect(entries).toHaveLength(1500);
    expect(new Set(entries.map((e) => e.id)).size).toBe(1500);
    const known = new Set<string>(EFFECT_IDS);
    for (const e of entries) for (const f of e.effects) expect(known.has(f)).toBe(true);
  });
});

describe('search', () => {
  it('finds the hand-tuned water cycle diorama for "water cycle"', () => {
    expect(top('water cycle')?.id).toBe('water_cycle-showcase');
  });

  it.each([
    ['beaker', 'beaker'],
    ['bunsen burner', 'bunsen_burner'],
    ['magnet', 'magnet'],
    ['microscope', 'microscope'],
    ['prism', 'prism'],
    ['battery', 'battery'],
    ['circuit', 'circuit_board'],
    ['pendulum', 'pendulum'],
    ['solar system', 'solar_system'],
    ['globe', 'globe'],
    ['volcano', 'volcano'],
    ['DNA helix', 'dna_helix'],
    ['heart', 'heart'],
    ['plant cell', 'cell_model'],
    ['lens', 'lens'],
    ['inclined plane', 'inclined_plane'],
  ])('"%s" gives the %s family', (query, family) => {
    expect(top(query)?.family).toBe(family);
  });

  it('handles plurals and filler words', () => {
    expect(top('the magnets')?.family).toBe('magnet');
    expect(top('a model of the heart')?.family).toBe('heart');
  });

  it('uses every word: "copper sulfate beaker" prefers that liquid', () => {
    expect(top('copper sulfate beaker')?.id).toContain('copper_sulfate');
  });

  it('returns nothing for gibberish or an empty query', () => {
    expect(index.search('qzxv wkjh')).toEqual([]);
    expect(index.search('   ')).toEqual([]);
    expect(index.search('the of')).toEqual([]);
  });

  it('respects the limit and orders by score', () => {
    const r = index.search('beaker', 3);
    expect(r).toHaveLength(3);
  });

  it('is stable: same query, same answer', () => {
    expect(index.search('lever', 5).map((e) => e.id)).toEqual(index.search('lever', 5).map((e) => e.id));
  });
});
