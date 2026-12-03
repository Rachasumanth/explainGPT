import { describe, expect, it } from 'vitest';
import { correctTopic } from './topic-spell';

describe('correctTopic', () => {
  it('fixes a word with one obvious candidate', () => {
    expect(correctTopic('roket', () => ['Rocket'])).toMatchObject({ topic: 'rocket', changed: true });
    expect(correctTopic('photosynthsis').topic).toBe('photosynthesis');
    expect(correctTopic('Photosynthsis in leaves').topic).toBe('Photosynthesis in leaves');
  });

  it('reports a word with two equally close candidates and leaves it', () => {
    const fix = correctTopic('rucket', () => ['rocket', 'racket']);
    expect(fix.topic).toBe('rucket');
    expect(fix.ambiguous).toEqual({ word: 'rucket', options: ['racket', 'rocket'] });
  });

  it('leaves spelled words, short words and unrelated words alone', () => {
    for (const t of ['rocket', 'the water cycle', 'French Revolution', 'cat', 'trench']) {
      expect(correctTopic(t, () => ['rocket'])).toEqual({ topic: t, changed: false });
    }
  });
});
