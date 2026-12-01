import { describe, expect, it } from 'vitest';
import { DoubtAnswerSchema, DoubtRequestSchema, LessonSchema, SessionBodySchema, stripHtml } from './schema';

const narration = 'Water evaporates from the ocean. It rises and cools. Then it forms clouds.';

function beat(over: Record<string, unknown> = {}) {
  return {
    id: 'x',
    title: 'Evaporation',
    narration,
    slide: { layout: 'bullets', title: 'Evaporation', bullets: ['Sun heats water', 'Vapor rises'] },
    teacher: { emotion: 'happy', gesture: 'explain', zone: 'board_left', facing: 'board', intensity: 0.6 },
    ...over,
  };
}

function lesson(n = 4, over: Record<string, unknown> = {}) {
  return { title: 'Water cycle', summary: 'How water moves.', beats: Array.from({ length: n }, () => beat()), ...over };
}

describe('LessonSchema', () => {
  it('accepts a minimal valid lesson and fills defaults', () => {
    const out = LessonSchema.parse(lesson());
    expect(out.beats).toHaveLength(4);
    const slide = out.beats[0]!.slide;
    expect(slide.diagramNodes).toEqual([]);
    expect(slide.tableRows).toEqual([]);
    expect(slide.chartData).toEqual([]);
  });

  it('rewrites beat ids so they are unique and ordered', () => {
    const out = LessonSchema.parse(lesson(5));
    expect(out.beats.map((b) => b.id)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5']);
  });

  it('rejects fewer than 4 beats', () => {
    expect(LessonSchema.safeParse(lesson(3)).success).toBe(false);
  });

  it('truncates more than 8 beats instead of failing', () => {
    expect(LessonSchema.parse(lesson(11)).beats).toHaveLength(8);
  });

  it('rejects a beat with missing narration', () => {
    const bad = lesson(4, { beats: [beat({ narration: '' }), beat(), beat(), beat()] });
    expect(LessonSchema.safeParse(bad).success).toBe(false);
  });

  it('falls back on unknown enum values and normalizes case', () => {
    const out = LessonSchema.parse(
      lesson(4, {
        beats: [
          beat({
            teacher: { emotion: 'Warm Welcome', gesture: 'moonwalk', zone: 'nowhere', facing: 'ceiling', intensity: 7 },
            slide: { layout: 'hologram', title: 't' },
          }),
          beat(), beat(), beat(),
        ],
      }),
    );
    const b = out.beats[0]!;
    expect(b.teacher.emotion).toBe('warm_welcome');
    expect(b.teacher.gesture).toBe('explain');
    expect(b.teacher.zone).toBe('home');
    expect(b.teacher.facing).toBe('student');
    expect(b.teacher.intensity).toBe(0.5);
    expect(b.slide.layout).toBe('bullets');
  });

  it('strips html from text fields and markdown from narration', () => {
    const out = LessonSchema.parse(
      lesson(4, {
        beats: [
          beat({
            title: '<img src=x onerror=alert(1)>Hello',
            narration: '**Water** <script>alert(1)</script> evaporates `fast` from the ocean surface.',
          }),
          beat(), beat(), beat(),
        ],
      }),
    );
    const b = out.beats[0]!;
    expect(b.title).toBe('Hello');
    expect(b.narration).not.toMatch(/[<>*`]/);
    expect(b.narration).toContain('Water');
  });

  it('drops diagram edges that point at unknown nodes', () => {
    const out = LessonSchema.parse(
      lesson(4, {
        beats: [
          beat({
            slide: {
              layout: 'diagram',
              title: 'd',
              diagramNodes: ['A', { id: 'B', label: 'Bee' }],
              diagramEdges: [{ from: 'A', to: 'B' }, { from: 'A', to: 'Z' }],
            },
          }),
          beat(), beat(), beat(),
        ],
      }),
    );
    expect(out.beats[0]!.slide.diagramEdges).toEqual([{ from: 'A', to: 'B' }]);
  });

  it('keeps valid chart rows and coerces numeric strings', () => {
    const out = LessonSchema.parse(
      lesson(4, {
        beats: [
          beat({
            slide: {
              layout: 'chart', title: 'c', chartType: 'bar',
              chartData: [{ label: 'a', value: '3' }, { label: 'b' }, { label: 'c', value: 5 }],
            },
          }),
          beat(), beat(), beat(),
        ],
      }),
    );
    expect(out.beats[0]!.slide.chartData).toEqual([{ label: 'a', value: 3 }, { label: 'c', value: 5 }]);
  });

  it('accepts nulls for optional fields', () => {
    const out = LessonSchema.parse(
      lesson(4, {
        beats: [beat({ equipment: null, audio: null, slide: { layout: 'bullets', title: 't', formula: null, chartType: null } }), beat(), beat(), beat()],
      }),
    );
    expect(out.beats[0]!.equipment).toBeUndefined();
    expect(out.beats[0]!.slide.formula).toBeUndefined();
  });

  it('keeps known equipment effects and drops invalid actions', () => {
    const out = LessonSchema.parse(
      lesson(4, {
        beats: [
          beat({
            equipment: {
              query: 'beaker',
              actions: [{ action: 'effect', effectId: 'bubble_rise' }, { action: 'teleport' }, { action: 'effect', effectId: 'made_up' }],
            },
          }),
          beat(), beat(), beat(),
        ],
      }),
    );
    expect(out.beats[0]!.equipment!.actions).toEqual([
      { action: 'effect', effectId: 'bubble_rise' },
      { action: 'effect', effectId: undefined },
    ]);
  });
});

describe('DoubtAnswerSchema', () => {
  it('caps the answer at 120 words', () => {
    const long = Array.from({ length: 300 }, (_, i) => `word${i}`).join(' ');
    const out = DoubtAnswerSchema.parse({ answer: long, emotion: 'curious', gesture: 'explain' });
    expect(out.answer.split(' ').length).toBeLessThanOrEqual(121);
  });

  it('prefers ending on a sentence boundary when truncating', () => {
    const sentence = Array.from({ length: 19 }, () => 'word').join(' ') + '.';
    const out = DoubtAnswerSchema.parse({ answer: Array(10).fill(sentence).join(' ') });
    expect(out.answer.endsWith('.')).toBe(true);
    expect(out.answer.split(/\s+/).length).toBeLessThanOrEqual(120);
  });

  it('defaults emotion and gesture', () => {
    const out = DoubtAnswerSchema.parse({ answer: 'Because of gravity.' });
    expect(out.emotion).toBe('neutral');
    expect(out.gesture).toBe('explain');
  });

  it('rejects an empty answer', () => {
    expect(DoubtAnswerSchema.safeParse({ answer: '<b></b>' }).success).toBe(false);
  });
});

describe('request schemas', () => {
  const beatCtx = { index: 1, title: 'T', narration };

  it('rejects questions over 4000 chars', () => {
    const base = { topic: 'gravity', beat: beatCtx };
    expect(DoubtRequestSchema.safeParse({ ...base, question: 'a'.repeat(4000) }).success).toBe(true);
    expect(DoubtRequestSchema.safeParse({ ...base, question: 'a'.repeat(4001) }).success).toBe(false);
  });

  it('rejects empty questions', () => {
    expect(DoubtRequestSchema.safeParse({ topic: 'x', question: '   ', beat: beatCtx }).success).toBe(false);
  });

  it('validates session bodies', () => {
    expect(SessionBodySchema.safeParse({ topic: 'x', turns: [{ role: 'student', text: 'hi', at: 1 }] }).success).toBe(true);
    expect(SessionBodySchema.safeParse({ topic: 'x', turns: [{ role: 'admin', text: 'hi', at: 1 }] }).success).toBe(false);
  });
});

describe('stripHtml', () => {
  it('does not let nested tags reassemble', () => {
    expect(stripHtml('<<b>script>alert(1)<</b>/script>')).not.toMatch(/<script/i);
  });
});
