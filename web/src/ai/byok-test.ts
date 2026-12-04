import { BYOK_CAUSE_TEXT, type UserLlm } from '../../../backend/src/lib/byok';
import type { AiClient, AiFailure } from './client';

export type KeyTestOutcome =
  | { ok: true; provider: string; model: string; latencyMs: number }
  | { ok: false; message: string };

// A failed test can be our server's trouble, not the key's. Those get their own plain words.
function serverTrouble(error: AiFailure): string {
  switch (error.kind) {
    case 'rate_limited':
      return 'Too many tests in a row. Wait a moment and try again.';
    case 'timeout':
      return 'The test took too long. Try again.';
    case 'network':
      return 'I could not reach the explainGPT server to run the test.';
    case 'auth':
      return 'I could not open a session to run the test. Reload the page and try again.';
    case 'user_key':
      return error.cause ? BYOK_CAUSE_TEXT[error.cause] : 'The key did not work.';
    default:
      return 'The test could not run. Check the key and the details and try again.';
  }
}

/** BY-3: one tiny request through the backend. The message is always one of our own sentences. */
export async function runKeyTest(ai: Pick<AiClient, 'testKey'>, userLlm: UserLlm): Promise<KeyTestOutcome> {
  const r = await ai.testKey(userLlm);
  if (!r.ok) return { ok: false, message: serverTrouble(r.error) };
  return r.result.ok
    ? { ok: true, provider: r.result.provider, model: r.result.model, latencyMs: r.result.latencyMs }
    : { ok: false, message: r.result.message };
}
