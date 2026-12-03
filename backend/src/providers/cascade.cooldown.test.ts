import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { COOLDOWN_AUTH_MS, COOLDOWN_NETWORK_MS, COOLDOWN_TRANSIENT_MS, KeyPool } from './key-pool';
import { MAX_OUTPUT_CHARS, createCascade, wellFormedRequest } from './cascade';
import type { ChatRequest } from './types';

const req: ChatRequest = { system: 'sys', messages: [{ role: 'user', content: 'hello' }], maxTokens: 100, temperature: 0.2, json: true };
const parseObj = (t: string) => JSON.parse(t) as { ok: boolean };
const GROQ = 'api.groq.com';

const ok = (content: string, model = 'm') =>
  new Response(JSON.stringify({ choices: [{ message: { content } }], model, usage: { prompt_tokens: 1, completion_tokens: 1 } }), { status: 200 });
const status = (code: number) => new Response('{}', { status: code });

interface Call { url: string; body: any }
function mock(handler: (call: Call, n: number) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fn = (async (input: any, init: any) => {
    const call = { url: String(input), body: init?.body ? JSON.parse(init.body) : undefined };
    calls.push(call);
    const res = handler(call, calls.length);
    return res instanceof Promise ? Promise.race([res, new Promise((_, rej) => init?.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))))]) as Promise<Response> : res;
  }) as typeof fetch;
  return { fn, calls, groq: () => calls.filter((c) => c.url.includes(GROQ)).length };
}

function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => { t += ms; } };
}

