// Word timing estimates shared by the lip sync and by the speech timer fallback.
// Real browsers only give us word start events, so everything between them is a guess.

export interface WordSpan {
  text: string;
  /** Index of the first character in the narration. */
  start: number;
  /** Index after the last character. */
  end: number;
}

export interface TimedWord extends WordSpan {
  startMs: number;
  endMs: number;
  /** Silence after the word, from punctuation. */
  pauseMs: number;
}

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
const MS_PER_SYLLABLE = 175;
const MIN_WORD_MS = 120;

export function splitWords(text: string): WordSpan[] {
  const words: WordSpan[] = [];
  for (const m of text.matchAll(WORD_RE)) {
    words.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }
  return words;
}

export function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return /\d/.test(word) ? Math.max(1, word.replace(/\D/g, '').length) : 1;
  const groups = w.replace(/e$/, '').match(/[aeiouy]+/g);
  return Math.max(1, groups?.length ?? 1);
}

function pauseAfter(text: string, end: number): number {
  const next = text.slice(end, end + 3);
  if (/^[.!?]/.test(next)) return 380;
  if (/^[,;:]/.test(next) || /^\s*[-–—]/.test(next)) return 180;
  return 0;
}

/** `rate` is the SpeechSynthesis rate, 1 is normal. */
export function estimateWords(text: string, rate = 1): TimedWord[] {
  const r = Math.max(0.3, rate);
  let t = 0;
  return splitWords(text).map((w) => {
    const dur = Math.max(MIN_WORD_MS, (countSyllables(w.text) * MS_PER_SYLLABLE) / r);
    const pauseMs = pauseAfter(text, w.end) / r;
    const timed: TimedWord = { ...w, startMs: t, endMs: t + dur, pauseMs };
    t += dur + pauseMs + 20 / r;
    return timed;
  });
}

export function estimateTotalMs(words: readonly TimedWord[]): number {
  const last = words[words.length - 1];
  return last ? last.endMs + last.pauseMs : 0;
}

/** Index of the word containing `charIndex`, or the next one when it points at whitespace. -1 past the end. */
export function wordIndexAt(words: readonly WordSpan[], charIndex: number): number {
  let lo = 0;
  let hi = words.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid]!.end > charIndex) {
      found = mid;
      hi = mid - 1;
    } else lo = mid + 1;
  }
  return found;
}
