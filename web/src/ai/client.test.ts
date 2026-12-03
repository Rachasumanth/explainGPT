import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLocalAuth, type Auth } from './auth';
import { createAiClient } from './client';
import { createSessionSync } from './sessions';
import { templateById } from '../lesson/templates';
import { beatResponse, CLOUD_IMAGE, FIXTURE_META, outlineResponse, WATER_OUTLINE } from '../director/fixtures';

const meta = { provider: 'groq', model: 'm', latencyMs: 800, totalMs: 900, usage: { totalTokens: 1200 }, fallbackFrom: [{ provider: 'google', reason: 'http 429' }] };
const lesson = templateById('gravity')!;

function reply(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

const doubtReq = { question: 'why?', topic: 'gravity', beat: { index: 0, title: 't', narration: 'n' } };

describe('ai client', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const make = (fetchFn: typeof fetch, extra: Partial<Parameters<typeof createAiClient>[0]> = {}) =>
    createAiClient({ apiBase: 'https://api.example', auth: createLocalAuth(), fetch: fetchFn, ...extra });

  it('posts the topic and returns a validated lesson with meta', async () => {
    const f = vi.fn(async () => reply(200, { lesson, meta }));
    const r = await make(f as unknown as typeof fetch).lesson('gravity', 'grade 6');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lesson.beats.length).toBe(lesson.beats.length);
    expect(r.meta.fallbackFrom).toHaveLength(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example/api/lesson');
    expect(JSON.parse(init.body as string)).toEqual({ topic: 'gravity', level: 'grade 6' });
    expect(init.credentials).toBe('omit');
  });

  it('calls the doubt route', async () => {
    const f = vi.fn(async () => reply(200, { answer: { answer: 'Because mass.', emotion: 'happy', gesture: 'explain' }, meta }));
    const r = await make(f as unknown as typeof fetch).doubt(doubtReq);
    expect(r.ok && r.answer.answer).toBe('Because mass.');
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe('https://api.example/api/doubt');
  });

  it('asks for the outline and validates it', async () => {
    const f = vi.fn(async () => reply(200, outlineResponse()));
    const r = await make(f as unknown as typeof fetch).outline('water cycle', 'grade 6');
    expect(r.ok && r.outline.beats).toHaveLength(WATER_OUTLINE.beats.length);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example/api/lesson/outline');
    expect(JSON.parse(init.body as string)).toEqual({ topic: 'water cycle', level: 'grade 6' });
  });

  it('asks for one beat with the outline and returns its direction, photo and meta', async () => {
    const f = vi.fn(async () => reply(200, beatResponse(2)));
    const r = await make(f as unknown as typeof fetch).beat({ topic: 'water cycle', outline: WATER_OUTLINE, index: 2 });
    expect(r.ok && r.direction.lines.length).toBeGreaterThan(0);
    expect(r.ok && r.image).toMatchObject({ author: 'Ada Lovelace', provider: 'unsplash' });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example/api/lesson/beat');
    expect(JSON.parse(init.body as string)).toMatchObject({ topic: 'water cycle', index: 2 });
  });

  it('drops a photo from a host that is not on the allow list but keeps the beat (SEC-602)', async () => {
    const evil = { ...beatResponse(2), image: { ...CLOUD_IMAGE, url: 'https://evil.example/x.jpg' } };
    const http = { ...beatResponse(2), image: { ...CLOUD_IMAGE, url: 'http://images.unsplash.com/x.jpg' } };
    for (const body of [evil, http]) {
      const r = await make((async () => reply(200, body)) as unknown as typeof fetch).beat({ topic: 't', outline: WATER_OUTLINE, index: 2 });
      expect(r.ok && r.image).toBeUndefined();
      expect(r.ok && r.direction.title).toBeTruthy();
    }
  });

  it('accepts a beat without a photo', async () => {
    const r = await make((async () => reply(200, beatResponse(0))) as unknown as typeof fetch).beat({ topic: 't', outline: WATER_OUTLINE, index: 0 });
    expect(r.ok && r.image).toBeUndefined();
  });

  it('rejects a beat answer with a direction that has no lines', async () => {
    const bad = { ...beatResponse(0), direction: { ...beatResponse(0).direction, lines: [] } };
    const r = await make((async () => reply(200, bad)) as unknown as typeof fetch).beat({ topic: 't', outline: WATER_OUTLINE, index: 0 });
    expect(!r.ok && r.error.kind).toBe('invalid_response');
  });

  it('asks the doubt route for a direction and flattens it for the lesson machine', async () => {
    const direction = { slide: { layout: 'bullets', title: 'Why', bullets: ['Warm air rises'] }, lines: [{ text: 'Warm air is lighter.', emotion: 'happy', gesture: 'explain' }, { text: 'So it rises.', emotion: 'curious', gesture: 'point_board' }] };
    const f = vi.fn(async () => reply(200, { direction, meta: FIXTURE_META }));
    const r = await make(f as unknown as typeof fetch).doubt({ ...doubtReq, objectId: 'water_cycle-showcase' });
    expect(r.ok && r.answer).toMatchObject({ answer: 'Warm air is lighter. So it rises.', emotion: 'happy', gesture: 'explain', followUpSlide: { title: 'Why' } });
    expect(r.ok && r.direction?.lines).toHaveLength(2);
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ mode: 'direction', objectId: 'water_cycle-showcase', question: 'why?' });
  });

  it('calls the chat route and validates the reply and its action', async () => {
    const f = vi.fn(async () => reply(200, { reply: { text: 'Hi!', action: { bodyQuery: 'wave', camera: 'face_closeup' }, suggestions: ['Tell me a joke'] }, meta }));
    const r = await make(f as unknown as typeof fetch).chat({ message: 'hello', target: 'part_lens' });
    expect(r.ok && r.reply).toMatchObject({ text: 'Hi!', action: { bodyQuery: 'wave', camera: 'face_closeup' }, suggestions: ['Tell me a joke'] });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example/api/chat');
    expect(JSON.parse(init.body as string)).toEqual({ message: 'hello', target: 'part_lens' });
  });

  it('strips an action the server should not have sent (SEC-202 at the browser boundary)', async () => {
    const f = vi.fn(async () => reply(200, { reply: { text: 'Hi there', action: { camera: 'inside_the_wall', lighting: 'strobe', emotion: 'angry', bodyQuery: 'x'.repeat(90) } }, meta }));
    const r = await make(f as unknown as typeof fetch).chat({ message: 'hello' });
    expect(r.ok && r.reply.action).toEqual({ bodyQuery: 'x'.repeat(60) });
  });

  it('reports a missing chat route as an http failure so the caller can answer locally', async () => {
    const f = vi.fn(async () => reply(404, { error: 'not_found', message: 'No such route.' }));
    const r = await make(f as unknown as typeof fetch).chat({ message: 'hello' });
    expect(r).toMatchObject({ ok: false, error: { kind: 'http', status: 404 } });
  });

  it('uses the url the auth layer chose (guest routes)', async () => {
    const auth: Auth = { ...createLocalAuth(), forRequest: async (r) => ({ url: `${r.apiBase}/guest${r.path}`, headers: { authorization: 'sig' } }) };
    const f = vi.fn(async () => reply(200, { lesson, meta }));
    await make(f as unknown as typeof fetch, { auth }).lesson('x');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example/guest/api/lesson');
    expect((init.headers as Record<string, string>).authorization).toBe('sig');
  });

  it('reports the backend cascade failure so the caller can use a template', async () => {
    const f = vi.fn(async () => reply(502, { error: 'all_providers_failed', message: 'none', fallbackFrom: [{ provider: 'groq', reason: 'timeout' }] }));
    const r = await make(f as unknown as typeof fetch).lesson('x');
    expect(r).toMatchObject({ ok: false, error: { kind: 'all_providers_failed', fallbackFrom: [{ provider: 'groq', reason: 'timeout' }] } });
  });

  it('maps 429 with retry-after and 401', async () => {
    const limited = await make((async () => reply(429, { error: 'rate_limited', message: 'slow down' }, { 'retry-after': '12' })) as unknown as typeof fetch).lesson('x');
    expect(limited).toMatchObject({ ok: false, error: { kind: 'rate_limited', retryAfterSec: 12 } });
    const denied = await make((async () => reply(401, { message: 'Unauthorized' })) as unknown as typeof fetch).lesson('x');
    expect(denied).toMatchObject({ ok: false, error: { kind: 'auth' } });
  });

  it('rejects an answer that does not match the schema', async () => {
    const r = await make((async () => reply(200, { lesson: { title: 'x', beats: [] }, meta })) as unknown as typeof fetch).lesson('x');
    expect(r).toMatchObject({ ok: false, error: { kind: 'invalid_response' } });
  });

  it('rejects an html body without throwing', async () => {
    const r = await make((async () => new Response('<html>', { status: 200 })) as unknown as typeof fetch).lesson('x');
    expect(r).toMatchObject({ ok: false, error: { kind: 'invalid_response' } });
  });

  it('times out after 12 seconds by default and aborts the request', async () => {
    let signal: AbortSignal | undefined;
    const f = vi.fn((_url: string, init: RequestInit) => {
      signal = init.signal as AbortSignal;
      return new Promise<Response>((_res, rej) => init.signal!.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))));
    });
    const p = make(f as unknown as typeof fetch).lesson('x');
    await vi.advanceTimersByTimeAsync(11_900);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(await p).toMatchObject({ ok: false, error: { kind: 'timeout' } });
    expect(signal?.aborted).toBe(true);
  });

  it('reports a timeout that fires while the body is still coming as a timeout', async () => {
    const f = vi.fn((_url: string, init: RequestInit) => {
      const body = new ReadableStream({
        start(controller) {
          init.signal!.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
        },
      });
      return Promise.resolve(new Response(body, { status: 200 }));
    });
    const p = make(f as unknown as typeof fetch).lesson('x');
    await vi.advanceTimersByTimeAsync(12_100);
    expect(await p).toMatchObject({ ok: false, error: { kind: 'timeout' } });
  });

  it('times out while waiting for credentials', async () => {
    const auth: Auth = { ...createLocalAuth(), forRequest: () => new Promise(() => undefined) };
    const f = vi.fn();
    const p = make(f as unknown as typeof fetch, { auth, timeoutMs: 1000 }).lesson('x');
    await vi.advanceTimersByTimeAsync(1100);
    expect(await p).toMatchObject({ ok: false, error: { kind: 'timeout' } });
    expect(f).not.toHaveBeenCalled();
  });

  it('reports credential failures as auth errors', async () => {
    const auth: Auth = { ...createLocalAuth(), forRequest: async () => { throw new Error('no creds'); } };
    const r = await make(vi.fn() as unknown as typeof fetch, { auth }).lesson('x');
    expect(r).toMatchObject({ ok: false, error: { kind: 'auth', message: 'no creds' } });
  });

  it('reports an unreachable api as a network error', async () => {
    const r = await make((async () => { throw new TypeError('Failed to fetch'); }) as unknown as typeof fetch).lesson('x');
    expect(r).toMatchObject({ ok: false, error: { kind: 'network' } });
  });
});

