// Token search over the equipment catalog (EC2-13). Pure and dependency free so the backend and the web app share it.
// The rule that keeps "rocket" away from "rock": a candidate must share a whole stem with the query's head noun.
// There is no prefix matching.

export interface SearchableEntry {
  id: string;
  name: string;
  aliases?: readonly string[];
  description?: string;
  parts?: readonly { label: string }[];
  subjects?: readonly string[];
  /** Catalog v1 fields, only read while the old entries are still around. */
  tags?: readonly string[];
  family?: string;
}

export interface Candidate<T extends SearchableEntry = SearchableEntry> {
  entry: T;
  score: number;
}

export const MAX_CANDIDATES = 8;

// Dropped from the query and from every field.
const STOP = new Set(['a', 'an', 'the', 'of', 'and', 'or', 'to', 'for', 'with', 'in', 'on', 'at', 'is', 'are', 'it', 'its', 'this', 'that', 'my', 'me', 'please', 'can', 'you']);
// Kept for matching but never chosen as the head noun: "rocket model" is about the rocket.
const GENERIC = new Set([
  'model', 'diagram', 'demo', 'demonstration', 'show', 'display', 'picture', 'image', 'object', 'thing', 'work', 'working', 'works',
  'how', 'what', 'why', 'explain', 'explanation', 'structure', 'inside', 'part', 'function', 'process', 'cutaway', 'animation',
  'simulation', 'experiment', 'example', 'lesson', 'introduction', 'basic', 'tool', 'equipment', 'apparatus', 'launch', 'use', 'look',
]);

const IRREGULAR: Record<string, string> = {
  leaves: 'leaf', wolves: 'wolf', knives: 'knife', halves: 'half', lives: 'life', shelves: 'shelf', calves: 'calf', loaves: 'loaf',
  mice: 'mouse', teeth: 'tooth', feet: 'foot', geese: 'goose', men: 'man', women: 'woman', children: 'child', people: 'person',
  cacti: 'cactus', fungi: 'fungus', nuclei: 'nucleus', vertebrae: 'vertebra', larvae: 'larva', lenses: 'lens', analyses: 'analysis',
  axes: 'axis', hypotheses: 'hypothesis', matrices: 'matrix', indices: 'index', bases: 'base', phases: 'phase',
};
const KEEP = new Set(['lens', 'gas', 'axis', 'bus', 'focus', 'analysis', 'mass', 'series', 'species', 'sheep', 'fish', 'deer', 'bacteria', 'physics', 'mathematics', 'news', 'glass', 'canvas', 'chassis', 'atlas', 'cactus', 'nucleus', 'fungus', 'virus', 'octopus', 'asparagus', 'hippopotamus', 'status', 'always', 'across']);

export function stem(word: string): string {
  const w = word;
  const irregular = IRREGULAR[w];
  if (irregular) return irregular;
  if (KEEP.has(w) || w.length <= 3) return w;
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 6 && w.endsWith('oes')) return w.slice(0, -2);
  if (w.length > 4 && /(ses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s') && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing') && w.length - 3 >= 4) return w.slice(0, -3);
  return w;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !STOP.has(t))
    .map(stem);
}

/** Last token that is not a generic word. Falls back to the last token when everything is generic. */
export function headNoun(tokens: readonly string[]): string | undefined {
  for (let i = tokens.length - 1; i >= 0; i--) {
    const t = tokens[i] as string;
    if (!GENERIC.has(t) && !GENERIC.has(`${t}s`)) return t;
  }
  return tokens[tokens.length - 1];
}

// Weight of a token found in each field. Names and aliases say what the thing is, the rest says what it is near.
const W = { name: 10, alias: 8, family: 6, tag: 4, part: 2, description: 1.6, subject: 1 };

interface Indexed<T extends SearchableEntry> {
  entry: T;
  name: Set<string>;
  nameKey: string;
  alias: Set<string>;
  aliasKeys: Set<string>;
  family: Set<string>;
  tag: Set<string>;
  part: Set<string>;
  description: Set<string>;
  subject: Set<string>;
}

export interface CatalogSearchIndex<T extends SearchableEntry = SearchableEntry> {
  readonly size: number;
  get(id: string): T | undefined;
  search(query: string, limit?: number): Candidate<T>[];
}

const key = (tokens: string[]) => [...new Set(tokens)].sort().join(' ');

export function buildCatalogIndex<T extends SearchableEntry>(entries: readonly T[]): CatalogSearchIndex<T> {
  const items: Indexed<T>[] = entries.map((entry) => ({
    entry,
    name: new Set(tokenize(entry.name)),
    nameKey: key(tokenize(entry.name)),
    alias: new Set((entry.aliases ?? []).flatMap(tokenize)),
    aliasKeys: new Set((entry.aliases ?? []).map((a) => key(tokenize(a)))),
    family: new Set(tokenize((entry.family ?? '').replace(/_/g, ' '))),
    tag: new Set((entry.tags ?? []).flatMap(tokenize)),
    part: new Set((entry.parts ?? []).flatMap((p) => tokenize(p.label))),
    description: new Set(tokenize(entry.description ?? '')),
    subject: new Set((entry.subjects ?? []).flatMap(tokenize)),
  }));
  const byId = new Map(entries.map((e) => [e.id, e]));

  const fields = ['name', 'alias', 'family', 'tag', 'part', 'description', 'subject'] as const;
  const best = (it: Indexed<T>, token: string): number => {
    let s = 0;
    for (const f of fields) if (it[f].has(token)) s = Math.max(s, W[f]);
    return s;
  };

  return {
    size: items.length,
    get: (id) => byId.get(id),
    search(query, limit = MAX_CANDIDATES) {
      const tokens = [...new Set(tokenize(query))];
      const head = headNoun(tokenize(query));
      if (!tokens.length || !head) return [];
      const queryKey = key(tokens);
      const out: Candidate<T>[] = [];
      for (const it of items) {
        // The gate: a candidate has to mention the head noun somewhere, whole stem only.
        if (!best(it, head)) continue;
        let total = 0;
        let matched = 0;
        for (const t of tokens) {
          const s = best(it, t);
          if (s) { total += s; matched++; }
        }
        if (matched === tokens.length) total += 6;
        else total *= 0.5 + (0.5 * matched) / tokens.length;
        if (it.nameKey === queryKey) total += 20;
        else if (it.aliasKeys.has(queryKey)) total += 16;
        // An entry whose name is the head noun alone ("cake") beats "cake pops" for the query "cake".
        if (it.name.size === 1 && it.name.has(head)) total += 3;
        out.push({ entry: it.entry, score: Math.round(total * 100) / 100 });
      }
      out.sort((a, b) => b.score - a.score || (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0));
      return out.slice(0, Math.max(0, limit));
    },
  };
}

export function searchCatalog<T extends SearchableEntry>(entries: readonly T[], query: string, limit = MAX_CANDIDATES): Candidate<T>[] {
  return buildCatalogIndex(entries).search(query, limit);
}
