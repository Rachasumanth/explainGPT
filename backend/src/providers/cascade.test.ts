import { describe, expect, it } from 'vitest';
import { AllProvidersFailedError, createCascade, parseOrder } from './cascade';
import type { ChatRequest } from './types';

const req: ChatRequest = {
  system: 'sys',
  messages: [{ role: 'user', content: 'hello' }],
  maxTokens: 100,
  temperature: 0.2,
  json: true,
};

const parseObj = (t: string) => JSON.parse(t) as { ok: boolean };

function openAiBody(content: string, extra: Record<string, unknown> = {}) {
  return { choices: [{ message: { content } }], model: 'served-model', usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }, ...extra };
}

function json(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

interface Call { url: string; headers: Record<string, string>; body: any }

// Routes by hostname so each test can script one provider at a time.
function mockFetch(handler: (call: Call, n: number) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fn = (async (input: any, init: any) => {
    const call: Call = { url: String(input), headers: init?.headers ?? {}, body: init?.body ? JSON.parse(init.body) : undefined };
    calls.push(call);
    const res = handler(call, calls.length);
    if (res instanceof Promise) return Promise.race([res, new Promise((_, rej) => init?.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))))]) as Promise<Response>;
    return res;
  }) as typeof fetch;
  return { fn, calls };
}

const GROQ = 'api.groq.com';
const GOOGLE = 'generativelanguage.googleapis.com';

function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => { t += ms; } };
}

describe('provider selection', () => {
  it('skips providers without keys and honors PROVIDER_ORDER', () => {
    const { fn } = mockFetch(() => json(200));
    const c = createCascade({ env: { PROVIDER_ORDER: 'google,groq,cohere', GROQ_API_KEYS: 'a', GOOGLE_AI_KEYS: 'b' }, fetch: fn });
    expect(c.providers().map((p) => p.provider)).toEqual(['google', 'groq']);
  });

  it('ignores unknown names in PROVIDER_ORDER and falls back to the default order', () => {
    expect(parseOrder('nope, , also-nope')).toHaveLength(7);
    expect(parseOrder('mistral,mistral,groq')).toEqual(['mistral', 'groq']);
  });

  it('treats cloudflare as unconfigured without a valid account id', () => {
    const { fn } = mockFetch(() => json(200));
    const base = { CLOUDFLARE_API_TOKENS: 't' };
    expect(createCascade({ env: base, fetch: fn }).providers()).toEqual([]);
    expect(createCascade({ env: { ...base, CLOUDFLARE_ACCOUNT_ID: '../evil' }, fetch: fn }).providers()).toEqual([]);
    expect(createCascade({ env: { ...base, CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32) }, fetch: fn }).providers()).toHaveLength(1);
  });

  it('uses model overrides from env', () => {
    const { fn } = mockFetch(() => json(200));
    const c = createCascade({ env: { GROQ_API_KEYS: 'a', GROQ_MODEL: 'my-model' }, fetch: fn });
    expect(c.providers()[0]!.model).toBe('my-model');
  });
});

