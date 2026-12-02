// The director's view of the equipment catalog. Search is lib/catalog-search.ts (EC2-13). What this file does not
// have yet is the catalog v2 data in the deployed bundle, so `defaultCatalog` is empty and every object beat is a
// board-only beat (DS-4) until someone passes entries to `createCatalogPort`. The dev server does that from the
// catalog file when one exists.
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { buildCatalogIndex, MAX_CANDIDATES as SEARCH_MAX } from '../lib/catalog-search';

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
  aliases?: string[];
  subjects?: string[];
  parts: CatalogPart[];
  actions: CatalogAction[];
}

export interface Candidate extends CatalogObject {
  score: number;
  /** The beat's query names this object. It wins without asking the finder. */
  exact?: boolean;
}

export interface CatalogPort {
  /** At most 8 candidates, best first. Empty when nothing shares a stem with the query's head noun. */
  candidates(query: string): Candidate[];
  entry(id: string): CatalogObject | undefined;
}

export const MAX_CANDIDATES = SEARCH_MAX;

export function createCatalogPort(entries: readonly CatalogObject[]): CatalogPort {
  const index = buildCatalogIndex(entries);
  return {
    candidates: (query) => index.search(query, MAX_CANDIDATES).map(({ entry, score, exact }) => ({ ...entry, score, ...(exact ? { exact } : {}) })),
    entry: (id) => index.get(id),
  };
}

export const defaultCatalog: CatalogPort = createCatalogPort([]);
export const catalogCandidates = (query: string): Candidate[] => defaultCatalog.candidates(query);
export const catalogEntry = (id: string): CatalogObject | undefined => defaultCatalog.entry(id);

// Only what the director reads. One bad entry is skipped, it does not take the catalog down.
const EntrySchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(100),
  aliases: z.array(z.string()).optional(),
  description: z.string().default(''),
  subjects: z.array(z.string()).optional(),
  parts: z.array(z.object({ id: z.string(), label: z.string(), description: z.string().optional() })),
  actions: z.array(z.object({ id: z.string(), label: z.string(), description: z.string().optional(), parts: z.array(z.string()).optional() })),
});

export function parseCatalogEntries(json: unknown): CatalogObject[] {
  if (!Array.isArray(json)) return [];
  const out: CatalogObject[] = [];
  for (const raw of json) {
    const parsed = EntrySchema.safeParse(raw);
    if (parsed.success) out.push(parsed.data);
  }
  return out;
}

export function loadCatalogFile(path: string): CatalogObject[] {
  return parseCatalogEntries(JSON.parse(readFileSync(path, 'utf8')));
}
