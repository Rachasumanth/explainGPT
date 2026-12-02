import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '../scene/api';
import { buildReport, checkFacts, failedLoad, resultFor, SIZE_CAP_BYTES, type FileFacts } from './report';

const entry: CatalogEntry = {
  id: 'x-1', name: 'Thing', family: 'x', tags: ['a', 'b', 'c'], subjects: ['physics'], gradeBand: '6-8',
  nodes: ['part_a', 'part_b'], effects: ['highlight_outline'],
};
const good: FileFacts = { bytes: 20_000, partNames: ['part_a', 'part_b'], meshVertexCounts: [24, 36], size: [0.1, 0.2, 0.1] };

describe('checkFacts', () => {
  it('passes a matching file', () => {
    expect(checkFacts(entry, good)).toEqual([]);
  });

  it('flags the size cap only above 150 KB', () => {
    expect(checkFacts(entry, { ...good, bytes: SIZE_CAP_BYTES })).toEqual([]);
    expect(checkFacts(entry, { ...good, bytes: SIZE_CAP_BYTES + 1 }).map((p) => p.kind)).toEqual(['too_large']);
  });

  it('flags nodes in both directions with their names', () => {
    const p = checkFacts(entry, { ...good, partNames: ['part_a', 'part_extra'] });
    expect(p).toEqual([
      { kind: 'nodes_missing_in_file', detail: 'part_b' },
      { kind: 'nodes_missing_in_catalog', detail: 'part_extra' },
    ]);
  });

  it('flags no meshes, empty meshes and zero-size bounds as empty geometry', () => {
    expect(checkFacts(entry, { ...good, meshVertexCounts: [], size: null })[0]?.detail).toBe('no meshes');
    expect(checkFacts(entry, { ...good, meshVertexCounts: [12, 0] })[0]?.detail).toBe('mesh with no vertices');
    expect(checkFacts(entry, { ...good, size: [0, 0, 0] })[0]?.detail).toBe('zero-size bounds');
    expect(checkFacts(entry, { ...good, size: [NaN, NaN, NaN] })[0]?.kind).toBe('empty_geometry');
  });
});

describe('buildReport', () => {
  it('counts loads and problems by kind and lists only failing items', () => {
    const results = [
      resultFor(entry, good),
      resultFor({ ...entry, id: 'x-2' }, { ...good, bytes: SIZE_CAP_BYTES + 5, partNames: ['part_a'] }),
      failedLoad('x-3', new Error('HTTP 404')),
    ];
    const r = buildReport(results, new Date('2025-01-01T00:00:00Z'));
    expect(r).toMatchObject({ checked: 3, loaded: 2, withProblems: 2, byKind: { too_large: 1, nodes_missing_in_file: 1, load_failed: 1 } });
    expect(r.items.map((i) => i.id)).toEqual(['x-2', 'x-3']);
    expect(r.generatedAt).toBe('2025-01-01T00:00:00.000Z');
  });
});
