import type { AiFailure } from '../ai/client';
import { BYOK_CAUSE_TEXT, BYOK_PROVIDERS, type ByokProviderId } from '../../../backend/src/lib/byok';

// PR-7: what the student reads when a call fails. Raw server text, status codes and provider names stay out of it, the
// telemetry line already shows them. The words say what happened and what to do, in the teacher's voice.

export type Doing = 'chat' | 'lesson' | 'doubt';

/** Longest wait we promise. The backend's retry-after is 1 to 60, so anything above this is a bad header. */
export const MAX_WAIT_SEC = 120;
export const RETRY_LABEL = 'Retry';
// BY-6: the two things a student can do when their own key fails. Neither one falls back on its own.
export const SWITCH_SHARED_LABEL = 'Switch to the shared service';
export const FIX_KEY_LABEL = 'Fix my key';

type Failure = Pick<AiFailure, 'kind' | 'retryAfterSec' | 'cause' | 'provider'>;

function providerLabel(id: string | undefined): string {
  return id && id in BYOK_PROVIDERS ? BYOK_PROVIDERS[id as ByokProviderId].label : 'your provider';
}

/** Names the cause in the provider's words: which provider, and what it said about the key. */
export function userKeyMessage(error: Pick<AiFailure, 'cause' | 'provider'>): string {
  const what = error.cause ? BYOK_CAUSE_TEXT[error.cause] : 'It did not answer.';
  return `I tried ${providerLabel(error.provider)} with your own key and it did not work. ${what}`;
}

export function waitSeconds(error: Pick<AiFailure, 'kind' | 'retryAfterSec'>): number | undefined {
  const sec = error.retryAfterSec;
  if (error.kind !== 'rate_limited' || sec === undefined || !Number.isFinite(sec) || sec <= 0) return undefined;
  return Math.min(MAX_WAIT_SEC, Math.max(1, Math.ceil(sec)));
}

function base(error: Failure, doing: Doing): string {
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
    case 'user_key':
      return userKeyMessage(error);
    case 'invalid_response':
    case 'http':
      return 'Something went wrong on my side. Try again in a moment.';
  }
}

export function friendlyMessage(error: Failure, doing: Doing): string {
  // The lesson always has something to play (a built-in one), so say so instead of leaving the board unexplained.
  return doing === 'lesson' ? `${base(error, doing)} A built-in lesson is playing in the meantime.` : base(error, doing);
}
