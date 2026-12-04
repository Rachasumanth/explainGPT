import { describe, expect, it } from 'vitest';
import { LessonSchema, type DoubtAnswer, type Lesson } from '../lib/schema';
import { currentBeat, initialState, reduce, type LessonEvent, type LessonState } from './machine';

function makeLesson(n = 4): Lesson {
  const beats = Array.from({ length: n }, (_, i) => ({
    title: `Beat ${i + 1}`,
    narration: `This is the narration for beat number ${i + 1}, long enough to pass.`,
    slide: { layout: 'bullets', title: `Slide ${i + 1}`, bullets: ['a'] },
    teacher: { emotion: 'happy', gesture: 'explain', zone: 'home', facing: 'student' },
  }));
  return LessonSchema.parse({ title: 'Test lesson', summary: '', beats });
}

const answer: DoubtAnswer = { answer: 'Because.', emotion: 'neutral', gesture: 'explain' };

function run(events: LessonEvent[], from: LessonState = initialState): LessonState {
  return events.reduce(reduce, from);
}

function playing(beats = 4): LessonState {
  const planning = reduce(initialState, { type: 'start', topic: 'gravity' });
  return reduce(planning, { type: 'planReady', seq: planning.seq, lesson: makeLesson(beats), source: 'ai' });
}

