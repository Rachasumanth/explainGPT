import { describe, expect, it } from 'vitest';
import { SINGLE_REQUEST_MAX, splitForSynthesis } from './chunk';

const sentence = (n: number) => `Sentence number ${n} says something about the water cycle and how it moves.`;

describe('splitForSynthesis', () => {
  it('keeps a short line in one request', () => {
    expect(splitForSynthesis('Hello there. How are you?')).toEqual([{ text: 'Hello there. How are you?', start: 0 }]);
  });

  it('returns nothing for blank text', () => {
    expect(splitForSynthesis('   ')).toEqual([]);
    expect(splitForSynthesis('')).toEqual([]);
  });

  it('keeps exactly 300 characters in one request and splits 301', () => {
    const base = 'a'.repeat(SINGLE_REQUEST_MAX - 1) + '.';
    expect(splitForSynthesis(base)).toHaveLength(1);
    expect(splitForSynthesis(`${base} B.`).length).toBeGreaterThan(1);
  });

  it('splits a long line sentence by sentence with offsets into the original', () => {
    const line = [1, 2, 3, 4, 5].map(sentence).join(' ');
    const chunks = splitForSynthesis(line);
    expect(chunks.map((c) => c.text)).toEqual([1, 2, 3, 4, 5].map(sentence));
    for (const c of chunks) expect(line.slice(c.start, c.start + c.text.length)).toBe(c.text);
  });

  it('breaks on question and exclamation marks and keeps closing quotes', () => {
    const line = `${'Why does water rise? '.repeat(14)}"It evaporates!" She said so. ${'More words here. '.repeat(6)}`;
    const chunks = splitForSynthesis(line);
    expect(chunks.some((c) => c.text.endsWith('"It evaporates!"'))).toBe(true);
    for (const c of chunks) expect(line.slice(c.start, c.start + c.text.length)).toBe(c.text);
  });

  it('cuts a sentence that is itself too long at a comma or space', () => {
    const long = `${'word, '.repeat(120)}end.`;
    const chunks = splitForSynthesis(long);
    expect(chunks.length).toBeGreaterThan(2);
    for (const c of chunks) {
      expect(c.text.length).toBeLessThanOrEqual(SINGLE_REQUEST_MAX);
      expect(long.slice(c.start, c.start + c.text.length)).toBe(c.text);
    }
  });

  it('cuts a run with no spaces at the limit', () => {
    const chunks = splitForSynthesis('x'.repeat(700));
    expect(chunks.map((c) => c.text.length)).toEqual([300, 300, 100]);
    expect(chunks.map((c) => c.start)).toEqual([0, 300, 600]);
  });

  it('loses no word of a long line', () => {
    const line = [1, 2, 3, 4, 5, 6].map(sentence).join('  ');
    const rejoined = splitForSynthesis(line).map((c) => c.text).join(' ');
    expect(rejoined.split(/\s+/)).toEqual(line.split(/\s+/));
  });
});
