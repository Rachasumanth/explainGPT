import type { ClipMeta, Rng } from './intents';

// Free text to body clip, for chat requests like "dance", "sit down" or "give me a little wave".
// A clip is scored by how many of the query's words it has in its name, keywords and description, rare words counting more.

const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'to', 'of', 'for', 'with', 'me', 'my', 'you', 'your', 'us', 'we', 'it', 'is', 'are', 'can', 'could', 'would', 'will', 'please', 'show', 'let', 'lets', 'do', 'does', 'go', 'now', 'just', 'some', 'little', 'bit', 'teacher', 'miss', 'again', 'something', 'like', 'want', 'make', 'give', 'try', 'then', 'on', 'in', 'at', 'up', 'down', 'out', 'be', 'i', 'that', 'this']);
// Words people use for what the library calls something else.
const SYNONYM: Record<string, string> = {
  seated: 'sit', sitting: 'sit', seat: 'sit', chair: 'sit', hi: 'wave', hello: 'wave', goodbye: 'wave', bye: 'wave', greet: 'wave', waving: 'wave',
  boogie: 'dance', groove: 'dance', twirl: 'dance', hop: 'jump', leap: 'jump', stroll: 'walk', march: 'walk', jog: 'run', sprint: 'run', applaud: 'clap',
  squat: 'crouch', kneel: 'crouch', sleep: 'lie', lying: 'lie', laying: 'lie', cheer: 'celebrate', celebrat: 'celebrate', yes: 'nod', agree: 'nod',
  confused: 'shrug', puzzled: 'shrug', mad: 'angry', furious: 'angry', frightened: 'scared', afraid: 'scared', ponder: 'think',
};

export function stem(word: string): string {
  let w = word.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (SYNONYM[w]) w = SYNONYM[w]!;
  if (w.length > 4 && w.endsWith('ing')) {
    w = w.slice(0, -3);
    if (w.length > 2 && w[w.length - 1] === w[w.length - 2] && !'lsz'.includes(w[w.length - 1]!)) w = w.slice(0, -1);
  } else if (w.length > 3 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('es')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  return SYNONYM[w] ?? w;
}

export function queryTokens(query: string): string[] {
  const out: string[] = [];
  for (const raw of query.toLowerCase().split(/[^a-z0-9]+/)) {
    if (!raw || STOP.has(raw)) continue;
    const t = stem(raw);
    if (t.length > 1 && !out.includes(t)) out.push(t);
  }
  return out;
}

const tokensOf = (text: string) => new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(stem));

// What the words of the request say about where to look, so "sit" prefers seated clips over a clip that merely says "sit".
const CONTEXT: Array<{ words: string[]; categories: string[] }> = [
  { words: ['sit'], categories: ['seated'] },
  { words: ['wave', 'bow', 'welcome', 'greet'], categories: ['greeting', 'core_teacher'] },
  { words: ['walk', 'run', 'jog'], categories: ['locomotion'] },
];

const FIT_WEIGHT = { good: 1, approx: 0.9, weak: 0.65 } as const;

export interface Ranked {
  meta: ClipMeta;
  score: number;
}

export interface RankOptions {
  /** The clip will be looped until the next request, so a clip that loops fits better than one that ends in a different pose. */
  hold?: boolean;
}

export function rankBodyClips(query: string, library: readonly ClipMeta[], opts: RankOptions = {}): Ranked[] {
  const tokens = queryTokens(query);
  if (!tokens.length || !library.length) return [];
  const docs = library.map((c) => ({ name: tokensOf(c.name.replace(/^(mgv|casual|conv|posture|bandai)_/, '')), keys: tokensOf(c.keywords ?? ''), desc: tokensOf(c.description ?? '') }));
  const df = new Map<string, number>();
  for (const t of tokens) df.set(t, docs.filter((d) => d.name.has(t) || d.keys.has(t) || d.desc.has(t)).length);
  const categories = new Set(CONTEXT.filter((c) => c.words.some((w) => tokens.includes(w))).flatMap((c) => c.categories));
  const ranked: Ranked[] = [];
  library.forEach((meta, i) => {
    const d = docs[i]!;
    let score = 0;
    let hits = 0;
    for (const t of tokens) {
      // The description is the library's own words for the motion, so it counts like the name.
      const where = d.name.has(t) || d.desc.has(t) ? 3 : d.keys.has(t) ? 2 : 0;
      if (!where) continue;
      hits++;
      score += where * (1 + Math.log((library.length + 1) / ((df.get(t) ?? 0) + 1)));
    }
    if (!hits) return;
    // Matching every word of the request beats matching one word strongly.
    score *= 0.5 + (0.5 * hits) / tokens.length;
    if (categories.has(meta.category ?? '')) score *= 1.5;
    score *= FIT_WEIGHT[meta.fit ?? 'good'];
    // Of equally good matches the plain ones that the lesson uses itself come first (a friendly wave before an angry one).
    if (meta.lesson) score *= 1.1;
    if (opts.hold) score *= meta.loop ? 1.3 : 0.85;
    ranked.push({ meta, score });
  });
  return ranked.sort((a, b) => b.score - a.score || a.meta.name.localeCompare(b.meta.name));
}

/**
 * The clip to play for a request. Clips within 5% of the best score are equals, one of them is chosen at random so asking
 * twice does not give the same clip, and `avoid` (the clip played for the last request) is skipped when there is a choice.
 */
export function pickBodyClip(query: string, library: readonly ClipMeta[], rng: Rng, avoid?: string, opts: RankOptions = {}): ClipMeta | undefined {
  const ranked = rankBodyClips(query, library, opts);
  if (!ranked.length) return undefined;
  const top = ranked[0]!.score;
  let close = ranked.filter((r) => r.score >= top * 0.95);
  if (close.length > 1 && avoid) close = close.filter((r) => r.meta.name !== avoid);
  return close[Math.min(close.length - 1, Math.floor(rng() * close.length))]!.meta;
}