describe('what parks a provider for everyone in a warm container', () => {
  it('does not park a provider because one answer was empty', async () => {
    // A prompt that makes one model return nothing (a safety stop, say) must not take the provider away from the next student.
    const m = mock((call, n) => (call.url.includes(GROQ) ? (n === 1 ? ok('') : ok('{"ok":true}')) : ok('{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: m.fn });
    const first = await c.run(req, parseObj);
    expect(first.meta.provider).toBe('mistral');
    expect(c.providers().find((p) => p.provider === 'groq')!.available).toBe(1);
    expect((await c.run(req, parseObj)).meta.provider).toBe('groq');
  });

  it('does not park a provider because of a timeout that the call budget cut short', async () => {
    const m = mock((call) => (call.url.includes(GROQ) ? new Promise<Response>(() => {}) : ok('{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: m.fn });
    // 12 s attempts, but only 400 ms left: the provider had no fair chance to answer.
    await expect(c.run(req, parseObj, { deadlineMs: 400, attemptTimeoutMs: 12_000 })).rejects.toThrow();
    expect(c.providers().find((p) => p.provider === 'groq')!.available).toBe(1);
  });

  it('still parks a provider that used its whole attempt time', async () => {
    const m = mock((call) => (call.url.includes(GROQ) ? new Promise<Response>(() => {}) : ok('{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: m.fn, attemptTimeoutMs: 40 });
    await c.run(req, parseObj);
    expect(c.providers().find((p) => p.provider === 'groq')!.available).toBe(0);
  });

  it('does not park a provider because of an answer that was too long or not JSON', async () => {
    const m = mock((call) => (call.url.includes(GROQ) ? ok('x'.repeat(MAX_OUTPUT_CHARS + 1)) : ok('{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: m.fn });
    const out = await c.run(req, parseObj);
    expect(out.meta.fallbackFrom).toEqual([{ provider: 'groq', reason: 'output too large' }]);
    expect(c.providers().find((p) => p.provider === 'groq')!.available).toBe(1);
  });

  it('skips only the model that answered 404, not the provider tier that works', async () => {
    const m = mock((call) => (call.url.includes(GROQ) && call.body.model === 'openai/gpt-oss-120b' ? status(404) : ok('{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: m.fn });
    expect((await c.run(req, parseObj, { tier: 'strong' })).meta.provider).toBe('mistral');
    expect(m.groq()).toBe(1);

    const fast = await c.run(req, parseObj, { tier: 'fast' });
    expect(fast.meta.provider).toBe('groq');
    expect(m.groq()).toBe(2);

    const again = await c.run(req, parseObj, { tier: 'strong' });
    expect(again.meta.fallbackFrom).toEqual([{ provider: 'groq', reason: 'model unavailable' }]);
    expect(m.groq()).toBe(2);
  });

  it('forgets a missing model after ten minutes', async () => {
    const t = clock();
    const m = mock((call, n) => (call.url.includes(GROQ) && n === 1 ? status(404) : ok('{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: m.fn, now: t.now });
    await c.run(req, parseObj);
    t.advance(10 * 60_000 + 1);
    expect((await c.run(req, parseObj)).meta.provider).toBe('groq');
  });

  it('parks a provider for 15 seconds after a network error, not two minutes', async () => {
    const t = clock();
    let down = true;
    const m = mock((call) => {
      if (call.url.includes(GROQ) && down) throw new TypeError('fetch failed');
      return ok('{"ok":true}');
    });
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1' }, fetch: m.fn, now: t.now });
    await expect(c.run(req, parseObj)).rejects.toThrow();
    // Everything is parked now, so the next request does not even try.
    await expect(c.run(req, parseObj)).rejects.toMatchObject({ fallbackFrom: [{ provider: 'groq', reason: 'cooling down' }] });
    expect(m.groq()).toBe(1);
    down = false;
    t.advance(COOLDOWN_NETWORK_MS + 1);
    expect((await c.run(req, parseObj)).meta.provider).toBe('groq');
  });

  it('cools a key that answers 402 for five minutes, then tries it again', async () => {
    const t = clock();
    const m = mock((call, n) => (call.url.includes(GROQ) && n === 1 ? status(402) : ok('{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: m.fn, now: t.now });
    await c.run(req, parseObj);
    await c.run(req, parseObj);
    expect(m.groq()).toBe(1);
    t.advance(COOLDOWN_AUTH_MS + 1);
    expect((await c.run(req, parseObj)).meta.provider).toBe('groq');
  });
});

describe('the deadline holds', () => {
  it('ends the call on time even when the provider call ignores the abort signal', async () => {
    // A fetch that never settles and never looks at the signal.
    const fn = (async () => new Promise<Response>(() => {})) as unknown as typeof fetch;
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1' }, fetch: fn, attemptTimeoutMs: 50 });
    const started = Date.now();
    await expect(c.run(req, parseObj)).rejects.toMatchObject({ name: 'AllProvidersFailedError', fallbackFrom: [{ provider: 'groq', reason: 'timeout' }] });
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe('what reaches the provider and the client', () => {
  it('replaces a lone surrogate before the request is sent', async () => {
    const m = mock(() => ok('{"ok":true}'));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1' }, fetch: m.fn });
    await c.run({ ...req, system: 'a\ud83d', messages: [{ role: 'user', content: 'half \ude00 emoji \u{1F600} ok' }] }, parseObj);
    const sent = JSON.stringify(m.groq() ? (m as any).calls[0].body : {});
    expect(sent).not.toMatch(/\\ud83d|\\ude00/i);
    expect(sent).toContain('\u{1F600}');
  });

  it('keeps pairs and plain text as they are', () => {
    const r = { ...req, system: 'ok \u{1F600}', messages: [{ role: 'user' as const, content: 'é' }] };
    expect(wellFormedRequest(r)).toEqual(r);
  });

  it('shortens and cleans the model name the provider reports', async () => {
    const m = mock(() => ok('{"ok":true}', `evil\n${'x'.repeat(500)}\u0000`));
    const out = await createCascade({ env: { GROQ_API_KEYS: 'k1' }, fetch: m.fn }).run(req, parseObj);
    expect(out.meta.model.length).toBeLessThanOrEqual(120);
    expect(out.meta.model).not.toMatch(/[\n\u0000]/);
  });
});

describe('KeyPool cooldowns', () => {
  it('does not let a short cooldown replace a longer one', () => {
    const t = clock();
    const pool = new KeyPool(['a'], t.now);
    pool.cool(0, COOLDOWN_AUTH_MS);
    pool.cool(0, COOLDOWN_TRANSIENT_MS);
    t.advance(COOLDOWN_TRANSIENT_MS + 1);
    expect(pool.available()).toBe(0);
    t.advance(COOLDOWN_AUTH_MS);
    expect(pool.available()).toBe(1);
  });

  it('every key is usable again once the longest cooldown has passed, whatever happened before', () => {
    fc.assert(fc.property(
      fc.integer({ min: 1, max: 6 }),
      fc.array(fc.record({ key: fc.nat({ max: 5 }), ms: fc.integer({ min: 1, max: COOLDOWN_AUTH_MS }), all: fc.boolean(), wait: fc.integer({ min: 0, max: 120_000 }) }), { maxLength: 40 }),
      (size, events) => {
        const t = clock();
        const pool = new KeyPool(Array.from({ length: size }, (_, i) => `k${i}`), t.now);
        for (const e of events) {
          if (e.all) pool.coolAll(e.ms);
          else pool.cool(e.key % size, e.ms);
          t.advance(e.wait);
        }
        t.advance(COOLDOWN_AUTH_MS + 1);
        expect(pool.available()).toBe(size);
        expect(pool.next()).toBeDefined();
      },
    ));
  });
});
