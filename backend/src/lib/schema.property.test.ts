import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  DOUBT_MAX_WORDS, DoubtAnswerSchema, DoubtRequestSchema, LESSON_MAX_BEATS, LESSON_MIN_BEATS, LessonRequestSchema,
  LessonSchema, PROMPT_MAX_CHARS, stripHtml,
} from './schema';

const beat = (narration: string) => ({
  title: 't',
  narration,
  slide: { layout: 'bullets', title: 's', bullets: ['a'] },
  teacher: { emotion: 'happy', gesture: 'explain', zone: 'home', facing: 'board', intensity: 0.5 },
});
const goodNarration = 'Water evaporates from the ocean and rises.';
const lessonWith = (n: number) => ({ title: 'x', beats: Array.from({ length: n }, () => beat(goodNarration)) });

// A lone "<y and y<z" with no closing > is kept on purpose so maths in narration survives.
const COMPLETE_TAG = /<\/?[a-zA-Z!][^>]*>/;

describe('stripHtml invariants', () => {
  it('never leaves a complete tag behind', () => {
    fc.assert(fc.property(fc.string({ unit: fc.constantFrom('<', '>', '/', 'a', 'b', 'i', 's', '!', ' ', '"', '=') , maxLength: 60 }), (s) => {
      expect(stripHtml(s)).not.toMatch(COMPLETE_TAG);
    }));
  });

  it('is idempotent and never grows the text', () => {
    fc.assert(fc.property(fc.string({ maxLength: 120 }), (s) => {
      const once = stripHtml(s);
      expect(stripHtml(once)).toBe(once);
      expect(once.length).toBeLessThanOrEqual(s.length);
    }));
  });
});

describe('request schema boundaries', () => {
  it('accepts a question up to the prompt cap and rejects anything longer', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: PROMPT_MAX_CHARS + 200 }), (len) => {
      const body = { question: 'q'.repeat(len), topic: 'water', beat: { index: 0, title: 't', narration: 'n' } };
      expect(DoubtRequestSchema.safeParse(body).success).toBe(len <= PROMPT_MAX_CHARS);
    }));
  });

  it('rejects blank or whitespace-only topics and caps topics at 500 characters', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 20 }), (n) => {
      expect(LessonRequestSchema.safeParse({ topic: ' '.repeat(n) }).success).toBe(false);
    }));
    fc.assert(fc.property(fc.integer({ min: 1, max: 700 }), (len) => {
      expect(LessonRequestSchema.safeParse({ topic: 't'.repeat(len) }).success).toBe(len <= 500);
    }));
  });

  it('rejects out-of-range beat indexes', () => {
    fc.assert(fc.property(fc.integer({ min: -20, max: 40 }), (index) => {
      const body = { question: 'q', topic: 't', beat: { index, title: 't', narration: 'n' } };
      expect(DoubtRequestSchema.safeParse(body).success).toBe(index >= 0 && index <= LESSON_MAX_BEATS);
    }));
  });
});

describe('model output boundaries', () => {
  it('needs at least the minimum beats and keeps at most the maximum', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 14 }), (n) => {
      const res = LessonSchema.safeParse(lessonWith(n));
      expect(res.success).toBe(n >= LESSON_MIN_BEATS);
      if (res.success) {
        expect(res.data.beats.length).toBe(Math.min(n, LESSON_MAX_BEATS));
        expect(res.data.beats.map((b) => b.id)).toEqual(res.data.beats.map((_, i) => `b${i + 1}`));
      }
    }));
  });

  it('never lets markup through into spoken narration or titles', () => {
    fc.assert(fc.property(fc.string({ unit: fc.constantFrom('<', '>', 'b', 'i', 'a', '/', ' ', 'x', '.', '*', '_'), minLength: 30, maxLength: 120 }), (raw) => {
      const res = LessonSchema.safeParse({ ...lessonWith(4), beats: Array.from({ length: 4 }, () => beat(raw + ' water water water')) });
      if (res.success) for (const b of res.data.beats) {
        expect(b.narration).not.toMatch(COMPLETE_TAG);
        expect(b.narration).not.toMatch(/[*_`#>~]/);
        expect(b.narration.length).toBeLessThanOrEqual(1200);
      }
    }));
  });

  it('caps doubt answers at the word limit', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 300 }), (words) => {
      const answer = Array.from({ length: words }, (_, i) => `w${i}`).join(' ');
      const res = DoubtAnswerSchema.safeParse({ answer });
      if (res.success) expect(res.data.answer.split(/\s+/).length).toBeLessThanOrEqual(DOUBT_MAX_WORDS + 1);
    }));
  });
});
