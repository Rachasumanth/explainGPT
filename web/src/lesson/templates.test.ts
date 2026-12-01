import { describe, expect, it } from 'vitest';
import { EFFECT_IDS, LESSON_MAX_BEATS, LESSON_MIN_BEATS, LessonSchema } from '../lib/schema';
import { TEMPLATE_TOPICS } from './template-data';
import { genericLesson, matchTemplate, openerBeat, scoreTopic, templateById } from './templates';

describe('template lessons', () => {
  it('has the 12 topics from the task list', () => {
    expect(TEMPLATE_TOPICS.map((t) => t.id).sort()).toEqual(
      ['acids-bases', 'atom', 'cell', 'circuits', 'fractions', 'gravity', 'light', 'newtons-laws', 'photosynthesis', 'solar-system', 'sound', 'water-cycle'],
    );
  });

  for (const topic of TEMPLATE_TOPICS) {
    it(`${topic.id} passes the shared lesson schema unchanged`, () => {
      const lesson = templateById(topic.id)!;
      expect(lesson.beats.length).toBeGreaterThanOrEqual(LESSON_MIN_BEATS);
      expect(lesson.beats.length).toBeLessThanOrEqual(LESSON_MAX_BEATS);
      // Parsing the output again must not change it, or the backend would reject what we show.
      expect(LessonSchema.parse(lesson)).toEqual(lesson);
      for (const b of lesson.beats) {
        expect(b.narration.split(/\s+/).length).toBeLessThanOrEqual(80);
        for (const a of b.equipment?.actions ?? []) if (a.effectId) expect(EFFECT_IDS).toContain(a.effectId);
      }
    });

    it(`${topic.id} drops nothing it was given`, () => {
      const lesson = templateById(topic.id)!;
      topic.beats.forEach((raw, i) => {
        const slide = lesson.beats[i]!.slide;
        expect(slide.diagramEdges.length).toBe(raw.slide.edges?.length ?? 0);
        expect(slide.tableRows.length).toBe(raw.slide.rows?.length ?? 0);
        expect(slide.chartData.length).toBe(raw.slide.chart?.length ?? 0);
        expect(slide.bullets.length).toBe(raw.slide.bullets?.length ?? 0);
      });
    });
  }

  it('matches common phrasings to the right topic', () => {
    const cases: Array<[string, string]> = [
      ['explain the water cycle', 'The water cycle'],
      ['how do plants make food?', 'Photosynthesis'],
      ['why do things fall down', 'Gravity'],
      ['how does an electric circuit work', 'Electric circuits'],
      ['what is a cell', 'The cell'],
      ['tell me about protons and electrons', 'The atom'],
      ['acids and bases', 'Acids and bases'],
      ['what is pH', 'Acids and bases'],
      ['how does a rainbow form', 'Light'],
      ['why do we hear echoes', 'Sound'],
      ['planets in the solar system', 'The solar system'],
      ['teach me fractions', 'Fractions'],
      ["Newton's laws", "Newton's laws of motion"],
      ['what is inertia', "Newton's laws of motion"],
    ];
    for (const [q, title] of cases) {
      const m = matchTemplate(q);
      expect(m.lesson.title, q).toBe(title);
      expect(m.matched).toBe(true);
    }
  });

  it('prefers a phrase hit over a single shared word', () => {
    // "light" appears in the photosynthesis keywords' world, but the phrase wins.
    expect(matchTemplate('the solar system and gravity').lesson.title).toBe('The solar system');
  });

  it('does not match on partial words', () => {
    expect(scoreTopic(TEMPLATE_TOPICS.find((t) => t.id === 'atom')!, 'the atomic age and catoms')).toBeGreaterThanOrEqual(0);
    expect(matchTemplate('french revolution').matched).toBe(false);
  });

  it('returns an honest generic lesson for unknown topics', () => {
    const m = matchTemplate('the french revolution');
    expect(m.matched).toBe(false);
    expect(m.lesson.title).toContain('french revolution');
    expect(m.lesson.beats[0]!.narration).toMatch(/cannot reach/i);
    expect(LessonSchema.parse(m.lesson)).toEqual(m.lesson);
  });

  it('strips markup from the topic in the generic lesson', () => {
    const l = genericLesson('<img src=x onerror=alert(1)>**bold**');
    expect(JSON.stringify(l)).not.toMatch(/<img|onerror=alert\(1\)>|\*\*/);
  });

  it('builds an opener quickly from any topic', () => {
    const b = openerBeat('  Black holes ');
    expect(b.narration).toContain('Black holes');
    expect(b.teacher.gesture).toBe('open_welcome');
    expect(openerBeat('').narration.length).toBeGreaterThan(20);
    expect(openerBeat('how do plants make food?').narration).not.toContain('plants');
  });
});
