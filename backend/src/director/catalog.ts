// The director's view of the equipment catalog. The real search lives in lib/catalog-search.ts, which is
// still being written (catalog v2). Until it lands this file returns nothing, so every object beat is a
// board-only beat (DS-4). When it lands, replace the two bodies below with calls into it and nothing else changes.

export interface CatalogPart {
  id: string;
  label: string;
  description?: string;
}

export interface CatalogAction {
  id: string;
  label: string;
  description?: string;
  parts?: string[];
}

export interface CatalogObject {
  id: string;
  name: string;
  description: string;
  parts: CatalogPart[];
  actions: CatalogAction[];
}

export interface Candidate extends CatalogObject {
  score: number;
}

export interface CatalogPort {
  /** At most 8 candidates, best first. Empty when nothing shares a stem with the query's head noun (EC2-13). */
  candidates(query: string): Candidate[];
  entry(id: string): CatalogObject | undefined;
}

export const MAX_CANDIDATES = 8;

export function catalogCandidates(_query: string): Candidate[] {
  return [];
}

export function catalogEntry(_id: string): CatalogObject | undefined {
  return undefined;
}

export const defaultCatalog: CatalogPort = { candidates: catalogCandidates, entry: catalogEntry };
