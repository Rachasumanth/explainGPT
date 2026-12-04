import { describe, expect, it, vi } from 'vitest';
import { createLocalAuth } from './auth';
import { createAiClient, type ByokSource } from './client';
import { runKeyTest } from './byok-test';
import { BYOK_CAUSE_TEXT } from '../../../backend/src/lib/byok';
import { outlineResponse, WATER_OUTLINE } from '../director/fixtures';

const KEY = 'gsk_abcdefghijklmnopqrstuvwxyz0123';
const llm = { provider: 'groq' as const, apiKey: KEY, model: 'm-1' };
const meta = { provider: 'groq', model: 'm', latencyMs: 8, totalMs: 9, usage: {}, fallbackFrom: [], byok: true };

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function make(fetchFn: unknown, byok?: ByokSource) {
  return createAiClient({ apiBase: 'https://api.example', auth: createLocalAuth(), fetch: fetchFn as typeof fetch, byok });
}
const sent = (f: ReturnType<typeof vi.fn>, i = 0) => JSON.parse((f.mock.calls[i] as [string, RequestInit])[1].body as string);

describe('ai client with the student key (BY-5, BY-9)', () => {
  it('adds the key to lesson, outline, beat, doubt and chat bodies', async () => {
    const f = vi.fn(async (url: string) => {
      if (url.endsWith('/outline')) return reply(200, outlineResponse());
      return reply(200, { reply: { text: 'hi', suggestions: [] }, meta });
    });
    const c = make(f, { active: () => llm });
    await c.outline('water');
    await c.chat({ message: 'hi' });
    await c.lesson('water').catch(() => undefined);
    await c.beat({ topic: 'water', outline: WATER_OUTLINE, index: 0 });
    await c.doubt({ question: 'why', topic: 'water', beat: { index: 0, title: 't', narration: 'n' } });
    expect(f.mock.calls).toHaveLength(5);
    for (let i = 0; i < 5; i++) expect(sent(f, i).userLlm).toEqual(llm);
  });

  it('sends no key when none is saved, and reads the key anew for each call', async () => {
    let current: typeof llm | undefined;
    const f = vi.fn(async () => reply(200, { reply: { text: 'hi', suggestions: [] }, meta }));
    const c = make(f, { active: () => current });
    await c.chat({ message: 'one' });
    current = llm;
    await c.chat({ message: 'two' });
    current = undefined;
    await c.chat({ message: 'three' });
    expect(sent(f, 0).userLlm).toBeUndefined();
    expect(sent(f, 1).userLlm).toEqual(llm);
    expect(sent(f, 2).userLlm).toBeUndefined();
  });

  it('never sends the key to the sessions routes', async () => {
    const f = vi.fn(async () => reply(200, {}));
    const c = make(f, { active: () => llm });
    await c.putSession('abc', { topic: 't', turns: [] });
    await c.getSession('abc');
    for (const call of f.mock.calls as unknown as [string, RequestInit][]) expect(String(call[1].body ?? '')).not.toContain(KEY);
  });

  it('keeps the key out of the URL and of every header', async () => {
    const f = vi.fn(async () => reply(200, { reply: { text: 'hi', suggestions: [] }, meta }));
    await make(f, { active: () => llm }).chat({ message: 'hi' });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain(KEY);
    expect(JSON.stringify(init.headers)).not.toContain(KEY);
  });

  it('turns a user_key_failed answer into a failure with the cause, and reports it', async () => {
    const f = vi.fn(async () => reply(502, { error: 'user_key_failed', message: BYOK_CAUSE_TEXT.invalid_key, cause: 'invalid_key', provider: 'groq' }));
    const onKeyResult = vi.fn();
    const r = await make(f, { active: () => llm, onKeyResult }).chat({ message: 'hi' });
    expect(r).toMatchObject({ ok: false, error: { kind: 'user_key', cause: 'invalid_key', provider: 'groq' } });
    expect(onKeyResult).toHaveBeenCalledWith({ cause: 'invalid_key', provider: 'groq' });
  });

  it('reports a good answer so the notice goes away, and stays quiet for shared requests', async () => {
    const f = vi.fn(async () => reply(200, { reply: { text: 'hi', suggestions: [] }, meta }));
    const onKeyResult = vi.fn();
    await make(f, { active: () => llm, onKeyResult }).chat({ message: 'hi' });
    expect(onKeyResult).toHaveBeenCalledWith(undefined);
    onKeyResult.mockClear();
    await make(f, { active: () => undefined, onKeyResult }).chat({ message: 'hi' });
    expect(onKeyResult).not.toHaveBeenCalled();
  });

  it('does not treat an unknown cause as a key failure', async () => {
    const f = vi.fn(async () => reply(502, { error: 'user_key_failed', cause: 'something_else' }));
    const r = await make(f, { active: () => llm }).chat({ message: 'hi' });
    expect(r).toMatchObject({ ok: false, error: { kind: 'http' } });
  });

  it('keeps the shared failure kind for the shared service', async () => {
    const f = vi.fn(async () => reply(502, { error: 'all_providers_failed', fallbackFrom: [{ provider: 'groq', reason: 'http 500' }] }));
    const r = await make(f).chat({ message: 'hi' });
    expect(r).toMatchObject({ ok: false, error: { kind: 'all_providers_failed' } });
  });
});

describe('key test (BY-3)', () => {
  it('posts the typed key to /api/byok/test and returns the model on success', async () => {
    const f = vi.fn(async () => reply(200, { ok: true, provider: 'groq', model: 'real', latencyMs: 12 }));
    const out = await runKeyTest(make(f), llm);
    expect(out).toEqual({ ok: true, provider: 'groq', model: 'real', latencyMs: 12 });
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe('https://api.example/api/byok/test');
    expect(sent(f).userLlm).toEqual(llm);
  });

  it.each([['invalid_key'], ['no_access'], ['rate_limited'], ['unreachable'], ['model_not_found']] as const)('shows our own sentence for %s', async (cause) => {
    const f = vi.fn(async () => reply(200, { ok: false, cause, message: BYOK_CAUSE_TEXT[cause] }));
    expect(await runKeyTest(make(f), llm)).toEqual({ ok: false, message: BYOK_CAUSE_TEXT[cause] });
  });

  it('says when it is our server that failed, and never echoes the key', async () => {
    const down = await runKeyTest(make(vi.fn(async () => { throw new TypeError(`fetch failed ${KEY}`); })), llm);
    expect(down).toMatchObject({ ok: false });
    expect(JSON.stringify(down)).not.toContain(KEY);
    const limited = await runKeyTest(make(vi.fn(async () => reply(429, { error: 'rate_limited' }))), llm);
    expect(limited).toMatchObject({ ok: false, message: expect.stringContaining('Too many') });
    const bad = await runKeyTest(make(vi.fn(async () => reply(400, { error: 'invalid_request', issues: [{ path: 'userLlm.apiKey', message: 'x' }] }))), llm);
    expect(bad).toMatchObject({ ok: false });
  });
});
