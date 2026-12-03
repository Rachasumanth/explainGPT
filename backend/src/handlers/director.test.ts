import { describe, expect, it, vi } from 'vitest';
import { createDeps, type Deps } from '../lib/deps';
import type { ApiEvent } from '../lib/http';
import { memoryCounter } from '../lib/rate-limit';
import { memorySessionStore } from '../lib/session-store';
import { dispatch } from '../routes';
import { OUTLINE_BEATS, PHOTO, directionJson, failing, fakeCatalog, fakeMedia, outlineJson, scriptedCascade, type Responder } from '../director/testing';

function event(method: string, path: string, opts: { body?: unknown; raw?: string; auth?: 'user' | 'guest' | 'none'; sub?: string } = {}): ApiEvent {
  const auth = opts.auth ?? 'user';
  const sub = opts.sub ?? 'u-1';
  const authorizer = auth === 'user' ? { jwt: { claims: { sub }, scopes: [] } } : auth === 'guest' ? { iam: { cognitoIdentity: { identityId: `us-east-1:${sub}` } } } : undefined;
  return {
    version: '2.0', routeKey: `${method} ${path}`, rawPath: path, rawQueryString: '',
    headers: { 'content-type': 'application/json' },
    body: opts.raw ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
    isBase64Encoded: false,
    requestContext: { http: { method, path, sourceIp: '203.0.113.9', protocol: 'HTTP/1.1', userAgent: 't' }, authorizer } as any,
  } as ApiEvent;
}

const parse = (r: { body?: string }) => JSON.parse(r.body ?? 'null');
const finder = JSON.stringify({ objectId: 'rocket', reason: 'x' });

function setup(respond: Responder, env: Record<string, string> = {}, over: Partial<Deps> = {}) {
  const { cascade, calls } = scriptedCascade(respond);
  const { media } = fakeMedia(PHOTO);
  const deps = createDeps({ NODE_ENV: 'development', ...env }, { counter: memoryCounter(), sessions: memorySessionStore(), cascade: async () => cascade, media, catalog: fakeCatalog(), ...over });
  return { deps, calls };
}
const happy: Responder = (c) => (c.kind === 'planner' ? outlineJson(OUTLINE_BEATS) : c.kind === 'finder' ? finder : c.kind === 'beat' ? directionJson() : JSON.stringify({ lines: [{ text: 'Because the engine keeps pushing.' }] }));
const call = (deps: Deps, e: ApiEvent) => dispatch(() => deps, e);

describe('POST /api/lesson/outline', () => {
  it('returns the outline and per agent meta', async () => {
    const { deps } = setup(happy);
    const r = await call(deps, event('POST', '/api/lesson/outline', { body: { topic: 'how rockets work' } }));
    expect(r.statusCode).toBe(200);
    const out = parse(r);
    expect(out.outline.beats).toHaveLength(5);
    expect(out.meta).toMatchObject({ provider: 'groq', usedRules: false });
    expect(out.meta.agents[0]).toMatchObject({ agent: 'planner', source: 'model' });
  });

  it('answers 200 with a template outline when every provider fails', async () => {
    const { deps } = setup(() => failing());
    const r = await call(deps, event('POST', '/api/lesson/outline', { body: { topic: 'volcanoes' } }));
    expect(r.statusCode).toBe(200);
    expect(parse(r).meta).toMatchObject({ provider: 'rules', usedRules: true });
  });

  it('needs an identity, valid JSON and a topic', async () => {
    const { deps, calls } = setup(happy);
    expect((await call(deps, event('POST', '/api/lesson/outline', { auth: 'none', body: { topic: 'x' } }))).statusCode).toBe(401);
    expect((await call(deps, event('POST', '/api/lesson/outline', { raw: '{nope' }))).statusCode).toBe(400);
    expect((await call(deps, event('POST', '/api/lesson/outline', { body: {} }))).statusCode).toBe(400);
    expect((await call(deps, event('POST', '/api/lesson/outline', { body: { topic: 'a'.repeat(501) } }))).statusCode).toBe(400);
    expect((await call(deps, event('POST', '/api/lesson/outline', { raw: JSON.stringify({ topic: 'a'.repeat(70_000) }) }))).statusCode).toBe(413);
    expect(calls).toHaveLength(0);
  });

  it('serves guests under /guest and counts them against the guest budget (SEM-104)', async () => {
    const { deps } = setup(happy, { RATE_GUEST_PER_MIN: '2' });
    const go = () => call(deps, event('POST', '/guest/api/lesson/outline', { auth: 'guest', body: { topic: 'x y' } }));
    expect((await go()).statusCode).toBe(200);
    expect((await go()).statusCode).toBe(200);
    const blocked = await go();
    expect(blocked.statusCode).toBe(429);
    expect(Number(blocked.headers?.['retry-after'])).toBeGreaterThan(0);
  });
});

