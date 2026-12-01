import { describe, expect, it } from 'vitest';
import { assertTotal, expandFamily, product } from '../equipment/expand.mjs';
import { deriveEffects } from '../equipment/effects.mjs';
import { catalogEntry } from '../equipment/catalog-schema.mjs';
import { ax } from '../equipment/kit.mjs';
import { families } from '../equipment/families/index.mjs';

const fam = (over = {}) => ({
  id: 'demo', name: 'Demo', category: 'labware', subjects: ['chemistry'], grade: '6-8', tags: ['demo'], count: 4,
  axes: { size: ax([['s', 'small', 1], ['l', 'large', 2]]), color: ax([['red', 'red', 'r'], ['blue', 'blue', 'b'], ['green', 'green', 'g']]) },
  ...over,
});

describe('expandFamily', () => {
  it('builds the full product in axis order', () => {
    expect(product(fam().axes)).toHaveLength(6);
  });

  it('spreads picks over the whole product so late values are not dropped', () => {
    const ids = expandFamily(fam({ count: 3 })).map((v) => v.id);
    expect(ids).toEqual(['demo-s-red', 'demo-s-green', 'demo-l-blue']);
  });

  it('throws when more variants are requested than exist', () => {
    expect(() => expandFamily(fam({ count: 7 }))).toThrow(/6 combinations/);
  });

  it('names variants from axis labels and collects label words as tags', () => {
    const [v] = expandFamily(fam({ count: 1 }));
    expect(v.name).toBe('Demo (small, red)');
    expect(v.tags).toEqual(expect.arrayContaining(['demo', 'small', 'red']));
  });

  it('allows a grade band that depends on the variant', () => {
    const v = expandFamily(fam({ count: 1, grade: (p) => (p.size.value > 1 ? '9-12' : '3-5') }));
    expect(v[0].grade).toBe('3-5');
  });
});

describe('assertTotal', () => {
  it('fails when counts do not add up', () => {
    expect(() => assertTotal([{ count: 2 }, { count: 3 }], 6)).toThrow(/add up to 5/);
    expect(() => assertTotal([{ count: 2 }, { count: 4 }], 6)).not.toThrow();
  });
});

describe('deriveEffects', () => {
  it('always allows outline and label, and explode for three or more real parts', () => {
    expect(deriveEffects(fam(), ['part_a', 'part_label'])).toEqual(['highlight_outline', 'label_pop']);
    expect(deriveEffects(fam(), ['part_a', 'part_b', 'part_c'])).toContain('explode_parts');
  });

  it('adds category defaults and rejects unknown effects', () => {
    expect(deriveEffects(fam({ category: 'biology' }), ['part_a'])).toContain('grow_scale');
    expect(() => deriveEffects(fam({ effects: ['sparkle'] }), ['part_a'])).toThrow(/unknown effect/);
  });
});

describe('catalog entry schema', () => {
  const ok = { id: 'beaker-50ml', name: 'Beaker', family: 'beaker', tags: ['a', 'b', 'c'], subjects: ['chemistry'], gradeBand: '6-8', nodes: ['part_vessel'], effects: ['label_pop'] };
  it('accepts a valid entry and rejects unknown keys, bad nodes and bad effects', () => {
    expect(catalogEntry.safeParse(ok).success).toBe(true);
    expect(catalogEntry.safeParse({ ...ok, extra: 1 }).success).toBe(false);
    expect(catalogEntry.safeParse({ ...ok, nodes: ['vessel'] }).success).toBe(false);
    expect(catalogEntry.safeParse({ ...ok, effects: ['nope'] }).success).toBe(false);
  });
});

describe('family definitions', () => {
  it('add up to 1500 items with enough headroom in every family', () => {
    expect(families.reduce((s, f) => s + f.count, 0)).toBe(1500);
    for (const f of families) expect(product(f.axes).length, f.id).toBeGreaterThanOrEqual(f.count);
  });

  it('have unique family ids', () => {
    expect(new Set(families.map((f) => f.id)).size).toBe(families.length);
  });
});
