import { BYOK_CAUSE_TEXT, isKeyProblem, type ByokCause } from '../lib/byok';
import { ProviderHttpError } from './types';

// What the answer was, not how the provider is doing.
const BAD_ANSWER = new Set(['empty response', 'bad response body', 'output too large', 'invalid output']);

/**
 * Maps a failed call with the student's key to one fixed category (SEC-705). Only the status code and our own reason
 * strings are read. The provider's response body is never looked at, so nothing it says can reach the client.
 */
export function classifyUserFailure(err: ProviderHttpError): ByokCause {
  if (err.status === 401) return 'invalid_key';
  if (err.status === 403) return 'no_access';
  if (err.status === 404) return 'model_not_found';
  if (err.status === 402) return 'quota';
  if (err.status === 429) return 'rate_limited';
  if (err.status >= 500) return BAD_ANSWER.has(err.reason) ? 'bad_response' : 'provider_error';
  if (err.status >= 400) return 'rejected';
  if (err.reason === 'timeout') return 'timeout';
  if (err.reason === 'address not allowed') return 'blocked_url';
  if (BAD_ANSWER.has(err.reason)) return 'bad_response';
  return 'unreachable';
}

/** Thrown by the cascade when a request that carried the student's key could not be answered with it. */
export class UserKeyFailedError extends Error {
  constructor(readonly category: ByokCause, readonly provider: string, readonly fallbackFrom: { provider: string; reason: string }[]) {
    super(BYOK_CAUSE_TEXT[category]);
    this.name = 'UserKeyFailedError';
  }

  /** The same key will fail again, so the director agents stop instead of falling back to rules. */
  get repeats(): boolean {
    return isKeyProblem(this.category);
  }
}
