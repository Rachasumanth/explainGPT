export interface Sentence {
  text: string;
  /** Index of the first character of the sentence in the full text. */
  start: number;
}

// Splits after . ! ? (and closing quotes or brackets) that are followed by whitespace. Scans once, no regex backtracking.
export function splitSentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  let start = 0;
  const flush = (end: number) => {
    const raw = text.slice(start, end);
    const lead = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (trimmed) out.push({ text: trimmed, start: start + lead });
    start = end;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c !== '.' && c !== '!' && c !== '?') continue;
    let end = i + 1;
    while (end < text.length && '"\')]'.includes(text[end]!)) end++;
    // A full stop inside "3.5" or "e.g." is not followed by whitespace, so it stays in the sentence.
    if (end >= text.length || /\s/.test(text[end]!)) {
      flush(end);
      i = end - 1;
    }
  }
  flush(text.length);
  return out;
}

/** The sentence a spoken character index falls in. The last sentence wins past the end. */
export function sentenceAt(sentences: readonly Sentence[], charIndex: number): Sentence | undefined {
  let hit: Sentence | undefined;
  for (const s of sentences) {
    if (s.start <= charIndex) hit = s;
    else break;
  }
  return hit ?? sentences[0];
}
