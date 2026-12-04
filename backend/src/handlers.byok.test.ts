import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OUTLINE_BEATS, PHOTO, directionJson, fakeCatalog, fakeMedia, outlineJson } from './director/testing';
import { BYOK_CAUSE_TEXT, BYOK_PROVIDERS, BYOK_PROVIDER_IDS, type ByokCause } from './lib/byok';
import { createDeps, type Deps } from './lib/deps';
import type { ApiEvent } from './lib/http';
import { memoryCounter } from './lib/rate-limit';
import { memorySessionStore } from './lib/session-store';
import { dispatch } from './routes';
import { createGuardedFetch, type Transport } from './providers/ssrf-guard';

function event(path: string, body: unknown, auth: 'user' | 'guest' = 'user'): ApiEvent {
  const authorizer = auth === 'user' ? { jwt: { claims: { sub: 'u-1' }, scopes: [] } } : { iam: { cognitoIdentity: { identityId: 'us-east-1:g-1' } } };
  return {
    version: '2.0', routeKey: `POST ${path}`, rawPath: path, rawQueryString: '',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    isBase64Encoded: false,
    requestContext: { http: { method: 'POST', path, sourceIp: '203.0.113.9', protocol: 'HTTP/1.1', userAgent: 't' }, authorizer } as any,
  } as ApiEvent;
}

const KEY = 'k-test-7f3a9c1d5e2b4a68';
const chatReply = JSON.stringify({ text: 'Hello there, nice to meet you.', suggestions: ['Tell me more'] });
const openAiAnswer = (content: string, model = 'm-1') => ({ model, choices: [{ message: { content } }], usage: { prompt_tokens: 5, completion_tokens: 6, total_tokens: 11 } });

interface Seen { url: string; headers: Record<string, string>; body: any }
type Responder = (seen: Seen, n: number) => { status?: number; json?: unknown } | Error;

function setup(respond: Responder, over: Partial<Deps> = {}, env: Record<string, string> = {}) {
  const seen: Seen[] = [];
  const hosts: string[] = [];
  const shared = vi.fn(async () => { throw new Error('the shared cascade must not be used'); });
  const userFetch: Deps['userFetch'] = (host) => {
    hosts.push(host);
    return async (input, init) => {
      const s: Seen = { url: String(input), headers: Object.fromEntries(new Headers(init?.headers)), body: JSON.parse(String(init?.body ?? 'null')) };
      seen.push(s);
      const r = respond(s, seen.length);
      if (r instanceof Error) throw r;
      return new Response(JSON.stringify(r.json ?? {}), { status: r.status ?? 200 });
    };
  };
  const { media } = fakeMedia(PHOTO);
  const deps = createDeps({ NODE_ENV: 'development', ...env }, { counter: memoryCounter(), sessions: memorySessionStore(), cascade: shared as any, userFetch, media, catalog: fakeCatalog(), ...over });
  return { deps, seen, hosts, shared };
}

const call = (deps: Deps, e: ApiEvent) => dispatch(() => deps, e);
const parse = (r: { body?: string }) => JSON.parse(r.body ?? 'null');
const chatBody = (userLlm: unknown) => ({ message: 'hi there', userLlm });

let logs: string[] = [];
function captureLogs() {
  logs = [];
  vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(' ')));
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(' ')));
  vi.spyOn(console, 'warn').mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(' ')));
}
afterEach(() => vi.restoreAllMocks());

