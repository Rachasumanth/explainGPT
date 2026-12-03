import { identityFrom } from '../lib/auth';
import type { Deps } from '../lib/deps';
import { json, type ApiEvent } from '../lib/http';
import { cleanQuery } from '../lib/media';
import { enforceRate, limitsFrom } from '../lib/rate-limit';

export async function media(deps: Deps, event: ApiEvent) {
  const identity = identityFrom(event, deps.env.ORIGIN_VERIFY_SECRET);
  await enforceRate(deps.counter, 'media', identity, limitsFrom(deps.env, identity.kind, 3), deps.now());
  const q = cleanQuery(event.queryStringParameters?.q);
  const image = await deps.media.findBoardImage(q);
  // Image results are public data, so a short private cache is safe and saves upstream calls.
  return json(200, { image }, { 'cache-control': 'private, max-age=3600' });
}