describe('session sync', () => {
  const body = { topic: 'gravity', turns: [] };

  it('saves to the api', async () => {
    const client = { putSession: vi.fn(async () => ({ ok: true as const })), getSession: vi.fn() };
    const s = createSessionSync(client, 'session-0001');
    expect(await s.save(body)).toBe('remote');
    expect(client.putSession).toHaveBeenCalledWith('session-0001', body);
  });

  it('keeps the latest body in memory when the api is unreachable and serves it back', async () => {
    const down = { ok: false as const, error: { kind: 'network' as const, message: 'x' } };
    const client = { putSession: vi.fn(async () => down), getSession: vi.fn(async () => down) };
    const s = createSessionSync(client, 'session-0001');
    expect(await s.save(body)).toBe('local');
    await s.save({ ...body, topic: 'sound' });
    expect(s.mode()).toBe('local');
    expect((await s.load())?.topic).toBe('sound');
  });

  it('goes back to remote once the api answers again', async () => {
    const put = vi.fn().mockResolvedValueOnce({ ok: false, error: { kind: 'network', message: 'x' } }).mockResolvedValue({ ok: true });
    const s = createSessionSync({ putSession: put, getSession: vi.fn() }, 'session-0001');
    await s.save(body);
    expect(s.mode()).toBe('local');
    await s.save(body);
    expect(s.mode()).toBe('remote');
  });

  it('sends only the newest body after a save that is still in flight', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const put = vi.fn(async () => {
      if (put.mock.calls.length === 1) await gate;
      return { ok: true as const };
    });
    const s = createSessionSync({ putSession: put, getSession: vi.fn() }, 'session-0001');
    const first = s.save({ ...body, topic: 'a' });
    void s.save({ ...body, topic: 'b' });
    const last = s.save({ ...body, topic: 'c' });
    release();
    await Promise.all([first, last]);
    expect(put.mock.calls.map((c) => (c as unknown as [string, { topic: string }])[1].topic)).toEqual(['a', 'c']);
  });

  it('prefers the server copy on load', async () => {
    const server = { topic: 'server', turns: [] };
    const client = { putSession: vi.fn(async () => ({ ok: true as const })), getSession: vi.fn(async () => ({ ok: true as const, session: server })) };
    const s = createSessionSync(client, 'session-0001');
    await s.save(body);
    expect((await s.load())?.topic).toBe('server');
  });
});
