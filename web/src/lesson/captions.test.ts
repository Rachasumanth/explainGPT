import { describe, expect, it } from 'vitest';
import { sentenceAt, splitSentences } from './captions';

describe('captions', () => {
  const text = 'The Sun warms the ocean. Water rises as vapor! Does it come back? Yes, as rain.';

  it('splits on sentence ends and records where each starts', () => {
    const s = splitSentences(text);
    expect(s.map((x) => x.text)).toEqual(['The Sun warms the ocean.', 'Water rises as vapor!', 'Does it come back?', 'Yes, as rain.']);
    for (const x of s) expect(text.slice(x.start, x.start + x.text.length)).toBe(x.text);
  });

  it('keeps decimals and abbreviations without a following space inside one sentence', () => {
    expect(splitSentences('It is 3.5 metres long. Really.').map((x) => x.text)).toEqual(['It is 3.5 metres long.', 'Really.']);
    expect(splitSentences('Say "hi." Then wave.').map((x) => x.text)).toEqual(['Say "hi."', 'Then wave.']);
  });

  it('handles text with no end mark, blanks and empty input', () => {
    expect(splitSentences('no stop here').map((x) => x.text)).toEqual(['no stop here']);
    expect(splitSentences('   ')).toEqual([]);
    expect(splitSentences('')).toEqual([]);
  });

  it('finds the sentence for a spoken character', () => {
    const s = splitSentences(text);
    expect(sentenceAt(s, 0)?.text).toBe('The Sun warms the ocean.');
    expect(sentenceAt(s, text.indexOf('Water'))?.text).toBe('Water rises as vapor!');
    expect(sentenceAt(s, text.indexOf('vapor'))?.text).toBe('Water rises as vapor!');
    expect(sentenceAt(s, 9999)?.text).toBe('Yes, as rain.');
    expect(sentenceAt([], 3)).toBeUndefined();
  });
});
