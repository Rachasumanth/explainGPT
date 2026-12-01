import { describe, expect, it } from 'vitest';
import { parseDotenv } from './dotenv';

describe('parseDotenv', () => {
  it('parses plain, quoted, exported and commented lines', () => {
    const out = parseDotenv(['# comment', 'A=1', 'B="two words"', "C='x,y'", 'export D=4 # trailing', 'E=', '', 'bad line'].join('\n'));
    expect(out).toEqual({ A: '1', B: 'two words', C: 'x,y', D: '4', E: '' });
  });

  it('keeps = signs inside values', () => {
    expect(parseDotenv('K=a=b==')).toEqual({ K: 'a=b==' });
  });
});