describe('cascade run', () => {
  it('returns the first provider answer with meta and usage', async () => {
    const { fn, calls } = mockFetch(() => json(200, openAiBody('{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', GOOGLE_AI_KEYS: 'g1' }, fetch: fn });
    const out = await c.run(req, parseObj);
    expect(out.value).toEqual({ ok: true });
    expect(out.meta).toMatchObject({
      provider: 'groq',
      model: 'served-model',
      usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
      fallbackFrom: [],
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toContain(GROQ);
    expect(calls[0]!.headers.authorization).toBe('Bearer k1');
    expect(calls[0]!.body.response_format).toEqual({ type: 'json_object' });
  });

  it('rotates keys round robin across calls', async () => {
    const { fn, calls } = mockFetch(() => json(200, openAiBody('{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1, k2 ,k3' }, fetch: fn });
    for (let i = 0; i < 4; i++) await c.run(req, parseObj);
    expect(calls.map((x) => x.headers.authorization)).toEqual(['Bearer k1', 'Bearer k2', 'Bearer k3', 'Bearer k1']);
  });

  it('tries the next key of the same provider on 429 and cools the first for 2 minutes', async () => {
    const clk = clock();
    const { fn, calls } = mockFetch((call) => (call.headers.authorization === 'Bearer k1' ? json(429) : json(200, openAiBody('{"ok":true}'))));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1,k2', GOOGLE_AI_KEYS: 'g1' }, fetch: fn, now: clk.now });

    const first = await c.run(req, parseObj);
    expect(first.meta.provider).toBe('groq');
    expect(first.meta.fallbackFrom).toEqual([{ provider: 'groq', reason: 'http 429' }]);
    expect(calls.map((x) => x.headers.authorization)).toEqual(['Bearer k1', 'Bearer k2']);

    calls.length = 0;
    await c.run(req, parseObj);
    await c.run(req, parseObj);
    expect(calls.map((x) => x.headers.authorization)).toEqual(['Bearer k2', 'Bearer k2']);

    clk.advance(2 * 60_000 + 1);
    calls.length = 0;
    await c.run(req, parseObj);
    await c.run(req, parseObj);
    // k1 is eligible again once the cooldown passes. It still answers 429 here, so k2 serves the call.
    expect(calls[0]!.headers.authorization).toBe('Bearer k1');
  });

  it('cools a key for 5 minutes on 401 and 403', async () => {
    const clk = clock();
    const { fn, calls } = mockFetch((call) => (call.headers.authorization === 'Bearer bad' ? json(401) : json(200, openAiBody('{"ok":true}'))));
    const c = createCascade({ env: { GROQ_API_KEYS: 'bad,good' }, fetch: fn, now: clk.now });
    await c.run(req, parseObj);

    clk.advance(4 * 60_000);
    calls.length = 0;
    await c.run(req, parseObj);
    await c.run(req, parseObj);
    expect(new Set(calls.map((x) => x.headers.authorization))).toEqual(new Set(['Bearer good']));

    clk.advance(61_000);
    calls.length = 0;
    await c.run(req, parseObj);
    await c.run(req, parseObj);
    expect(calls.map((x) => x.headers.authorization)).toContain('Bearer bad');
  });

  it('falls back to the next provider on 5xx without trying sibling keys', async () => {
    const { fn, calls } = mockFetch((call) => (call.url.includes(GROQ) ? json(503) : json(200, { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }], usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 4, totalTokenCount: 7 } })));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1,k2', GOOGLE_AI_KEYS: 'g1' }, fetch: fn });
    const out = await c.run(req, parseObj);
    expect(out.meta.provider).toBe('google');
    expect(out.meta.usage).toEqual({ inputTokens: 3, outputTokens: 4, totalTokens: 7 });
    expect(out.meta.fallbackFrom).toEqual([{ provider: 'groq', reason: 'http 503' }]);
    expect(calls.filter((x) => x.url.includes(GROQ))).toHaveLength(1);
  });

  it('cools every key of a provider after a timeout, so the next call does not wait on its sibling keys', async () => {
    const { fn, calls } = mockFetch((call) => (call.url.includes(GROQ) ? new Promise<Response>(() => {}) : json(200, { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] })));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1,k2,k3', GOOGLE_AI_KEYS: 'g1' }, fetch: fn, attemptTimeoutMs: 20 });
    await c.run(req, parseObj);
    await c.run(req, parseObj);
    expect(calls.filter((x) => x.url.includes(GROQ))).toHaveLength(1);
    expect(c.providers().find((p) => p.provider === 'groq')!.available).toBe(0);
  });

  it('keeps the google key in a header, never in the URL', async () => {
    const { fn, calls } = mockFetch(() => json(200, { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }));
    const c = createCascade({ env: { PROVIDER_ORDER: 'google', GOOGLE_AI_KEYS: 'secret-g' }, fetch: fn });
    await c.run(req, parseObj);
    expect(calls[0]!.url).not.toContain('secret-g');
    expect(calls[0]!.headers['x-goog-api-key']).toBe('secret-g');
    expect(calls[0]!.body.generationConfig.responseMimeType).toBe('application/json');
  });

  it('times out a hung provider and moves on', async () => {
    const { fn } = mockFetch((call) => (call.url.includes(GROQ) ? new Promise<Response>(() => {}) : json(200, openAiBody('{"ok":true}'))));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: fn, attemptTimeoutMs: 30 });
    const out = await c.run(req, parseObj);
    expect(out.meta.provider).toBe('mistral');
    expect(out.meta.fallbackFrom).toEqual([{ provider: 'groq', reason: 'timeout' }]);
  });

  it('maps network errors without leaking the message', async () => {
    const { fn } = mockFetch((call) => {
      if (call.url.includes(GROQ)) throw new TypeError('connect ECONNREFUSED with key k1');
      return json(200, openAiBody('{"ok":true}'));
    });
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: fn });
    const out = await c.run(req, parseObj);
    expect(out.meta.fallbackFrom).toEqual([{ provider: 'groq', reason: 'network error' }]);
  });

  it('retries once on the same provider with the parse error attached', async () => {
    const { fn, calls } = mockFetch((_c, n) => json(200, openAiBody(n === 1 ? 'not json at all' : '{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1' }, fetch: fn });
    const strict = (t: string) => {
      const v = JSON.parse(t);
      return v as { ok: boolean };
    };
    const out = await c.run(req, strict);
    expect(out.value).toEqual({ ok: true });
    expect(out.meta.usage.totalTokens).toBe(30);
    expect(calls).toHaveLength(2);
    const msgs = calls[1]!.body.messages;
    expect(msgs.at(-2)).toEqual({ role: 'assistant', content: 'not json at all' });
    expect(msgs.at(-1).content).toContain('could not be used');
    expect(msgs.at(-1).content).toContain('JSON');
  });

  it('moves to the next provider when the repair retry also fails', async () => {
    const { fn, calls } = mockFetch((call) => json(200, openAiBody(call.url.includes(GROQ) ? 'garbage' : '{"ok":true}')));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1,k2', MISTRAL_API_KEYS: 'm1' }, fetch: fn });
    const out = await c.run(req, (t) => JSON.parse(t));
    expect(out.meta.provider).toBe('mistral');
    expect(out.meta.fallbackFrom).toEqual([{ provider: 'groq', reason: 'invalid output' }]);
    expect(calls.filter((x) => x.url.includes(GROQ))).toHaveLength(2);
  });

  it('does not cool a key because of invalid output', async () => {
    let groqCalls = 0;
    const { fn } = mockFetch((call) => {
      if (call.url.includes(GROQ)) groqCalls++;
      return json(200, openAiBody(call.url.includes(GROQ) && groqCalls <= 2 ? 'garbage' : '{"ok":true}'));
    });
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: fn });
    await c.run(req, (t) => JSON.parse(t));
    const out = await c.run(req, (t) => JSON.parse(t));
    expect(out.meta.provider).toBe('groq');
  });

  it('throws with every failure listed when all providers fail', async () => {
    const { fn } = mockFetch((call) => (call.url.includes(GROQ) ? json(500) : json(403)));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: fn });
    const err = await c.run(req, parseObj).catch((e) => e);
    expect(err).toBeInstanceOf(AllProvidersFailedError);
    expect((err as AllProvidersFailedError).fallbackFrom).toEqual([
      { provider: 'groq', reason: 'http 500' },
      { provider: 'mistral', reason: 'http 403' },
    ]);
  });

  it('reports cooling providers instead of calling them', async () => {
    const clk = clock();
    const { fn, calls } = mockFetch(() => json(429));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1' }, fetch: fn, now: clk.now });
    await c.run(req, parseObj).catch(() => undefined);
    calls.length = 0;
    const err = (await c.run(req, parseObj).catch((e) => e)) as AllProvidersFailedError;
    expect(calls).toHaveLength(0);
    expect(err.fallbackFrom).toEqual([{ provider: 'groq', reason: 'cooling down' }]);
  });

  it('fails fast with an empty provider list', async () => {
    const { fn } = mockFetch(() => json(200));
    const c = createCascade({ env: {}, fetch: fn });
    await expect(c.run(req, parseObj)).rejects.toBeInstanceOf(AllProvidersFailedError);
  });

  it('treats an empty completion as a failure', async () => {
    const { fn } = mockFetch((call) => (call.url.includes(GROQ) ? json(200, openAiBody('  ')) : json(200, openAiBody('{"ok":true}'))));
    const c = createCascade({ env: { GROQ_API_KEYS: 'k1', MISTRAL_API_KEYS: 'm1' }, fetch: fn });
    const out = await c.run(req, parseObj);
    expect(out.meta.fallbackFrom[0]).toEqual({ provider: 'groq', reason: 'empty response' });
  });

  it('stops trying once the overall deadline is spent', async () => {
    const clk = clock();
    const { fn, calls } = mockFetch(() => {
      clk.advance(10_000);
      return json(500);
    });
    const c = createCascade({
      env: { GROQ_API_KEYS: 'a', GOOGLE_AI_KEYS: 'b', MISTRAL_API_KEYS: 'c', NVIDIA_NIM_API_KEYS: 'd' },
      fetch: fn,
      now: clk.now,
      deadlineMs: 25_000,
    });
    await expect(c.run(req, parseObj)).rejects.toBeInstanceOf(AllProvidersFailedError);
    expect(calls.length).toBe(3);
  });
});

