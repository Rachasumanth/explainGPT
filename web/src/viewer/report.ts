import type { CatalogEntry } from '../scene/api';

export const SIZE_CAP_BYTES = 150 * 1024;

export type ProblemKind = 'load_failed' | 'nodes_missing_in_file' | 'nodes_missing_in_catalog' | 'too_large' | 'empty_geometry';

export interface Problem { kind: ProblemKind; detail: string }

/** What check-all reads out of a parsed glb. Kept free of three.js types so the rules below are plain data tests. */
export interface FileFacts {
  bytes: number;
  /** Every `part_*` node name found in the file. */
  partNames: string[];
  /** Vertex count of each mesh primitive. */
  meshVertexCounts: number[];
  /** Bounding box size in metres, or null when there is no geometry to measure. */
  size: [number, number, number] | null;
}

export interface ItemResult {
  id: string;
  ok: boolean;
  problems: Problem[];
  bytes?: number;
}

export function checkFacts(entry: CatalogEntry, f: FileFacts): Problem[] {
  const out: Problem[] = [];
  if (f.bytes > SIZE_CAP_BYTES) out.push({ kind: 'too_large', detail: `${f.bytes} bytes, cap is ${SIZE_CAP_BYTES}` });

  const inFile = new Set(f.partNames);
  const listed = new Set(entry.nodes);
  const absent = entry.nodes.filter((n) => !inFile.has(n));
  if (absent.length) out.push({ kind: 'nodes_missing_in_file', detail: absent.join(', ') });
  const unlisted = [...inFile].filter((n) => !listed.has(n));
  if (unlisted.length) out.push({ kind: 'nodes_missing_in_catalog', detail: unlisted.join(', ') });

  const flat = !f.size || f.size.every((d) => !(d > 1e-6));
  if (f.meshVertexCounts.length === 0 || f.meshVertexCounts.some((n) => n === 0) || flat) {
    const why = f.meshVertexCounts.length === 0 ? 'no meshes' : f.meshVertexCounts.some((n) => n === 0) ? 'mesh with no vertices' : 'zero-size bounds';
    out.push({ kind: 'empty_geometry', detail: why });
  }
  return out;
}

export function failedLoad(id: string, error: unknown): ItemResult {
  const detail = error instanceof Error ? error.message : String(error);
  return { id, ok: false, problems: [{ kind: 'load_failed', detail }] };
}

export function resultFor(entry: CatalogEntry, f: FileFacts): ItemResult {
  const problems = checkFacts(entry, f);
  return { id: entry.id, ok: problems.length === 0, problems, bytes: f.bytes };
}

export interface Report {
  generatedAt: string;
  checked: number;
  loaded: number;
  withProblems: number;
  byKind: Partial<Record<ProblemKind, number>>;
  /** Only the items that have problems. Passing items are counted, not listed, to keep the file readable. */
  items: ItemResult[];
}

export function buildReport(results: readonly ItemResult[], now: Date = new Date()): Report {
  const byKind: Partial<Record<ProblemKind, number>> = {};
  const items = results.filter((r) => !r.ok);
  for (const r of items) for (const k of new Set(r.problems.map((p) => p.kind))) byKind[k] = (byKind[k] ?? 0) + 1;
  const loaded = results.filter((r) => !r.problems.some((p) => p.kind === 'load_failed')).length;
  return { generatedAt: now.toISOString(), checked: results.length, loaded, withProblems: items.length, byKind, items };
}