describe('a request with the student key (BY-5)', () => {
  it('uses only that provider and never the shared cascade, and marks the answer as using the key (BY-7)', async () => {
    const { deps, seen, hosts, shared } = setup(() => ({ json: openAiAnswer(chatReply, 'llama-x') }));
    const r = await call(deps, event('/api/chat', chatBody({ provider: 'groq', apiKey: KEY, model: 'llama-x' })));
    expect(r.statusCode).toBe(200);
    expect(parse(r).meta).toMatchObject({ provider: 'groq', model: 'llama-x', byok: true, fallbackFrom: [] });
    expect(shared).not.toHaveBeenCalled();
    expect(hosts).toEqual(['api.groq.com']);
    expect(seen[0]!.url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(seen[0]!.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(seen[0]!.body.model).toBe('llama-x');
  });

  it('does not mark a shared answer', async () => {
    const shared = { providers: () => [], run: async () => ({ value: { text: 'hi', suggestions: [] }, meta: { provider: 'groq', model: 'm', latencyMs: 1, totalMs: 1, usage: {}, fallbackFrom: [] } }) };
    const { deps } = setup(() => new Error('unused'), { cascade: async () => shared as any });
    const r = await call(deps, event('/api/chat', { message: 'hi' }));
    expect(parse(r).meta.byok).toBeUndefined();
  });

  it('uses the default model of the provider when none is given', async () => {
    const { deps, seen } = setup(() => ({ json: openAiAnswer(chatReply) }));
    await call(deps, event('/api/chat', chatBody({ provider: 'openai', apiKey: KEY })));
    expect(seen[0]!.body.model).toBe(BYOK_PROVIDERS.openai.defaultModel);
  });

  it('serves a lesson with the key on the guest path too', async () => {
    const lesson = { title: 'Water', summary: 's', beats: Array.from({ length: 4 }, (_, i) => ({ title: `b${i}`, narration: 'Water moves around the planet in a loop. It rises and falls again.', slide: { layout: 'bullets', title: 't', bullets: ['a'] }, teacher: {} })) };
    const { deps } = setup(() => ({ json: openAiAnswer(JSON.stringify(lesson)) }));
    const l = await call(deps, event('/guest/api/lesson', { topic: 'water', userLlm: { provider: 'mistral', apiKey: KEY } }, 'guest'));
    expect(l.statusCode).toBe(200);
    expect(parse(l).meta).toMatchObject({ byok: true, provider: 'mistral' });
    expect(parse(l).lesson.beats).toHaveLength(4);
  });

  it('answers a directed doubt with the key', async () => {
    const { deps, seen } = setup(() => ({ json: openAiAnswer(JSON.stringify({ lines: [{ text: 'Because the engine keeps pushing.' }] })) }));
    const body = { question: 'why', topic: 'rockets', beat: { index: 0, title: 't', narration: 'n' }, mode: 'direction', userLlm: { provider: 'xai', apiKey: KEY } };
    const r = await call(deps, event('/api/doubt', body));
    expect(r.statusCode).toBe(200);
    expect(parse(r).meta).toMatchObject({ byok: true, provider: 'xai' });
    expect(seen).toHaveLength(1);
  });

  it('ignores a base URL sent with a known provider (SEC-703)', async () => {
    const { deps, seen, hosts } = setup(() => ({ json: openAiAnswer(chatReply) }));
    const r = await call(deps, event('/api/chat', chatBody({ provider: 'groq', apiKey: KEY, baseUrl: 'https://evil.example.org/v1' })));
    expect(r.statusCode).toBe(200);
    expect(hosts).toEqual(['api.groq.com']);
    expect(seen[0]!.url.startsWith('https://api.groq.com/')).toBe(true);
  });

  it('builds the endpoint of every listed provider from the table, on its own host', async () => {
    for (const id of BYOK_PROVIDER_IDS) {
      const info = BYOK_PROVIDERS[id];
      const userLlm = { provider: id, apiKey: KEY, model: 'm-1', ...(id === 'custom' ? { baseUrl: 'https://llm.example.org/v1' } : {}), ...(info.needsAccountId ? { accountId: 'a'.repeat(32) } : {}) };
      const { deps, seen, hosts } = setup(() => ({ json: info.api === 'anthropic' ? { content: [{ type: 'text', text: chatReply }], model: 'm-1', usage: { input_tokens: 1, output_tokens: 2 } } : info.api === 'google' ? { candidates: [{ content: { parts: [{ text: chatReply }] } }] } : openAiAnswer(chatReply) }));
      const r = await call(deps, event('/api/chat', chatBody(userLlm)));
      expect(r.statusCode, id).toBe(200);
      expect(hosts, id).toEqual([id === 'custom' ? 'llm.example.org' : info.host]);
      expect(new URL(seen[0]!.url).host, id).toBe(hosts[0]);
    }
  });

  it('sends Anthropic its native request shape (BY-10)', async () => {
    const { deps, seen } = setup(() => ({ json: { content: [{ type: 'text', text: chatReply }], model: 'claude-x', usage: { input_tokens: 3, output_tokens: 4 } } }));
    const r = await call(deps, event('/api/chat', chatBody({ provider: 'anthropic', apiKey: KEY })));
    expect(r.statusCode).toBe(200);
    expect(parse(r).meta).toMatchObject({ provider: 'anthropic', model: 'claude-x', usage: { totalTokens: 7 } });
    expect(seen[0]!.url).toBe('https://api.anthropic.com/v1/messages');
    expect(seen[0]!.headers['x-api-key']).toBe(KEY);
    expect(seen[0]!.headers['anthropic-version']).toBe('2023-06-01');
    expect(seen[0]!.headers.authorization).toBeUndefined();
    expect(seen[0]!.body).toMatchObject({ system: expect.any(String), messages: [{ role: 'user' }], max_tokens: expect.any(Number) });
  });

  it('sends Google its native request shape with the key in a header, not the URL (BY-10)', async () => {
    const { deps, seen } = setup(() => ({ json: { candidates: [{ content: { parts: [{ text: chatReply }] } }], usageMetadata: { totalTokenCount: 9 } } }));
    const r = await call(deps, event('/api/chat', chatBody({ provider: 'google', apiKey: KEY, model: 'gemini-x-flash' })));
    expect(r.statusCode).toBe(200);
    expect(seen[0]!.url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-x-flash:generateContent');
    expect(seen[0]!.url).not.toContain(KEY);
    expect(seen[0]!.headers['x-goog-api-key']).toBe(KEY);
    expect(seen[0]!.body.contents[0].parts[0].text).toBeTruthy();
    expect(seen[0]!.body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
  });

  it('does not turn thinking off for a Google model that cannot', async () => {
    const { deps, seen } = setup(() => ({ json: { candidates: [{ content: { parts: [{ text: chatReply }] } }] } }));
    await call(deps, event('/api/chat', chatBody({ provider: 'google', apiKey: KEY, model: 'gemini-x-pro' })));
    expect(seen[0]!.body.generationConfig.thinkingConfig).toBeUndefined();
  });

  it('uses max_completion_tokens for OpenAI reasoning models and the custom path as given', async () => {
    const a = setup(() => ({ json: openAiAnswer(chatReply) }));
    await call(a.deps, event('/api/chat', chatBody({ provider: 'openai', apiKey: KEY, model: 'gpt-5-mini' })));
    expect(a.seen[0]!.body.max_completion_tokens).toBeGreaterThan(0);
    expect(a.seen[0]!.body.max_tokens).toBeUndefined();
    expect(a.seen[0]!.body.temperature).toBeUndefined();
    const b = setup(() => ({ json: openAiAnswer(chatReply) }));
    await call(b.deps, event('/api/chat', chatBody({ provider: 'custom', apiKey: KEY, model: 'x', baseUrl: 'https://llm.example.org/api/v2/' })));
    expect(b.seen[0]!.url).toBe('https://llm.example.org/api/v2/chat/completions');
  });
});

describe('when the student key fails (BY-6, SEC-705)', () => {
  const cases: [number, ByokCause][] = [[401, 'invalid_key'], [403, 'no_access'], [404, 'model_not_found'], [402, 'quota'], [429, 'rate_limited'], [400, 'rejected'], [422, 'rejected'], [500, 'provider_error'], [503, 'provider_error']];
  it.each(cases)('answers %i as %s with a fixed message, no shared fallback and no provider text', async (status, cause) => {
    const { deps, shared } = setup(() => ({ status, json: { error: { message: `secret provider text ${KEY}` } } }));
    const r = await call(deps, event('/api/chat', chatBody({ provider: 'groq', apiKey: KEY })));
    expect(r.statusCode).toBe(502);
    const out = parse(r);
    expect(out).toMatchObject({ error: 'user_key_failed', cause, provider: 'groq', message: BYOK_CAUSE_TEXT[cause] });
    expect(r.body).not.toContain('secret provider text');
    expect(r.body).not.toContain(KEY);
    expect(shared).not.toHaveBeenCalled();
  });

  it('reports a network failure and a slow provider', async () => {
    const down = setup(() => new TypeError(`connect failed for ${KEY}`));
    expect(parse(await call(down.deps, event('/api/chat', chatBody({ provider: 'groq', apiKey: KEY })))).cause).toBe('unreachable');
    const bad = setup(() => ({ json: { choices: [] } }));
    expect(parse(await call(bad.deps, event('/api/chat', chatBody({ provider: 'groq', apiKey: KEY })))).cause).toBe('bad_response');
  });

  it('does not retry or move on to another provider after a 401', async () => {
    const { deps, seen } = setup(() => ({ status: 401 }));
    await call(deps, event('/api/chat', chatBody({ provider: 'groq', apiKey: KEY })));
    expect(seen).toHaveLength(1);
  });

  it('refuses a body whose key or custom address is not valid, before any provider call', async () => {
    const { deps, seen } = setup(() => ({ json: openAiAnswer(chatReply) }));
    for (const userLlm of [
      { provider: 'groq', apiKey: 'short' },
      { provider: 'groq', apiKey: 'has a space inside the key' },
      { provider: 'groq', apiKey: 'line\r\nbreak-injection-key' },
      { provider: 'nope', apiKey: KEY },
      { provider: 'custom', apiKey: KEY, model: 'm' },
      { provider: 'custom', apiKey: KEY, model: 'm', baseUrl: 'http://llm.example.org/v1' },
      { provider: 'custom', apiKey: KEY, model: 'm', baseUrl: 'https://169.254.169.254/latest' },
      { provider: 'custom', apiKey: KEY, model: 'm', baseUrl: 'https://2852039166/latest' },
      { provider: 'custom', apiKey: KEY, model: 'm', baseUrl: 'https://llm.example.org:8443/v1' },
      { provider: 'custom', apiKey: KEY, baseUrl: 'https://llm.example.org/v1' },
      { provider: 'cloudflare', apiKey: KEY },
      { provider: 'cloudflare', apiKey: KEY, accountId: '../../x' },
    ]) {
      const r = await call(deps, event('/api/chat', chatBody(userLlm)));
      expect(r.statusCode, JSON.stringify(userLlm)).toBe(400);
      expect(r.body).not.toContain(KEY);
    }
    expect(seen).toHaveLength(0);
  });

  it('refuses a custom name that resolves to the metadata address, through the real guard (SEC-702)', async () => {
    const transport = vi.fn<Transport>(async () => ({ status: 200, headers: {}, body: new Uint8Array() }));
    const lookup = vi.fn(async () => [{ address: '169.254.169.254', family: 4 as const }]);
    const { deps } = setup(() => new Error('unused'), { userFetch: (host) => createGuardedFetch({ lookup, transport, allowedHosts: [host] }) });
    const r = await call(deps, event('/api/chat', chatBody({ provider: 'custom', apiKey: KEY, model: 'm', baseUrl: 'https://169-254-169-254.nip.io/v1' })));
    expect(r.statusCode).toBe(502);
    expect(parse(r)).toMatchObject({ error: 'user_key_failed', cause: 'blocked_url' });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(transport).not.toHaveBeenCalled();
  });

  it('refuses a provider that answers with a redirect to the metadata address', async () => {
    const transport = vi.fn<Transport>(async () => ({ status: 302, headers: { location: 'http://169.254.169.254/' }, body: new Uint8Array() }));
    const { deps } = setup(() => new Error('unused'), { userFetch: (host) => createGuardedFetch({ lookup: async () => [{ address: '93.184.216.34', family: 4 }], transport, allowedHosts: [host] }) });
    const r = await call(deps, event('/api/chat', chatBody({ provider: 'custom', apiKey: KEY, model: 'm', baseUrl: 'https://llm.example.org/v1' })));
    expect(r.statusCode).toBe(502);
    expect(transport).toHaveBeenCalledTimes(1);
  });
});

describe('same limits and same auth as any caller (SEM-701, SEC-704)', () => {
  it('counts the request against the normal scope and limit', async () => {
    const { deps } = setup(() => ({ json: openAiAnswer(chatReply) }), {}, { RATE_USER_PER_MIN: '2', RATE_IP_PER_MIN: '100' });
    const codes: number[] = [];
    for (let i = 0; i < 3; i++) codes.push((await call(deps, event('/api/chat', chatBody({ provider: 'groq', apiKey: KEY })))).statusCode ?? 0);
    expect(codes).toEqual([200, 200, 429]);
  });

  it('answers 401 without a verified identity and runs nothing', async () => {
    const { deps, seen } = setup(() => ({ json: openAiAnswer(chatReply) }));
    const e = event('/api/chat', chatBody({ provider: 'groq', apiKey: KEY }));
    (e.requestContext as any).authorizer = undefined;
    expect((await call(deps, e)).statusCode).toBe(401);
    expect(seen).toHaveLength(0);
  });
});

describe('the director with the student key', () => {
  const outlineBody = (u: unknown) => ({ topic: 'how rockets work', userLlm: u });
  const kind = (s: Seen) => (s.body.messages[0].content.startsWith('You plan') ? 'planner' : s.body.messages[0].content.startsWith('You choose') ? 'finder' : s.body.messages[0].content.startsWith('You write and direct') ? 'beat' : 'doubt');

  it('runs the planner and the beat agents on one model with the same key, and nothing on the shared cascade', async () => {
    const { deps, seen, shared } = setup((s) => ({ json: openAiAnswer(kind(s) === 'planner' ? outlineJson(OUTLINE_BEATS) : kind(s) === 'finder' ? JSON.stringify({ objectId: 'rocket', reason: 'x' }) : directionJson(), 'my-model') }));
    const u = { provider: 'groq', apiKey: KEY, model: 'my-model' };
    const o = await call(deps, event('/api/lesson/outline', outlineBody(u)));
    expect(o.statusCode).toBe(200);
    expect(parse(o).meta).toMatchObject({ byok: true, usedRules: false });
    const b = await call(deps, event('/api/lesson/beat', { topic: 'how rockets work', outline: parse(o).outline, index: 0, userLlm: u }));
    expect(b.statusCode).toBe(200);
    const meta = parse(b).meta;
    expect(meta.byok).toBe(true);
    expect(meta.agents.every((a: any) => a.source !== 'model' || a.model === 'my-model')).toBe(true);
    expect(seen.every((s) => s.body.model === 'my-model' && s.headers.authorization === `Bearer ${KEY}`)).toBe(true);
    expect(shared).not.toHaveBeenCalled();
  });

  it('stops with the key error instead of writing a template outline when the key is refused', async () => {
    const { deps } = setup(() => ({ status: 401 }));
    const r = await call(deps, event('/api/lesson/outline', outlineBody({ provider: 'groq', apiKey: KEY })));
    expect(r.statusCode).toBe(502);
    expect(parse(r)).toMatchObject({ error: 'user_key_failed', cause: 'invalid_key' });
  });

  it('stops a beat when the key is refused, and a doubt too', async () => {
    const { deps } = setup(() => ({ status: 403 }));
    const outline = JSON.parse(outlineJson(OUTLINE_BEATS));
    const b = await call(deps, event('/api/lesson/beat', { topic: 't', outline, index: 0, userLlm: { provider: 'groq', apiKey: KEY } }));
    expect(parse(b)).toMatchObject({ error: 'user_key_failed', cause: 'no_access' });
    const d = await call(deps, event('/api/doubt', { question: 'why', topic: 't', beat: { index: 0, title: 't', narration: 'n' }, mode: 'direction', userLlm: { provider: 'groq', apiKey: KEY } }));
    expect(parse(d)).toMatchObject({ error: 'user_key_failed', cause: 'no_access' });
  });

  it('still falls back to rules when the provider only had a bad moment', async () => {
    const { deps } = setup(() => ({ status: 503 }));
    const r = await call(deps, event('/api/lesson/outline', outlineBody({ provider: 'groq', apiKey: KEY })));
    expect(r.statusCode).toBe(200);
    expect(parse(r).meta).toMatchObject({ usedRules: true });
  });
});

describe('POST /api/byok/test (BY-3)', () => {
  it('answers ok with the provider and model, from one tiny request', async () => {
    const { deps, seen } = setup(() => ({ json: openAiAnswer('ok', 'real-model') }));
    const r = await call(deps, event('/api/byok/test', { userLlm: { provider: 'groq', apiKey: KEY } }));
    expect(r.statusCode).toBe(200);
    expect(parse(r)).toMatchObject({ ok: true, provider: 'groq', model: 'real-model' });
    expect(seen).toHaveLength(1);
    expect(seen[0]!.body.max_tokens).toBeLessThanOrEqual(256);
  });

  it.each(cases())('reports %i as %s in words, and never shows the key', async (status, cause) => {
    const { deps } = setup(() => ({ status, json: { error: KEY } }));
    const r = await call(deps, event('/api/byok/test', { userLlm: { provider: 'openai', apiKey: KEY } }));
    expect(r.statusCode).toBe(200);
    expect(parse(r)).toEqual({ ok: false, cause, message: BYOK_CAUSE_TEXT[cause] });
    expect(r.body).not.toContain(KEY);
  });

  it('is available to guests under the same limits and rejects a missing key with 400', async () => {
    const { deps } = setup(() => ({ json: openAiAnswer('ok') }));
    expect((await call(deps, event('/guest/api/byok/test', { userLlm: { provider: 'groq', apiKey: KEY } }, 'guest'))).statusCode).toBe(200);
    expect((await call(deps, event('/api/byok/test', {}))).statusCode).toBe(400);
  });
});

function cases(): [number, ByokCause][] {
  return [[401, 'invalid_key'], [403, 'no_access'], [404, 'model_not_found'], [429, 'rate_limited'], [500, 'provider_error']];
}

describe('the key never appears in any output (INV-BY-2, SEC-701)', () => {
  const keyArb = fc.stringMatching(/^[\x21-\x7e]{8,60}$/);
  const routes: [string, (k: string) => unknown][] = [
    ['/api/chat', (k) => chatBody({ provider: 'groq', apiKey: k })],
    ['/api/byok/test', (k) => ({ userLlm: { provider: 'groq', apiKey: k } })],
    ['/api/lesson/outline', (k) => outlineBodyFor(k)],
  ];
  function outlineBodyFor(k: string) { return { topic: 'rockets', userLlm: { provider: 'groq', apiKey: k } }; }

  it('holds for any key on success, provider errors, thrown errors and a model that repeats the key', async () => {
    await fc.assert(
      fc.asyncProperty(keyArb, fc.constantFrom(...routes), fc.constantFrom('ok', 'echo', 'echo-model', 401, 429, 500, 'throw', 'html'), async (key, [path, body], mode) => {
        captureLogs();
        const answer = (): ReturnType<Responder> => {
          if (mode === 'ok') return { json: openAiAnswer(chatReply) };
          if (mode === 'echo') return { json: openAiAnswer(JSON.stringify({ text: `Your key is ${key}`, suggestions: [key], title: key }), `m-${key}`) };
          if (mode === 'echo-model') return { json: openAiAnswer(chatReply, key) };
          if (mode === 'throw') return new Error(`socket hang up ${key} ${encodeURIComponent(key)}`);
          if (mode === 'html') return { json: openAiAnswer(`<b>${key}</b>`) };
          return { status: Number(mode), json: { error: { message: `bad key ${key}` } } };
        };
        const { deps } = setup(answer);
        const r = await call(deps, event(path, body(key)));
        const everything = [r.body ?? '', JSON.stringify(r.headers ?? {}), ...logs].join('\n');
        // 400 means the generated key failed validation. The body must not echo it either.
        expect(everything.includes(key), `${path} ${mode}`).toBe(false);
        vi.restoreAllMocks();
      }),
      { numRuns: 200 },
    );
  });

  it('keeps the key out of the log when the cascade fails in the middle of a request', async () => {
    captureLogs();
    const { deps } = setup(() => new Error(`boom ${KEY}`));
    await call(deps, event('/api/chat', chatBody({ provider: 'groq', apiKey: KEY })));
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.join('\n')).not.toContain(KEY);
  });
});
