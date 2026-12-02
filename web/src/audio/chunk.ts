// LV-9: a long line is synthesized sentence by sentence so the first sentence can start playing early.

export interface TextChunk {
  text: string;
  /** Index of the first character of `text` in the original line. */
  start: number;
}

export const SINGLE_REQUEST_MAX = 300;

// Sentence end punctuation, optional closing quotes or brackets, then whitespace or the end.
const SENTENCE_END = /[.!?…]+["'”’)\]]*(?=\s|$)/g;

function splitLong(text: string, start: number, max: number): TextChunk[] {
  const out: TextChunk[] = [];
  let from = 0;
  while (text.length - from > max) {
    // Break at the last comma or space inside the limit, else cut hard.
    const window = text.slice(from, from + max);
    let cut = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; '), window.lastIndexOf(': ')) + 1;
    if (cut <= 0) cut = window.lastIndexOf(' ');
    if (cut <= 0) cut = max;
    out.push({ text: text.slice(from, from + cut), start: start + from });
    from += cut;
  }
  out.push({ text: text.slice(from), start: start + from });
  return out;
}

/** One chunk for short text, else one per sentence. No chunk is longer than `max` characters. */
export function splitForSynthesis(text: string, max = SINGLE_REQUEST_MAX): TextChunk[] {
  if (text.length <= max) return text.trim() ? [{ text, start: 0 }] : [];
  const pieces: TextChunk[] = [];
  let from = 0;
  for (const m of text.matchAll(SENTENCE_END)) {
    const end = m.index + m[0].length;
    pieces.push({ text: text.slice(from, end), start: from });
    from = end;
  }
  if (from < text.length) pieces.push({ text: text.slice(from), start: from });
  const out: TextChunk[] = [];
  for (const p of pieces) {
    if (!p.text.trim()) continue;
    // Trimmed so character offsets from the service line up with the text we sent.
    const lead = p.text.length - p.text.trimStart().length;
    const t = { text: p.text.trim(), start: p.start + lead };
    if (t.text.length > max) out.push(...splitLong(t.text, t.start, max));
    else out.push(t);
  }
  return out;
}
