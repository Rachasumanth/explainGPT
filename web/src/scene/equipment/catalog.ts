import type { CatalogEntry } from '../api';

// Field weights for a matched query token. A family or name hit says what the thing is, tags say what it is for.
const W = { family: 8, name: 5, tag: 4, id: 2.5, subject: 2 };
const STOP = new Set(['a', 'an', 'the', 'of', 'and', 'or', 'to', 'for', 'with', 'in', 'on', 'model', 'show', 'diagram', 'demo', 'demonstration']);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(stem)
    .filter((t) => !STOP.has(t));
}

/** Plural to singular, enough for "magnets", "batteries", "lenses". */
const KEEP = new Set(['lens', 'gas', 'axis', 'bus', 'focus', 'analysis', 'mass', 'series']);

export function stem(w: string): string {
  if (KEEP.has(w)) return w;
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(ses|xes|ches|shes)$/.test(w)) return w.endsWith('lenses') ? 'lens' : w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
  return w;
}

interface Indexed {
  entry: CatalogEntry;
  family: Set<string>;
  name: Set<string>;
  tags: Set<string>;
  id: Set<string>;
  subjects: Set<string>;
  /** Word sets that name the entry outright: its name first, then its id and aliases. */
  names: string[];
}

const key = (tokens: Iterable<string>) => [...new Set(tokens)].sort().join(' ');

export interface CatalogIndex {
  size: number;
  search(query: string, limit?: number): CatalogEntry[];
  get(id: string): CatalogEntry | undefined;
}

export function buildIndex(entries: readonly CatalogEntry[]): CatalogIndex {
  const items: Indexed[] = entries.map((entry) => ({
    entry,
    family: new Set(tokenize(entry.family)),
    name: new Set(tokenize(entry.name)),
    tags: new Set(entry.tags.flatMap(tokenize)),
    id: new Set(tokenize(entry.id)),
    subjects: new Set(entry.subjects.flatMap(tokenize)),
    names: [entry.name, entry.id.replace(/_/g, ' '), ...(entry.aliases ?? [])].map((n) => key(tokenize(n))),
  }));
  const byId = new Map(entries.map((e) => [e.id, e]));

  const hit = (set: Set<string>, token: string): number => {
    if (set.has(token)) return 1;
    if (token.length < 4) return 0;
    // Prefix match so "magnet" finds "magnetic" and "photosynth" finds "photosynthesis". Weaker than an exact hit.
    for (const s of set) if (s.length >= 4 && (s.startsWith(token) || token.startsWith(s))) return 0.55;
    return 0;
  };

  function score(it: Indexed, tokens: string[]): number {
    let total = 0;
    let matched = 0;
    for (const t of tokens) {
      const s = Math.max(
        hit(it.family, t) * W.family,
        hit(it.name, t) * W.name,
        hit(it.tags, t) * W.tag,
        hit(it.id, t) * W.id,
        hit(it.subjects, t) * W.subject,
      );
      if (s > 0) { total += s; matched++; }
    }
    if (matched === 0) return 0;
    // Matching every word beats matching one word very well.
    if (matched === tokens.length) total += 5;
    else total *= matched / tokens.length;
    // The hand-tuned showcase is the best default for its family.
    if (it.entry.id.endsWith('-showcase')) total += 1.5;
    return total;
  }

  return {
    size: items.length,
    get: (id) => byId.get(id),
    search(query, limit = 5) {
      const tokens = [...new Set(tokenize(query))];
      if (tokens.length === 0) return [];
      const queryKey = key(tokens);
      const scored: { entry: CatalogEntry; s: number; i: number; rank: number; extra: number }[] = [];
      items.forEach((it, i) => {
        const s = score(it, tokens);
        if (s > 0) scored.push({ entry: it.entry, s, i, rank: it.names[0] === queryKey ? 0 : it.names.includes(queryKey) ? 1 : 2, extra: [...it.name].filter((w) => !tokens.includes(w)).length });
      });
      // The object that is the word wins ("battery" is the battery, not the lemon battery): an exact name, then an exact
      // alias or id, then fewest extra words, then tier 1 over tier 2. Catalog order is the last tie-break, which keeps the
      // first (plainest) variant of a family on top.
      const tier = (x: { entry: CatalogEntry }) => x.entry.tier ?? 2;
      scored.sort((a, b) => a.rank - b.rank || (a.rank === 2 ? b.s - a.s : 0) || a.extra - b.extra || tier(a) - tier(b) || a.i - b.i);
      return scored.slice(0, limit).map((x) => x.entry);
    },
  };
}
