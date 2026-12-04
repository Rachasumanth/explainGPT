import type { Beat, DoubtAnswer, Lesson } from '../lib/schema';

export type LessonSource = 'ai' | 'template';

interface Active {
  topic: string;
  lesson: Lesson;
  source: LessonSource;
  beat: number;
  // Bumped each time a beat starts playing, so a late "beat ended" from a cancelled run is ignored.
  playKey: number;
  // Bumped on every request to the backend, same reason.
  seq: number;
}

export type LessonState =
  | { phase: 'idle'; seq: number; error?: string }
  | { phase: 'planning'; seq: number; topic: string }
  | ({ phase: 'playing' } & Active)
  | ({ phase: 'paused'; spokenChars: number; notice?: string } & Active)
  | ({ phase: 'answering'; spokenChars: number; question: string; target?: string } & Active)
  | ({ phase: 'answered'; spokenChars: number; question: string; answer: DoubtAnswer } & Active)
  | { phase: 'finished'; seq: number; topic: string; lesson: Lesson; source: LessonSource };

export type LessonEvent =
  | { type: 'start'; topic: string }
  | { type: 'planReady'; seq: number; lesson: Lesson; source: LessonSource; /** Where to start, for a saved lesson opened again. */ beat?: number }
  | { type: 'planFailed'; seq: number; message: string }
  // A beat of a directed lesson arrived after the lesson started. It replaces the placeholder at `index`.
  | { type: 'beatReady'; index: number; beat: Beat }
  | { type: 'beatEnded'; playKey: number }
  | { type: 'pause'; spokenChars: number }
  | { type: 'ask'; question: string; target?: string; spokenChars?: number }
  | { type: 'answerReady'; seq: number; answer: DoubtAnswer }
  | { type: 'answerFailed'; seq: number; message: string }
  | { type: 'resume' }
  // Skip to the next beat, from a beat, a pause or an answer.
  | { type: 'next' }
  | { type: 'reset' };

function clampChars(n: number): number {
  return Math.max(0, Math.floor(n));
}

function activeOf(s: Active): Active {
  return { topic: s.topic, lesson: s.lesson, source: s.source, beat: s.beat, playKey: s.playKey, seq: s.seq };
}

export const initialState: LessonState = { phase: 'idle', seq: 0 };

export function reduce(state: LessonState, event: LessonEvent): LessonState {
  switch (event.type) {
    case 'start': {
      const topic = event.topic.trim();
      if (!topic) return state;
      return { phase: 'planning', seq: state.seq + 1, topic };
    }

    case 'planReady': {
      if (state.phase !== 'planning' || event.seq !== state.seq) return state;
      if (event.lesson.beats.length === 0) return { phase: 'idle', seq: state.seq, error: 'The lesson had no beats.' };
      return { phase: 'playing', topic: state.topic, lesson: event.lesson, source: event.source, beat: Math.min(Math.max(Math.floor(event.beat ?? 0), 0), event.lesson.beats.length - 1), playKey: 1, seq: state.seq };
    }

    case 'planFailed':
      if (state.phase !== 'planning' || event.seq !== state.seq) return state;
      return { phase: 'idle', seq: state.seq, error: event.message };

    case 'beatReady': {
      if (!('lesson' in state) || event.index < 0 || event.index >= state.lesson.beats.length) return state;
      const beats = state.lesson.beats.map((b, i) => (i === event.index ? event.beat : b));
      return { ...state, lesson: { ...state.lesson, beats } };
    }

    case 'beatEnded': {
      if (state.phase !== 'playing' || event.playKey !== state.playKey) return state;
      const next = state.beat + 1;
      if (next >= state.lesson.beats.length) {
        return { phase: 'finished', seq: state.seq, topic: state.topic, lesson: state.lesson, source: state.source };
      }
      return { ...state, beat: next, playKey: state.playKey + 1 };
    }

    case 'pause': {
      if (state.phase !== 'playing') return state;
      return { phase: 'paused', spokenChars: clampChars(event.spokenChars), ...activeOf(state) };
    }

    case 'ask': {
      const question = event.question.trim();
      // One doubt at a time. A second question while the first is in flight is dropped,
      // the UI keeps the input disabled so the student sees why.
      if (!question || state.phase === 'answering') return state;
      if (state.phase !== 'playing' && state.phase !== 'paused' && state.phase !== 'answered') return state;
      // A follow-up keeps the position of the first interruption, the beat is replayed from its start anyway.
      const spokenChars = state.phase === 'playing' ? clampChars(event.spokenChars ?? 0) : state.spokenChars;
      const active = activeOf(state);
      return { phase: 'answering', ...active, seq: state.seq + 1, spokenChars, question, target: event.target };
    }

    case 'answerReady': {
      if (state.phase !== 'answering' || event.seq !== state.seq) return state;
      return { phase: 'answered', ...activeOf(state), spokenChars: state.spokenChars, question: state.question, answer: event.answer };
    }

    case 'answerFailed': {
      if (state.phase !== 'answering' || event.seq !== state.seq) return state;
      return { phase: 'paused', ...activeOf(state), spokenChars: state.spokenChars, notice: event.message };
    }

    case 'resume': {
      if (state.phase !== 'paused' && state.phase !== 'answered') return state;
      // The beat restarts from its first word, so the spoken position is dropped.
      return { phase: 'playing', ...activeOf(state), playKey: state.playKey + 1 };
    }

    case 'next': {
      if (state.phase !== 'playing' && state.phase !== 'paused' && state.phase !== 'answered') return state;
      const next = state.beat + 1;
      if (next >= state.lesson.beats.length) {
        return { phase: 'finished', seq: state.seq, topic: state.topic, lesson: state.lesson, source: state.source };
      }
      return { phase: 'playing', ...activeOf(state), beat: next, playKey: state.playKey + 1 };
    }

    case 'reset':
      return { phase: 'idle', seq: state.seq + 1 };
  }
}

export function currentBeat(state: LessonState) {
  if ('lesson' in state && 'beat' in state) return state.lesson.beats[state.beat];
  return undefined;
}
