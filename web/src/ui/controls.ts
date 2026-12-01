import type { LessonState } from '../lesson/machine';

export interface ControlState {
  canStart: boolean;
  canPause: boolean;
  canContinue: boolean;
  canAsk: boolean;
  canStop: boolean;
  /** Why asking is off, for the placeholder. */
  askHint: string;
}

// One place that says which buttons work in which phase, so the DOM code stays dumb.
export function controlsFor(state: LessonState): ControlState {
  switch (state.phase) {
    case 'idle':
      return { canStart: true, canPause: false, canContinue: false, canAsk: false, canStop: false, askHint: 'Start a lesson to ask questions' };
    case 'planning':
      return { canStart: true, canPause: false, canContinue: false, canAsk: false, canStop: true, askHint: 'The lesson is being prepared' };
    case 'playing':
      return { canStart: true, canPause: true, canContinue: false, canAsk: true, canStop: true, askHint: 'Ask a question (this pauses the lesson)' };
    case 'paused':
      return { canStart: true, canPause: false, canContinue: true, canAsk: true, canStop: true, askHint: 'Type or say your question' };
    case 'answering':
      return { canStart: true, canPause: false, canContinue: false, canAsk: false, canStop: true, askHint: 'Waiting for the answer' };
    case 'answered':
      return { canStart: true, canPause: false, canContinue: true, canAsk: true, canStop: true, askHint: 'Ask a follow-up' };
    case 'finished':
      return { canStart: true, canPause: false, canContinue: false, canAsk: false, canStop: true, askHint: 'The lesson is over, pick a new topic' };
  }
}
