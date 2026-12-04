import type { Deps } from '../lib/deps';
import { BYOK_CAUSE_TEXT, ByokTestRequestSchema, type ByokTestResponse } from '../lib/byok';
import { json, logEvent, readJsonBody, type ApiEvent } from '../lib/http';
import { UserKeyFailedError } from '../providers/user-failure';
import { guarded } from './ai';
import { withCascade } from './user-cascade';

const TEST_REQUEST = {
  system: 'You are a connection check. Reply with the single word: ok',
  messages: [{ role: 'user' as const, content: 'ping' }],
  // Reasoning models spend tokens before the answer, so this is more than "ok" needs.
  maxTokens: 256,
  temperature: 0,
  json: false,
};

// BY-3: one tiny request with the student's key. The answer is a category and a fixed sentence, never the provider's text.
export async function byokTest(deps: Deps, event: ApiEvent) {
  return guarded(deps, event, 'byok_test', async () => {
    const { userLlm } = readJsonBody(event, ByokTestRequestSchema);
    return withCascade(deps, userLlm, async (cascade) => {
      let out: ByokTestResponse;
      try {
        const { meta } = await cascade.run(TEST_REQUEST, (text) => text, { deadlineMs: 15_000, attemptTimeoutMs: 12_000 });
        out = { ok: true, provider: meta.provider, model: meta.model, latencyMs: meta.latencyMs };
        logEvent('byok_test_ok', { provider: meta.provider, latencyMs: meta.latencyMs });
      } catch (err) {
        if (!(err instanceof UserKeyFailedError)) throw err;
        out = { ok: false, cause: err.category, message: BYOK_CAUSE_TEXT[err.category] };
        logEvent('byok_test_failed', { provider: err.provider, cause: err.category });
      }
      return json(200, out);
    });
  });
}