describe('adapters', () => {
  it('sends cohere v2 chat and reads its usage shape', async () => {
    const { fn, calls } = mockFetch(() => json(200, { message: { content: [{ type: 'text', text: '{"ok":true}' }] }, usage: { tokens: { input_tokens: 8, output_tokens: 2 } } }));
    const c = createCascade({ env: { PROVIDER_ORDER: 'cohere', COHERE_API_KEYS: 'c1' }, fetch: fn });
    const out = await c.run(req, parseObj);
    expect(calls[0]!.url).toBe('https://api.cohere.com/v2/chat');
    expect(out.meta.usage).toEqual({ inputTokens: 8, outputTokens: 2, totalTokens: 10 });
  });

  it('builds the cloudflare account URL', async () => {
    const id = 'ab'.repeat(16);
    const { fn, calls } = mockFetch(() => json(200, openAiBody('{"ok":true}')));
    const c = createCascade({ env: { PROVIDER_ORDER: 'cloudflare', CLOUDFLARE_API_TOKENS: 't1', CLOUDFLARE_ACCOUNT_ID: id }, fetch: fn });
    await c.run(req, parseObj);
    expect(calls[0]!.url).toBe(`https://api.cloudflare.com/client/v4/accounts/${id}/ai/v1/chat/completions`);
  });

  it('does not send response_format to providers that reject it', async () => {
    const { fn, calls } = mockFetch(() => json(200, openAiBody('{"ok":true}')));
    const c = createCascade({ env: { PROVIDER_ORDER: 'openrouter', OPENROUTER_API_KEYS: 'o1' }, fetch: fn });
    await c.run(req, parseObj);
    expect(calls[0]!.body.response_format).toBeUndefined();
  });

  it('never puts key material in failure reasons', async () => {
    const { fn } = mockFetch(() => json(401, { error: 'bad key sk-secret-value' }));
    const c = createCascade({ env: { GROQ_API_KEYS: 'sk-secret-value' }, fetch: fn });
    const err = (await c.run(req, parseObj).catch((e) => e)) as AllProvidersFailedError;
    expect(JSON.stringify(err.fallbackFrom)).not.toContain('secret');
  });
});
