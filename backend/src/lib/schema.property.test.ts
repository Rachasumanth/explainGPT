import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { LineSchema, OutlineBeatSchema } from './direction';
import {
  CAMERA_SHOTS, CHAT_MAX_WORDS, CHAT_QUERY_MAX, ChatReplySchema, ChatRequestSchema, EMOTIONS, LIGHTING_MOODS,
  DOUBT_MAX_WORDS, DoubtAnswerSchema, DoubtRequestSchema, LESSON_MAX_BEATS, LESSON_MIN_BEATS, LessonRequestSchema,
  LessonSchema, PROMPT_MAX_CHARS, SlideSchema, safeSlice, stripHtml,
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

describe('stripHtml against the regex it replaced', () => {
  // The first implementation. It was quadratic on "<a<a<a" (SEC-102) but it is the reference for what counts as a tag.
  function regexStrip(input: string): string {
    let prev: string;
    let out = input;
    do {
      prev = out;
      out = out.replace(/<\/?[a-zA-Z!][^>]*>/g, ' ');
    } while (out !== prev);
    return out.replace(/\s+/g, ' ').trim();
  }

  it('gives the same text on tag-like input', () => {
    fc.assert(fc.property(fc.string({ unit: fc.constantFrom('<', '>', '/', 'a', 'B', '!', ' ', '"', '=', 'x'), maxLength: 80 }), (s) => {
      expect(stripHtml(s)).toBe(regexStrip(s));
    }), { numRuns: 500 });
  });

  it('runs in linear time on unclosed tags (SEC-102)', () => {
    for (const unit of ['<a', '<a ', '</a', '<!', '<<a']) {
      const started = Date.now();
      stripHtml(unit.repeat(150_000 / unit.length));
      stripHtml(`<b>x</b>${unit.repeat(150_000 / unit.length)}`);
      // 100 000 repetitions took 17 s with the regex.
      expect(Date.now() - started).toBeLessThan(1500);
    }
  });
});

describe('text limits never split a character', () => {
  const emoji = fc.constantFrom('\u{1F600}', '\u{1F44D}', 'a', 'é', ' ');
  const wellFormed = (s: string) => !/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(s);

  it('safeSlice keeps surrogate pairs whole and stays within the limit', () => {
    fc.assert(fc.property(fc.array(emoji, { maxLength: 40 }).map((a) => a.join('')), fc.integer({ min: 0, max: 60 }), (s, max) => {
      const out = safeSlice(s, max);
      expect(out.length).toBeLessThanOrEqual(max);
      expect(s.startsWith(out)).toBe(true);
      expect(wellFormed(out)).toBe(true);
    }));
  });

  it('stripHtml drops lone surrogates', () => {
    expect(stripHtml('a\ud83d b')).toBe('a b');
    expect(stripHtml('a\ude00')).toBe('a');
    expect(stripHtml('ok \u{1F600}')).toBe('ok \u{1F600}');
  });

  it('title and bullet limits on emoji text leave well formed strings', () => {
    fc.assert(fc.property(fc.array(emoji, { minLength: 30, maxLength: 200 }).map((a) => a.join('')), (s) => {
      const slide = SlideSchema.parse({ title: s, bullets: [s], subtitle: s });
      for (const t of [slide.title, slide.subtitle ?? '', ...slide.bullets]) expect(wellFormed(t)).toBe(true);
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

describe('chat schema', () => {
  it('accepts a message if and only if it is 1 to 4000 characters after trimming', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: PROMPT_MAX_CHARS + 200 }), fc.integer({ min: 0, max: 5 }), (len, pad) => {
      const message = `${' '.repeat(pad)}${'m'.repeat(len)}${' '.repeat(pad)}`;
      expect(ChatRequestSchema.safeParse({ message }).success).toBe(len >= 1 && len <= PROMPT_MAX_CHARS);
    }));
  });

  it('never lets an action field outside the allowed lists or caps through', () => {
    const anything = fc.oneof(fc.string({ maxLength: 200 }), fc.constantFrom(...EMOTIONS, ...CAMERA_SHOTS, ...LIGHTING_MOODS), fc.integer(), fc.constant(null));
    fc.assert(fc.property(anything, anything, anything, anything, anything, (body, face, emotion, camera, lighting) => {
      const out = ChatReplySchema.parse({ text: 'hello there', action: { bodyQuery: body, faceQuery: face, emotion, camera, lighting } });
      const a = out.action!;
      expect(a.bodyQuery === undefined || a.bodyQuery.length <= CHAT_QUERY_MAX).toBe(true);
      expect(a.faceQuery === undefined || a.faceQuery.length <= CHAT_QUERY_MAX).toBe(true);
      expect(a.emotion === undefined || (EMOTIONS as readonly string[]).includes(a.emotion)).toBe(true);
      expect(a.camera === undefined || (CAMERA_SHOTS as readonly string[]).includes(a.camera)).toBe(true);
      expect(a.lighting === undefined || (LIGHTING_MOODS as readonly string[]).includes(a.lighting)).toBe(true);
    }));
  });

  it('keeps reply text to the word limit with no tag and no markdown marker', () => {
    fc.assert(fc.property(fc.array(fc.constantFrom('hello', '<b>', '</b>', '**x**', '`y`', '# z', 'a<script>', 'plain.'), { minLength: 1, maxLength: 400 }), (parts) => {
      const parsed = ChatReplySchema.safeParse({ text: parts.join(' ') });
      if (!parsed.success) return;
      const { text } = parsed.data;
      expect(text.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(CHAT_MAX_WORDS);
      expect(text).not.toMatch(/<\/?[a-zA-Z!][^>]*>/);
      expect(text).not.toMatch(/[*_`#>~]/);
    }));
  });

  it('allows at most three suggestions of 80 characters', () => {
    fc.assert(fc.property(fc.array(fc.string({ minLength: 1, maxLength: 200 }), { maxLength: 10 }), (suggestions) => {
      const out = ChatReplySchema.parse({ text: 'hello there', suggestions });
      expect(out.suggestions.length).toBeLessThanOrEqual(3);
      for (const s of out.suggestions) expect(s.length).toBeLessThanOrEqual(80);
    }));
  });

  it('ignores prototype keys inside the action', () => {
    const out = ChatReplySchema.parse(JSON.parse('{"text":"hi there","action":{"__proto__":{"polluted":true},"constructor":{"x":1},"bodyQuery":"wave"}}'));
    expect(out.action).toEqual({ bodyQuery: 'wave' });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('values that are missing stay missing', () => {
  const junk = fc.oneof(fc.constant(''), fc.constant(' '), fc.constant(null), fc.constant(false), fc.constant(true), fc.constant([]), fc.constant({}), fc.constant('abc'));

  it('chart values that are not numbers drop the point instead of becoming 0', () => {
    fc.assert(fc.property(junk, (value) => {
      expect(SlideSchema.parse({ title: 't', chartData: [{ label: 'a', value }] }).chartData).toEqual([]);
    }));
  });

  it('chart values given as numbers or numeric strings are kept', () => {
    fc.assert(fc.property(fc.double({ noNaN: true, noDefaultInfinity: true }).map((x) => (x === 0 ? 0 : x)), (n) => {
      expect(SlideSchema.parse({ title: 't', chartData: [{ label: 'a', value: n }, { label: 'b', value: ` ${n} ` }] }).chartData.map((p) => p.value)).toEqual([n, n]);
    }));
  });

  it('an empty level is the same as no level', () => {
    expect(LessonRequestSchema.parse({ topic: 'x', level: '  ' }).level).toBeUndefined();
    expect(LessonRequestSchema.parse({ topic: 'x', level: 'grade 4' }).level).toBe('grade 4');
  });
});

describe('lists over their limit keep their first items', () => {
  it('an outline beat with any number of key points keeps the first five usable ones', () => {
    fc.assert(fc.property(fc.array(fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim() !== '' && !/[<>]/.test(s)), { maxLength: 12 }), (points) => {
      const beat = OutlineBeatSchema.parse({ title: 't', keyPoints: points });
      expect(beat.keyPoints).toEqual(points.slice(0, 5).map((p) => p.replace(/\s+/g, ' ').trim()));
    }));
  });

  it('one bad key point does not remove the others', () => {
    expect(OutlineBeatSchema.parse({ title: 't', keyPoints: ['a', 7, null, 'b', '   '] }).keyPoints).toEqual(['a', 'b']);
  });

  it('a line with four equipment cues keeps the first three', () => {
    const cues = ['a', 'b', 'c', 'd'].map((action) => ({ action }));
    expect(LineSchema.parse({ text: 'hello there', equipment: cues }).equipment.map((c) => c.action)).toEqual(['a', 'b', 'c']);
  });
});
