import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { HttpError } from './http';
import type { Identity } from './auth';

export const COUNTER_TIMEOUT_MS = 3000;

export interface Counter {
  // Adds one hit to `key` for the current window and returns the new count.
  hit(key: string, windowSec: number, nowMs: number): Promise<number>;
}

export function dynamoCounter(table: string, client = DynamoDBDocumentClient.from(new DynamoDBClient({}))): Counter {
  return {
    async hit(key, windowSec, nowMs) {
      const bucket = Math.floor(nowMs / 1000 / windowSec);
      const res = await client.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: `${key}#${bucket}` },
          // Items expire a bit after the window closes. The table has TTL on `ttl`.
          UpdateExpression: 'ADD #c :one SET #t = :ttl',
          ExpressionAttributeNames: { '#c': 'count', '#t': 'ttl' },
          ExpressionAttributeValues: { ':one': 1, ':ttl': (bucket + 2) * windowSec },
          ReturnValues: 'UPDATED_NEW',
        }),
        // The SDK has no request timeout by default, and a request that hangs here holds the caller past 30 s.
        // A timeout is an error, and an error refuses the request (SEC-013).
        { abortSignal: AbortSignal.timeout(COUNTER_TIMEOUT_MS) },
      );
      // No count back means the update did not do what we think. Counting it as 1 would let the request through.
      const count = Number(res.Attributes?.count);
      if (!Number.isInteger(count) || count < 1) throw new Error('rate limit counter returned no count');
      return count;
    },
  };
}

// Used by the dev server and tests. State is per process, which is fine for one developer.
export function memoryCounter(): Counter {
  const counts = new Map<string, number>();
  return {
    async hit(key, windowSec, nowMs) {
      const bucket = Math.floor(nowMs / 1000 / windowSec);
      const k = `${key}#${bucket}`;
      const n = (counts.get(k) ?? 0) + 1;
      counts.set(k, n);
      if (counts.size > 5000) for (const old of counts.keys()) { if (!old.endsWith(`#${bucket}`)) counts.delete(old); }
      return n;
    },
  };
}

export interface Limits {
  identityPerMin: number;
  ipPerMin: number;
}

export function limitsFrom(env: Record<string, string | undefined>, kind: Identity['kind'], scale = 1): Limits {
  const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  // Guests are anonymous, so they get a third of what signed-in users get.
  const identity = kind === 'guest' ? num(env.RATE_GUEST_PER_MIN, 6) : num(env.RATE_USER_PER_MIN, 20);
  return { identityPerMin: Math.ceil(identity * scale), ipPerMin: Math.ceil(num(env.RATE_IP_PER_MIN, 40) * scale) };
}

// Fails closed: if the counter cannot be read, the request is refused, so a table outage cannot
// turn into unlimited free-tier spend.
export async function enforceRate(counter: Counter, scope: string, who: Identity, limits: Limits, nowMs = Date.now()): Promise<void> {
  let identityCount: number;
  let ipCount: number;
  try {
    [identityCount, ipCount] = await Promise.all([
      counter.hit(`${scope}#id#${who.userId}`, 60, nowMs),
      counter.hit(`${scope}#ip#${who.ip}`, 60, nowMs),
    ]);
    // A counter that answers with something that is not a count is as bad as one that is down, and NaN
    // would compare as "under the limit".
    if (![identityCount, ipCount].every((n) => Number.isFinite(n) && n >= 1)) throw new Error('bad count');
  } catch {
    throw new HttpError(503, 'rate_limit_unavailable', 'Try again in a moment.');
  }
  if (identityCount > limits.identityPerMin || ipCount > limits.ipPerMin) {
    const retry = 60 - (Math.floor(nowMs / 1000) % 60);
    throw new HttpError(429, 'rate_limited', 'Too many requests. Wait a bit and try again.', { retryAfterSec: retry }, { 'retry-after': String(retry) });
  }
}
