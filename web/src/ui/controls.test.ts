import { describe, expect, it } from 'vitest';
import { LessonSchema } from '../lib/schema';
import { initialState, reduce, type LessonState } from '../lesson/machine';
import { templateById } from '../lesson/templates';
import { controlsFor } from './controls';

const lesson = LessonSchema.parse(templateById('gravity'));

describe('controlsFor', () => {
  const planning = reduce(initialState, { type: 'start', topic: 'x' });
  const playing = reduce(planning, { type: 'planReady', seq: planning.seq, lesson, source: 'ai' });
  const paused = reduce(playing, { type: 'pause', spokenChars: 4 });
  const answering = reduce(paused, { type: 'ask', question: 'q' });
  const answered = reduce(answering, { type: 'answerReady', seq: answering.seq, answer: { answer: 'a', emotion: 'neutral', gesture: 'explain' } });

  const flags = (s: LessonState) => {
    const c = controlsFor(s);
    return [c.canPause, c.canContinue, c.canAsk];
  };

  it('allows pause only while playing', () => {
    expect(flags(playing)).toEqual([true, false, true]);
  });

  it('allows continue and questions while paused or answered', () => {
    expect(flags(paused)).toEqual([false, true, true]);
    expect(flags(answered)).toEqual([false, true, true]);
  });

  it('blocks a second question while one is in flight', () => {
    expect(flags(answering)).toEqual([false, false, false]);
  });

  it('keeps Start available everywhere so a new topic can interrupt', () => {
    for (const s of [initialState, planning, playing, paused, answering, answered]) expect(controlsFor(s).canStart).toBe(true);
  });

  it('turns everything but start and stop off when idle', () => {
    expect(flags(initialState)).toEqual([false, false, false]);
    expect(controlsFor(initialState).canStop).toBe(false);
  });
});
