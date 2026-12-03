import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { AiFailure } from '../ai/client';
import { friendlyMessage, MAX_WAIT_SEC, waitSeconds } from './friendly';

const KINDS: AiFailure['kind'][] = ['timeout', 'network', 'rate_limited', 'all_providers_failed', 'auth', 'invalid_response', 'http'];

describe('friendlyMessage (PR-7)', () => {
  it('asks for the wait the server named when rate limited', () => {
    expect(friendlyMessage({ kind: 'rate_limited', retryAfterSec: 20 }, 'chat')).toBe("I'm a bit busy right now, give me 20 seconds.");
    expect(friendlyMessage({ kind: 'rate_limited', retryAfterSec: 1 }, 'chat')).toBe("I'm a bit busy right now, give me 1 second.");
  });

  it('rounds the wait up and caps it', () => {
    expect(waitSeconds({ kind: 'rate_limited', retryAfterSec: 2.2 })).toBe(3);
    expect(waitSeconds({ kind: 'rate_limited', retryAfterSec: 99999 })).toBe(MAX_WAIT_SEC);
  });

  it('gives no number when there is no usable retry-after', () => {
    for (const retryAfterSec of [undefined, 0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(waitSeconds({ kind: 'rate_limited', retryAfterSec })).toBeUndefined();
      expect(friendlyMessage({ kind: 'rate_limited', retryAfterSec }, 'chat')).toBe("I'm a bit busy right now, give me a moment.");
    }
  });

  it('ignores a retry-after on errors that are not rate limits', () => {
    expect(waitSeconds({ kind: 'network', retryAfterSec: 30 })).toBeUndefined();
  });

  it('tells the student about the built-in lesson only when a lesson failed', () => {
    for (const kind of KINDS) {
      expect(friendlyMessage({ kind }, 'lesson')).toContain('built-in lesson');
      expect(friendlyMessage({ kind }, 'chat')).not.toContain('built-in');
      expect(friendlyMessage({ kind }, 'doubt')).not.toContain('built-in');
    }
  });

  it('never repeats server text, status codes or provider names', () => {
    const error = { kind: 'all_providers_failed' as const, message: 'groq: 500 Internal; HTTP 502', status: 502, retryAfterSec: 9 };
    const text = friendlyMessage(error, 'lesson');
    expect(text).not.toMatch(/groq|500|502|HTTP/);
  });

  it('is short plain text for every kind and place', () => {
    for (const kind of KINDS) {
      for (const doing of ['chat', 'lesson', 'doubt'] as const) {
        const text = friendlyMessage({ kind, retryAfterSec: 5 }, doing);
        expect(text.length).toBeGreaterThan(20);
        expect(text.length).toBeLessThan(200);
        expect(text).not.toMatch(/[<>]/);
      }
    }
  });
});

describe('waitSeconds invariants', () => {
  it('is a whole number from 1 to the cap for any positive finite retry-after', () => {
    fc.assert(
      fc.property(fc.double({ min: 1e-9, max: 1e9, noNaN: true }), (sec) => {
        const n = waitSeconds({ kind: 'rate_limited', retryAfterSec: sec })!;
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(MAX_WAIT_SEC);
        expect(n).toBeGreaterThanOrEqual(Math.min(sec, MAX_WAIT_SEC));
      }),
    );
  });
});
