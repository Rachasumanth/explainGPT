import type { AiFailure } from '../ai/client';

// PR-7: what the student reads when a call fails. Raw server text, status codes and provider names stay out of it, the
// telemetry line already shows them. The words say what happened and what to do, in the teacher's voice.

export type Doing = 'chat' | 'lesson' | 'doubt';

/** Longest wait we promise. The backend's retry-after is 1 to 60, so anything above this is a bad header. */
export const MAX_WAIT_SEC = 120;
export const RETRY_LABEL = 'Retry';

export function waitSeconds(error: Pick<AiFailure, 'kind' | 'retryAfterSec'>): number | undefined {
  const sec = error.retryAfterSec;
  if (error.kind !== 'rate_limited' || sec === undefined || !Number.isFinite(sec) || sec <= 0) return undefined;
  return Math.min(MAX_WAIT_SEC, Math.max(1, Math.ceil(sec)));
}

function base(error: Pick<AiFailure, 'kind' | 'retryAfterSec'>, doing: Doing): string {
  switch (error.kind) {
    case 'rate_limited': {
      const sec = waitSeconds(error);
      return sec ? `I'm a bit busy right now, give me ${sec} ${sec === 1 ? 'second' : 'seconds'}.` : "I'm a bit busy right now, give me a moment.";
    }
    case 'network':
    case 'timeout':
      return doing === 'doubt' ? "I couldn't reach my AI helpers for that question. Check your connection and try again." : "I can't reach my AI helpers right now. Check your connection and try again.";
    case 'all_providers_failed':
      return 'My AI helpers are all busy at the moment. Give me a minute and try again.';
    case 'auth':
      return "I couldn't open a session for you. Reload the page and try again.";
    case 'invalid_response':
    case 'http':
      return 'Something went wrong on my side. Try again in a moment.';
  }
}

export function friendlyMessage(error: Pick<AiFailure, 'kind' | 'retryAfterSec'>, doing: Doing): string {
  // The lesson always has something to play (a built-in one), so say so instead of leaving the board unexplained.
  return doing === 'lesson' ? `${base(error, doing)} A built-in lesson is playing in the meantime.` : base(error, doing);
}