describe('lesson machine', () => {
  it('goes idle -> planning -> playing beat 0', () => {
    const planning = reduce(initialState, { type: 'start', topic: '  gravity ' });
    expect(planning).toMatchObject({ phase: 'planning', topic: 'gravity' });
    const next = reduce(planning, { type: 'planReady', seq: planning.seq, lesson: makeLesson(), source: 'ai' });
    expect(next).toMatchObject({ phase: 'playing', beat: 0, source: 'ai' });
  });

  it('ignores an empty topic', () => {
    expect(reduce(initialState, { type: 'start', topic: '   ' })).toBe(initialState);
  });

  it('drops a plan that belongs to an older request', () => {
    const first = reduce(initialState, { type: 'start', topic: 'a' });
    const second = reduce(first, { type: 'start', topic: 'b' });
    const stale = reduce(second, { type: 'planReady', seq: first.seq, lesson: makeLesson(), source: 'ai' });
    expect(stale).toBe(second);
  });

  it('returns to idle with the message when planning fails', () => {
    const planning = reduce(initialState, { type: 'start', topic: 'a' });
    expect(reduce(planning, { type: 'planFailed', seq: planning.seq, message: 'nope' })).toMatchObject({ phase: 'idle', error: 'nope' });
  });

  it('advances on beatEnded and finishes after the last beat', () => {
    let s = playing(4);
    for (let i = 0; i < 3; i++) {
      if (s.phase !== 'playing') throw new Error('expected playing');
      s = reduce(s, { type: 'beatEnded', playKey: s.playKey });
      expect(s).toMatchObject({ phase: 'playing', beat: i + 1 });
    }
    if (s.phase !== 'playing') throw new Error('expected playing');
    s = reduce(s, { type: 'beatEnded', playKey: s.playKey });
    expect(s).toMatchObject({ phase: 'finished', topic: 'gravity' });
  });

  it('ignores beatEnded from a cancelled run', () => {
    const s = playing();
    if (s.phase !== 'playing') throw new Error('expected playing');
    expect(reduce(s, { type: 'beatEnded', playKey: s.playKey + 5 })).toBe(s);
  });

  it('pauses during a beat and remembers the spoken position', () => {
    let s = playing();
    s = reduce(s, { type: 'beatEnded', playKey: (s as { playKey: number }).playKey });
    const paused = reduce(s, { type: 'pause', spokenChars: 41.7 });
    expect(paused).toMatchObject({ phase: 'paused', beat: 1, spokenChars: 41 });
  });

  it('ignores pause outside of playing', () => {
    expect(reduce(initialState, { type: 'pause', spokenChars: 3 })).toBe(initialState);
    const planning = reduce(initialState, { type: 'start', topic: 'a' });
    expect(reduce(planning, { type: 'pause', spokenChars: 3 })).toBe(planning);
  });

  it('a late beatEnded after pause does not advance the lesson', () => {
    const s = playing();
    if (s.phase !== 'playing') throw new Error('expected playing');
    const paused = reduce(s, { type: 'pause', spokenChars: 10 });
    expect(reduce(paused, { type: 'beatEnded', playKey: s.playKey })).toBe(paused);
  });

  it('continue after pause replays the same beat with a new playKey', () => {
    const s = playing();
    if (s.phase !== 'playing') throw new Error('expected playing');
    const resumed = reduce(reduce(s, { type: 'pause', spokenChars: 30 }), { type: 'resume' });
    expect(resumed).toMatchObject({ phase: 'playing', beat: 0, playKey: s.playKey + 1 });
    expect(resumed).not.toHaveProperty('spokenChars');
  });

  it('runs a doubt: paused -> answering -> answered -> playing the same beat', () => {
    let s = reduce(playing(), { type: 'pause', spokenChars: 12 });
    s = reduce(s, { type: 'ask', question: ' why? ', target: 'part_vessel' });
    expect(s).toMatchObject({ phase: 'answering', question: 'why?', target: 'part_vessel', spokenChars: 12, beat: 0 });
    s = reduce(s, { type: 'answerReady', seq: s.seq, answer });
    expect(s).toMatchObject({ phase: 'answered', answer, beat: 0 });
    s = reduce(s, { type: 'resume' });
    expect(s).toMatchObject({ phase: 'playing', beat: 0 });
    expect(currentBeat(s)?.title).toBe('Beat 1');
  });

  it('asking while playing pauses implicitly and records the position', () => {
    const s = reduce(playing(), { type: 'ask', question: 'what is this?', spokenChars: 55, target: 'part_x' });
    expect(s).toMatchObject({ phase: 'answering', spokenChars: 55, target: 'part_x' });
  });

  it('ignores a doubt while another doubt is in flight', () => {
    const answering = run([{ type: 'pause', spokenChars: 5 }, { type: 'ask', question: 'first' }], playing());
    expect(reduce(answering, { type: 'ask', question: 'second' })).toBe(answering);
  });

  it('allows a follow-up doubt after an answer and keeps the original position', () => {
    let s = run([{ type: 'pause', spokenChars: 20 }, { type: 'ask', question: 'first' }], playing());
    s = reduce(s, { type: 'answerReady', seq: s.seq, answer });
    const follow = reduce(s, { type: 'ask', question: 'and then?', spokenChars: 999 });
    expect(follow).toMatchObject({ phase: 'answering', question: 'and then?', spokenChars: 20, beat: 0 });
    expect(follow.seq).toBeGreaterThan(s.seq);
  });

  it('drops an answer that arrives after a newer doubt started', () => {
    let s = run([{ type: 'pause', spokenChars: 0 }, { type: 'ask', question: 'first' }], playing());
    const oldSeq = s.seq;
    s = reduce(s, { type: 'answerReady', seq: oldSeq, answer });
    const second = reduce(s, { type: 'ask', question: 'second' });
    expect(reduce(second, { type: 'answerReady', seq: oldSeq, answer })).toBe(second);
  });

  it('a failed doubt goes back to paused with a notice and can be retried or continued', () => {
    let s = run([{ type: 'pause', spokenChars: 8 }, { type: 'ask', question: 'q' }], playing());
    s = reduce(s, { type: 'answerFailed', seq: s.seq, message: 'busy' });
    expect(s).toMatchObject({ phase: 'paused', notice: 'busy', spokenChars: 8 });
    expect(reduce(s, { type: 'resume' }).phase).toBe('playing');
    expect(reduce(s, { type: 'ask', question: 'again' }).phase).toBe('answering');
  });

  it('reset during a doubt makes the late answer a no-op', () => {
    const answering = run([{ type: 'pause', spokenChars: 0 }, { type: 'ask', question: 'q' }], playing());
    const idle = reduce(answering, { type: 'reset' });
    expect(reduce(idle, { type: 'answerReady', seq: answering.seq, answer })).toBe(idle);
  });

  it('a new topic replaces a running lesson', () => {
    const s = reduce(playing(), { type: 'start', topic: 'sound' });
    expect(s).toMatchObject({ phase: 'planning', topic: 'sound' });
  });

  it('cannot resume or ask once finished', () => {
    let s = playing(4);
    while (s.phase === 'playing') s = reduce(s, { type: 'beatEnded', playKey: s.playKey });
    expect(s.phase).toBe('finished');
    expect(reduce(s, { type: 'resume' })).toBe(s);
    expect(reduce(s, { type: 'ask', question: 'q' })).toBe(s);
  });
});

