// Fixes a misspelled topic word ("roket", "photosynthsis") before the lesson starts, so the opener, the board title and
// the plan request all use the right word. Only a clear fix is applied: when two different words are equally close the
// result says so and the chat asks, instead of guessing.
import { TEMPLATE_TOPICS } from './template-data';

export interface TopicFix {
  /** The topic with every clear fix applied. */
  topic: string;
  /** Set when a word could be two or more words. The first such word and its candidates. */
  ambiguous?: { word: string; options: string[] };
  /** At least one word was replaced. */
  changed: boolean;
}

/** Words the student could mean besides the built-in lesson vocabulary, such as the names of the 3D objects. */
export type WordSource = (word: string) => readonly string[];

const wordsOf = (text: string): string[] => text.toLowerCase().match(/[a-z]+/g) ?? [];

/** The word with its plural or its singular, so "rockets" is known when "rocket" is and the other way round. */
function inflections(w: string): string[] {
  const out = [`${w}s`, `${w}es`];
  if (w.endsWith('ies')) out.push(`${w.slice(0, -3)}y`);
  if (w.endsWith('es')) out.push(w.slice(0, -2));
  if (w.endsWith('s')) out.push(w.slice(0, -1));
  return out;
}

const TEMPLATE_WORDS = new Set(TEMPLATE_TOPICS.flatMap((t) => [t.title, ...t.keywords].flatMap(wordsOf)).filter((w) => w.length >= 4));

// Edit distance, or max + 1 when it is larger.
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return Math.min(prev[b.length]!, max + 1);
}

/** Corrects words of five letters or more that no vocabulary knows. Same first letter, so "french" never becomes "trench". */
export function correctTopic(topic: string, more: WordSource = () => []): TopicFix {
  let ambiguous: TopicFix['ambiguous'];
  let changed = false;
  const fixed = topic.replace(/[A-Za-z]{5,}/g, (word) => {
    const w = word.toLowerCase();
    const extra = more(w).flatMap(wordsOf);
    if (TEMPLATE_WORDS.has(w) || extra.includes(w)) return word;
    // A plural or singular of a known word is spelled right. Turning "rockets" into "rocket" would change what was asked.
    if (inflections(w).some((f) => TEMPLATE_WORDS.has(f) || extra.includes(f))) return word;
    const max = w.length >= 9 ? 2 : 1;
    let bestD = max + 1;
    let best: string[] = [];
    for (const c of new Set([...TEMPLATE_WORDS, ...extra])) {
      if (c[0] !== w[0] || c.length < 5) continue;
      const d = editDistance(w, c, max);
      if (d < bestD) { bestD = d; best = [c]; } else if (d === bestD && d <= max) best.push(c);
    }
    if (best.length === 1) {
      changed = true;
      return word[0] === word[0]!.toUpperCase() ? best[0]![0]!.toUpperCase() + best[0]!.slice(1) : best[0]!;
    }
    if (best.length > 1) ambiguous ??= { word, options: best.sort().slice(0, 3) };
    return word;
  });
  return { topic: fixed, ...(ambiguous ? { ambiguous } : {}), changed };
}