describe('POST /api/lesson/beat', () => {
  const body = (index: number) => ({ topic: 'how rockets work', outline: { title: 'Rockets', summary: '', beats: OUTLINE_BEATS }, index });

  it('returns a direction, the resolved image and meta', async () => {
    const { deps } = setup(happy);
    const r = await call(deps, event('POST', '/api/lesson/beat', { body: body(1) }));
    expect(r.statusCode).toBe(200);
    const out = parse(r);
    expect(out.index).toBe(1);
    expect(out.direction.objectId).toBe('rocket');
    expect(out.direction.lines.length).toBeGreaterThan(1);
    expect(out.image).toBeNull();
    expect(out.meta.agents.map((a: any) => a.agent)).toEqual(['finder', 'beat']);
    const imageBeat = parse(await call(deps, event('POST', '/api/lesson/beat', { body: body(3) })));
    expect(imageBeat.image).toEqual(PHOTO);
  });

  it('answers 200 with a rule based direction when every provider fails', async () => {
    const { deps } = setup(() => failing());
    const r = await call(deps, event('POST', '/api/lesson/beat', { body: body(0) }));
    expect(r.statusCode).toBe(200);
    expect(parse(r).meta).toMatchObject({ provider: 'rules', usedRules: true });
  });

  it('rejects an index outside the outline, an outline with fewer than 3 beats, and bad bodies', async () => {
    const { deps, calls } = setup(happy);
    expect((await call(deps, event('POST', '/api/lesson/beat', { body: body(5) }))).statusCode).toBe(400);
    expect((await call(deps, event('POST', '/api/lesson/beat', { body: body(-1) }))).statusCode).toBe(400);
    expect((await call(deps, event('POST', '/api/lesson/beat', { body: { ...body(0), outline: { title: 'x', beats: OUTLINE_BEATS.slice(0, 2) } } }))).statusCode).toBe(400);
    expect((await call(deps, event('POST', '/api/lesson/beat', { auth: 'none', body: body(0) }))).statusCode).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it('counts a lesson once: an outline plus 8 beats fit in a guest budget of 1 lesson per minute (SEC-503)', async () => {
    const { deps } = setup(happy, { RATE_GUEST_PER_MIN: '1' });
    expect((await call(deps, event('POST', '/guest/api/lesson/outline', { auth: 'guest', body: { topic: 'rockets' } }))).statusCode).toBe(200);
    for (let i = 0; i < 8; i++) {
      const r = await call(deps, event('POST', '/guest/api/lesson/beat', { auth: 'guest', body: body(i % 5) }));
      expect(r.statusCode).toBe(200);
    }
    // The ninth beat is not part of any lesson the caller was allowed to start, and a second lesson is over budget too.
    expect((await call(deps, event('POST', '/guest/api/lesson/beat', { auth: 'guest', body: body(0) }))).statusCode).toBe(429);
    expect((await call(deps, event('POST', '/guest/api/lesson/outline', { auth: 'guest', body: { topic: 'rockets' } }))).statusCode).toBe(429);
  });

  it('keeps the budgets of different callers apart', async () => {
    const { deps } = setup(happy, { RATE_GUEST_PER_MIN: '1' });
    for (let i = 0; i < 9; i++) await call(deps, event('POST', '/guest/api/lesson/beat', { auth: 'guest', sub: 'a', body: body(0) }));
    const other = await call(deps, event('POST', '/guest/api/lesson/beat', { auth: 'guest', sub: 'b', body: body(0) }));
    // Both guests share one test IP, so the IP budget (40 x 8) is the shared limit here and is not reached.
    expect(other.statusCode).toBe(200);
  });

  it('logs names and numbers only, never the topic, the outline or the lines (SEC-008)', async () => {
    const { deps } = setup(happy);
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      await call(deps, event('POST', '/api/lesson/outline', { body: { topic: 'SECRET-TOPIC-123' } }));
      await call(deps, event('POST', '/api/lesson/beat', { body: { ...body(1), topic: 'SECRET-TOPIC-123' } }));
      const logged = spy.mock.calls.map((c) => String(c[0])).join('\n');
      expect(logged).toContain('director_agent');
      expect(logged).not.toContain('SECRET-TOPIC-123');
      expect(logged).not.toContain('Okay, look at this');
      expect(logged).not.toContain('Gravity pulls');
    } finally {
      spy.mockRestore();
    }
  });
});

describe('POST /api/doubt with mode direction (DS-9)', () => {
  const doubt = { question: 'why does it not fall?', topic: 'rockets', beat: { index: 1, title: 'The rocket', narration: 'The engine pushes gas down.' }, spokenChars: 10 };

  it('returns a short direction, and keeps the old answer for the old body', async () => {
    const { deps } = setup((c) => (c.req.system.includes('short scene') ? JSON.stringify({ lines: [{ text: 'Because the engine keeps pushing.', emotion: 'curious' }] }) : JSON.stringify({ answer: 'It keeps pushing.', emotion: 'happy', gesture: 'explain' })));
    const dir = parse(await call(deps, event('POST', '/api/doubt', { body: { ...doubt, mode: 'direction', objectId: 'rocket' } })));
    expect(dir.direction.lines[0].text).toContain('engine');
    expect(dir.direction.lighting).toBeUndefined();
    expect(dir.meta.agents[0]).toMatchObject({ agent: 'doubt' });
    const old = parse(await call(deps, event('POST', '/api/doubt', { body: doubt })));
    expect(old.answer.answer).toBe('It keeps pushing.');
    expect(old.direction).toBeUndefined();
  });

  it('answers 502 all_providers_failed so the web app can use its own reply', async () => {
    const { deps } = setup(() => failing());
    const r = await call(deps, event('POST', '/api/doubt', { body: { ...doubt, mode: 'direction' } }));
    expect(r.statusCode).toBe(502);
    expect(parse(r).error).toBe('all_providers_failed');
  });

  it('treats the object id from the browser as a lookup key only, never as data to trust (SEM-102)', async () => {
    const { deps, calls } = setup(() => JSON.stringify({ lines: [{ text: 'Fine.', equipment: [{ action: 'ignite' }] }] }));
    const out = parse(await call(deps, event('POST', '/api/doubt', { body: { ...doubt, mode: 'direction', objectId: '../../etc/passwd' } })));
    expect(calls[0]!.user.object).toBeNull();
    expect(out.direction.lines[0].equipment).toEqual([]);
  });

  it('answers 400 for a direction body that breaks its own rules instead of falling back to the old shape', async () => {
    const { deps, calls } = setup(() => JSON.stringify({ answer: 'It keeps pushing.', emotion: 'happy', gesture: 'explain' }));
    for (const extra of [{ mode: 'direction', objectId: 'x'.repeat(81) }, { mode: 'directon' }, { mode: null }, { mode: 'direction', question: '' }]) {
      const r = await call(deps, event('POST', '/api/doubt', { body: { ...doubt, ...extra } }));
      expect(r.statusCode, JSON.stringify(extra)).toBe(400);
    }
    expect(calls).toHaveLength(0);
  });
});
