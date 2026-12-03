import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { enforceRate, memoryCounter } from './rate-limit';
import type { Identity } from './auth';

const who = (userId: string, ip = '10.0.0.1'): Identity => ({ userId, ip, kind: 'guest' }) as Identity;
const T0 = 1_700_000_040_000; // exact start of a 60 s window
const WINDOW_MS = 60_000;

async function allowed(run: () => Promise<void>): Promise<boolean> {
  try {
    await run();
    return true;
  } catch (err) {
    expect((err as { status?: number }).status).toBe(429);
    return false;
  }
}

describe('enforceRate invariants', () => {
  it('admits exactly min(requests, limit) calls inside one window', async () => {
    await fc.assert(fc.asyncProperty(fc.integer({ min: 1, max: 30 }), fc.integer({ min: 0, max: 60 }), async (limit, requests) => {
      const counter = memoryCounter();
      let ok = 0;
      for (let i = 0; i < requests; i++) {
        if (await allowed(() => enforceRate(counter, 'lesson', who('u1'), { identityPerMin: limit, ipPerMin: 1000 }, T0 + i))) ok++;
      }
      expect(ok).toBe(Math.min(requests, limit));
    }));
  });

  it('is monotone: once a caller is refused, later calls in the same window are refused too', async () => {
    await fc.assert(fc.asyncProperty(fc.integer({ min: 1, max: 10 }), fc.integer({ min: 1, max: 40 }), async (limit, requests) => {
      const counter = memoryCounter();
      let refused = false;
      for (let i = 0; i < requests; i++) {
        const ok = await allowed(() => enforceRate(counter, 's', who('u'), { identityPerMin: limit, ipPerMin: 1000 }, T0 + i * 10));
        if (refused) expect(ok).toBe(false);
        if (!ok) refused = true;
      }
    }));
  });

  it('keeps callers independent of each other when the IP limit is not reached', async () => {
    await fc.assert(fc.asyncProperty(fc.integer({ min: 1, max: 8 }), fc.integer({ min: 2, max: 6 }), async (limit, users) => {
      const counter = memoryCounter();
      for (let u = 0; u < users; u++) {
        for (let i = 0; i < limit; i++) {
          await enforceRate(counter, 's', who(`user${u}`, `10.0.${u}.1`), { identityPerMin: limit, ipPerMin: 1000 }, T0);
        }
      }
    }));
  });

  it('shares one IP budget across identities', async () => {
    await fc.assert(fc.asyncProperty(fc.integer({ min: 1, max: 15 }), fc.integer({ min: 0, max: 40 }), async (ipLimit, requests) => {
      const counter = memoryCounter();
      let ok = 0;
      for (let i = 0; i < requests; i++) {
        if (await allowed(() => enforceRate(counter, 's', who(`u${i}`, '10.9.9.9'), { identityPerMin: 1000, ipPerMin: ipLimit }, T0))) ok++;
      }
      expect(ok).toBe(Math.min(requests, ipLimit));
    }));
  });

  it('gives a fresh budget in the next window and a retry-after inside 1..60', async () => {
    await fc.assert(fc.asyncProperty(fc.integer({ min: 1, max: 10 }), fc.integer({ min: 0, max: WINDOW_MS - 1 }), async (limit, offset) => {
      const counter = memoryCounter();
      const limits = { identityPerMin: limit, ipPerMin: 1000 };
      for (let i = 0; i < limit; i++) await enforceRate(counter, 's', who('u'), limits, T0 + offset);
      const err = await enforceRate(counter, 's', who('u'), limits, T0 + offset).then(() => null, (e) => e as { status: number; headers?: Record<string, string> });
      expect(err?.status).toBe(429);
      const retry = Number(err?.headers?.['retry-after'] ?? (err as any)?.details?.retryAfterSec);
      expect(retry).toBeGreaterThanOrEqual(1);
      expect(retry).toBeLessThanOrEqual(60);
      await enforceRate(counter, 's', who('u'), limits, T0 + WINDOW_MS); // next window
    }));
  });

  it('fails closed with 503 when the counter throws', async () => {
    const broken = { hit: async () => { throw new Error('table gone'); } };
    await expect(enforceRate(broken, 's', who('u'), { identityPerMin: 5, ipPerMin: 5 }, T0)).rejects.toMatchObject({ status: 503 });
  });
});

describe('enforceRate with a misbehaving counter (SEC-013)', () => {
  it('refuses with 503 for any answer that is not a count of at least one', async () => {
    const bad = fc.oneof(fc.constant(NaN), fc.constant(Infinity), fc.constant(0), fc.integer({ max: -1 }), fc.constant(undefined as unknown as number));
    await fc.assert(fc.asyncProperty(bad, fc.boolean(), async (answer, onIp) => {
      const counter = { hit: async (key: string) => (key.includes('#ip#') === onIp ? answer : 1) };
      await expect(enforceRate(counter, 's', who('u'), { identityPerMin: 5, ipPerMin: 5 }, T0)).rejects.toMatchObject({ status: 503 });
    }));
  });
});

describe('counter keys (INV-RL-3)', () => {
  const scope = fc.constantFrom('lesson', 'beat', 'doubt', 'chat', 'media', 'sessions');
  const userId = fc.stringMatching(/^(user|guest):[a-zA-Z0-9:_.|-]{3,12}$/);
  const ip = fc.oneof(fc.ipV4(), fc.ipV6(), fc.constant('unknown'));

  async function keysOf(s: string, id: string, address: string): Promise<string[]> {
    const seen: string[] = [];
    await enforceRate({ hit: async (key) => (seen.push(key), 1) }, s, who(id, address), { identityPerMin: 5, ipPerMin: 5 }, T0);
    return seen;
  }

  it('never gives two different callers or scopes the same counter, and never lets an identity share an ip counter', async () => {
    await fc.assert(fc.asyncProperty(fc.tuple(scope, userId, ip), fc.tuple(scope, userId, ip), async ([s1, u1, a1], [s2, u2, a2]) => {
      const [id1, ip1] = await keysOf(s1, u1, a1);
      const [id2, ip2] = await keysOf(s2, u2, a2);
      expect(id1).not.toBe(ip1);
      expect(id2).not.toBe(ip2);
      expect(id1 === id2).toBe(s1 === s2 && u1 === u2);
      expect(ip1 === ip2).toBe(s1 === s2 && a1 === a2);
      expect(id1 === ip2).toBe(false);
      expect(id2 === ip1).toBe(false);
    }), { numRuns: 400 });
  });
});
