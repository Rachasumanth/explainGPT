import { describe, expect, it } from 'vitest';
import { LessonSchema } from '../lib/schema';
import { templateById } from '../lesson/templates';
import { WATER_BEATS, WATER_OUTLINE } from './fixtures';
import { beatFromDirection, directionFromOutline, objectIdOf, openerPlan, placeholderBeat, planFromAnswer, planFromBeat } from './plan';
import { openerBeat } from '../lesson/templates';
import { BeatDirectionSchema } from '../lib/direction';

describe('plan adapters', () => {
  it('turns a direction into the beat record the chat and the state machine use', () => {
    const beat = beatFromDirection(WATER_BEATS[1]!, 'b2');
    expect(beat.id).toBe('b2');
    expect(beat.narration).toBe(WATER_BEATS[1]!.lines.map((l) => l.text).join(' '));
    expect(beat.teacher).toMatchObject({ emotion: 'focused', gesture: 'point_equipment', zone: 'table_center', facing: 'equipment' });
    expect(beat.slide).toBe(WATER_BEATS[1]!.slide);
  });

  it('keeps the narration under the schema limit', () => {
    const long = { ...WATER_BEATS[0]!, lines: Array.from({ length: 8 }, () => ({ ...WATER_BEATS[0]!.lines[0]!, text: 'word '.repeat(60).trim() })) };
    expect(beatFromDirection(long, 'b1').narration.length).toBeLessThanOrEqual(1200);
  });

  it('makes a placeholder that satisfies the lesson schema', () => {
    const beats = WATER_OUTLINE.beats.map((b, i) => placeholderBeat(b, `b${i + 1}`));
    expect(() => LessonSchema.parse({ title: 'x', summary: '', beats: [...beats, beats[0]] })).not.toThrow();
    expect(beats[0]!.narration.length).toBeGreaterThanOrEqual(20);
    expect(beats[0]!.slide.bullets).toEqual(WATER_OUTLINE.beats[0]!.keyPoints);
  });

  it('plays a built-in beat as one line', () => {
    const beat = templateById('gravity')!.beats[0]!;
    const plan = planFromBeat(beat);
    expect(plan.direction.lines).toHaveLength(1);
    expect(plan.direction.lines[0]!.text).toBe(beat.narration);
    expect(BeatDirectionSchema.safeParse(plan.direction).success).toBe(true);
  });

  it('shows the catalog object a built-in beat names, by id, with its action and the part she points at', () => {
    const beat = templateById('water-cycle')!.beats[1]!;
    const plan = planFromBeat(beat);
    expect(plan.direction.objectId).toBe('water_cycle');
    expect(plan.direction.lines[0]!.equipment).toEqual([{ action: 'evaporate' }, { action: 'highlight', part: 'part_evaporation' }]);
    expect(BeatDirectionSchema.safeParse(plan.direction).success).toBe(true);
  });

  it('shows the board only for a built-in beat without an object', () => {
    const beat = templateById('gravity')!.beats[1]!;
    expect(beat.equipment).toBeUndefined();
    const plan = planFromBeat(beat);
    expect(plan.direction.objectId).toBeUndefined();
    expect(plan.direction.lines[0]!.equipment).toEqual([]);
  });

  it('reads the id of a lesson saved with a name from before catalog v2, and never searches', () => {
    const beat = { ...templateById('water-cycle')!.beats[0]!, equipment: { query: 'Water cycle', actions: [] } };
    expect(objectIdOf(beat)).toBe('water_cycle');
    expect(objectIdOf({ ...beat, equipment: { query: '  ', actions: [] } })).toBeUndefined();
    expect(objectIdOf({ ...beat, equipment: undefined })).toBeUndefined();
  });

  it('directs an outline beat by rules into a valid direction with at most four lines', () => {
    for (let i = 0; i < WATER_OUTLINE.beats.length; i++) {
      const d = directionFromOutline(WATER_OUTLINE.beats[i]!, i, WATER_OUTLINE.beats.length);
      expect(BeatDirectionSchema.safeParse(d).success).toBe(true);
      expect(d.lines.length).toBeGreaterThanOrEqual(1);
      expect(d.lines.length).toBeLessThanOrEqual(4);
      expect(d.objectId).toBeUndefined();
      for (const l of d.lines) expect(l.text).toMatch(/[.!?]$/);
    }
  });

  it('opens with a warm welcome at the home spot, facing the student', () => {
    const plan = openerPlan(openerBeat('gravity'));
    expect(plan.direction.lighting).toBe('warm_welcome');
    expect(plan.direction.lines[0]).toMatchObject({ zone: 'home', look: 'student', emotion: 'warm_welcome' });
  });

  it('keeps the board for an answer without a slide, and shows the slide of one with it', () => {
    const plain = planFromAnswer({ answer: 'Because.', emotion: 'happy', gesture: 'explain' });
    expect(plain.answer).toEqual({ keepSlide: true });
    const slide = WATER_BEATS[0]!.slide;
    expect(planFromAnswer({ answer: 'x', emotion: 'happy', gesture: 'explain', followUpSlide: slide }).answer).toEqual({ keepSlide: false });
    const directed = planFromAnswer({ answer: 'x', emotion: 'happy', gesture: 'explain' }, { lines: WATER_BEATS[0]!.lines.slice(0, 2) });
    expect(directed.answer).toEqual({ keepSlide: true });
    expect(directed.direction.lines).toHaveLength(2);
  });
});
