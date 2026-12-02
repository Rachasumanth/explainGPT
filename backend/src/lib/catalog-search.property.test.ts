import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildCatalogIndex, tokenize, type SearchableEntry } from './catalog-search';

const word = fc.stringMatching(/^[a-z]{3,9}$/);
const entry = fc.record({ id: fc.uuid(), name: fc.array(word, { minLength: 1, maxLength: 3 }).map((w) => w.join(' ')) });

describe('catalog search invariants', () => {
  it('returns the same ranking whatever the order of the catalog', () => {
    fc.assert(fc.property(fc.array(entry, { minLength: 1, maxLength: 12 }), word, (entries, q) => {
      const list: SearchableEntry[] = entries;
      const a = buildCatalogIndex(list).search(q).map((c) => c.entry.id);
      const b = buildCatalogIndex([...list].reverse()).search(q).map((c) => c.entry.id);
      expect(a).toEqual(b);
    }));
  });

  it('never returns an entry that lacks the head noun, and never more than 8', () => {
    fc.assert(fc.property(fc.array(entry, { maxLength: 30 }), fc.array(word, { minLength: 1, maxLength: 3 }), (entries, q) => {
      const res = buildCatalogIndex(entries).search(q.join(' '));
      expect(res.length).toBeLessThanOrEqual(8);
      const stems = new Set(tokenize(q.join(' ')));
      for (const r of res) expect(tokenize(r.entry.name).some((t) => stems.has(t))).toBe(true);
    }));
  });

  it('finds an entry by its own name', () => {
    fc.assert(fc.property(fc.array(entry, { minLength: 1, maxLength: 10 }), fc.nat(), (entries, i) => {
      const target = entries[i % entries.length] as SearchableEntry;
      if (!tokenize(target.name).length) return;
      expect(buildCatalogIndex(entries).search(target.name).map((c) => c.entry.id)).toContain(target.id);
    }));
  });
});