describe('skipping to the next beat', () => {
  it('moves on from a playing beat and starts it as a new play', () => {
    const s = playing(4) as Extract<LessonState, { phase: 'playing' }>;
    const n = reduce(s, { type: 'next' });
    expect(n).toMatchObject({ phase: 'playing', beat: 1, playKey: s.playKey + 1 });
  });

  it('moves on from a pause or an answer, dropping the spoken position', () => {
    const paused = reduce(playing(4), { type: 'pause', spokenChars: 12 });
    expect(reduce(paused, { type: 'next' })).toMatchObject({ phase: 'playing', beat: 1 });
    const answered = run([{ type: 'pause', spokenChars: 3 }, { type: 'ask', question: 'q' }], playing(4));
    const done = reduce(answered, { type: 'answerReady', seq: answered.seq, answer });
    expect(reduce(done, { type: 'next' })).toMatchObject({ phase: 'playing', beat: 1 });
  });

  it('finishes after the last beat and ignores next in other phases', () => {
    let s = playing(4);
    for (let i = 0; i < 3; i++) s = reduce(s, { type: 'next' });
    expect(s).toMatchObject({ phase: 'playing', beat: 3 });
    expect(reduce(s, { type: 'next' }).phase).toBe('finished');
    expect(reduce(initialState, { type: 'next' })).toBe(initialState);
    const answering = run([{ type: 'pause', spokenChars: 0 }, { type: 'ask', question: 'q' }], playing());
    expect(reduce(answering, { type: 'next' })).toBe(answering);
  });
});

describe('beatReady', () => {
  it('replaces one beat of a running lesson and changes nothing else', () => {
    const s = playing(4);
    const beat = { ...(s as { lesson: Lesson }).lesson.beats[2]!, title: 'Replaced' };
    const next = reduce(s, { type: 'beatReady', index: 2, beat });
    expect(next).toMatchObject({ phase: 'playing', beat: 0, playKey: (s as { playKey: number }).playKey });
    expect((next as { lesson: Lesson }).lesson.beats[2]!.title).toBe('Replaced');
    expect((next as { lesson: Lesson }).lesson.beats[1]).toBe((s as { lesson: Lesson }).lesson.beats[1]);
  });

  it('works while paused and ignores an index outside the lesson or a state without a lesson', () => {
    const paused = reduce(playing(4), { type: 'pause', spokenChars: 5 });
    const beat = (paused as { lesson: Lesson }).lesson.beats[0]!;
    expect(reduce(paused, { type: 'beatReady', index: 1, beat }).phase).toBe('paused');
    expect(reduce(paused, { type: 'beatReady', index: 9, beat })).toBe(paused);
    expect(reduce(paused, { type: 'beatReady', index: -1, beat })).toBe(paused);
    expect(reduce(initialState, { type: 'beatReady', index: 0, beat })).toBe(initialState);
  });
});

describe('planReady with a start beat', () => {
  const planning = reduce(initialState, { type: 'start', topic: 'g' });
  const lesson = { title: 'g', summary: '', beats: [1, 2, 3, 4].map((n) => ({ id: `b${n}` })) } as never;
  it('starts there, and stays inside the lesson', () => {
    expect(reduce(planning, { type: 'planReady', seq: 1, lesson, source: 'template', beat: 2 })).toMatchObject({ phase: 'playing', beat: 2 });
    expect(reduce(planning, { type: 'planReady', seq: 1, lesson, source: 'template', beat: 99 })).toMatchObject({ beat: 3 });
    expect(reduce(planning, { type: 'planReady', seq: 1, lesson, source: 'template', beat: -4 })).toMatchObject({ beat: 0 });
    expect(reduce(planning, { type: 'planReady', seq: 1, lesson, source: 'template' })).toMatchObject({ beat: 0 });
  });
});
