import type { Deps } from '../lib/deps';
import type { UserLlm } from '../lib/byok';
import type { ApiResult } from '../lib/http';
import { redact, withSecrets } from '../lib/redact';
import type { Cascade } from '../providers/cascade';
import { createUserCascade } from '../providers/user-provider';

/**
 * Gives a handler the cascade to use for this request. Without `userLlm` it is the shared one. With it, the key is
 * registered so logs and the response body are scrubbed of it, and the cascade holds that one provider (BY-5).
 */
export async function withCascade(deps: Deps, userLlm: UserLlm | undefined, work: (cascade: Cascade) => Promise<ApiResult>): Promise<ApiResult> {
  if (!userLlm) return work(await deps.cascade());
  const secrets = [userLlm.apiKey, userLlm.accountId];
  return withSecrets(secrets, async () => {
    const cascade = createUserCascade(userLlm, { guardedFetch: (host) => deps.userFetch(host), now: deps.now });
    const res = await work(cascade);
    // Last guard (INV-BY-2). Nothing the handlers build should hold the key, but a model could repeat it.
    return res.body ? { ...res, body: redact(res.body, secrets.filter((s): s is string => !!s)) } : res;
  });
}
