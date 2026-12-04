import { describe, expect, it } from 'vitest';
import { createDeps, type Deps } from './lib/deps';
import type { ApiEvent } from './lib/http';
import { memoryCounter } from './lib/rate-limit';
import { memorySessionStore } from './lib/session-store';
import { dispatch } from './routes';

function event(method: string, path: string, o: { body?: unknown; guest?: boolean; sub?: string; query?: Record<string, string>; headers?: Record<string, string>; ip?: string } = {}): ApiEvent {
  const sub = o.sub ?? 'u-1';
  const authorizer = o.guest ? { iam: { cognitoIdentity: { identityId: `us-east-1:${sub}` } } } : { jwt: { claims: { sub }, scopes: [] } };
  const full = o.guest ? `/guest${path}` : path;
  return {
    version: '2.0', routeKey: `${method} ${full}`, rawPath: full, rawQueryString: '',
    headers: { 'content-type': 'application/json', ...o.headers },
    queryStringParameters: o.query,
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
    isBase64Encoded: false,
    requestContext: { http: { method, path: full, sourceIp: o.ip ?? '203.0.113.9', protocol: 'HTTP/1.1', userAgent: 't' }, authorizer } as any,
  } as ApiEvent;
}

let clock = 1_700_000_000_000;
function setup(env: Record<string, string> = {}) {
  clock = 1_700_000_000_000;
  return createDeps({ NODE_ENV: 'development', RATE_USER_PER_MIN: '1000', RATE_GUEST_PER_MIN: '1000', RATE_IP_PER_MIN: '100000', ...env }, { counter: memoryCounter(), sessions: memorySessionStore(), now: () => (clock += 10) });
}
const call = (deps: Deps, e: ApiEvent) => dispatch(() => deps, e);
const parse = (r: { body?: string }) => JSON.parse(r.body ?? 'null');
const sid = (n: number) => `session-${String(n).padStart(4, '0')}`;
const thread = (topic: string, n = 0) => ({ topic, turns: Array.from({ length: n }, (_, i) => ({ role: 'student', text: `m${i}`, at: i })) });

describe('GET /api/threads', () => {
  it('lists the caller\'s threads newest first with title and count (AC-9)', async () => {
    const deps = setup();
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { body: thread('first') }));
    await call(deps, event('PUT', `/api/sessions/${sid(2)}`, { body: thread('second', 3) }));
    const r = await call(deps, event('GET', '/api/threads'));
    expect(r.statusCode).toBe(200);
    const body = parse(r);
    expect(body.threads.map((t: any) => [t.sessionId, t.title, t.messageCount])).toEqual([[sid(2), 'second', 3], [sid(1), 'first', 0]]);
    expect(body.next).toBeUndefined();
  });

  it('never lists another user\'s or a guest\'s threads (SEM-201, SEC-801)', async () => {
    const deps = setup();
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { sub: 'alice', body: thread('alice') }));
    await call(deps, event('PUT', `/api/sessions/${sid(2)}`, { sub: 'alice', guest: true, body: thread('guest alice') }));
    expect(parse(await call(deps, event('GET', '/api/threads', { sub: 'bob' }))).threads).toEqual([]);
    expect(parse(await call(deps, event('GET', '/api/threads', { sub: 'alice' }))).threads.map((t: any) => t.title)).toEqual(['alice']);
    expect(parse(await call(deps, event('GET', '/api/threads', { sub: 'alice', guest: true }))).threads.map((t: any) => t.title)).toEqual(['guest alice']);
  });

  it('ignores an identity named in the query, a header or a cursor (SEM-002, SEM-801)', async () => {
    const deps = setup();
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { sub: 'alice', body: thread('alice') }));
    const r = await call(deps, event('GET', '/api/threads', { sub: 'bob', query: { userId: 'user:alice', sub: 'alice' }, headers: { 'x-user-id': 'user:alice' } }));
    expect(parse(r).threads).toEqual([]);
  });

  it('pages with a continuation token, 50 at most', async () => {
    const deps = setup();
    for (let n = 0; n < 53; n++) await call(deps, event('PUT', `/api/sessions/${sid(n)}`, { body: thread(`t${n}`) }));
    const first = parse(await call(deps, event('GET', '/api/threads')));
    expect(first.threads).toHaveLength(50);
    expect(typeof first.next).toBe('string');
    const second = parse(await call(deps, event('GET', '/api/threads', { query: { cursor: first.next } })));
    expect(second.threads).toHaveLength(3);
    expect(second.next).toBeUndefined();
    const small = parse(await call(deps, event('GET', '/api/threads', { query: { limit: '5' } })));
    expect(small.threads).toHaveLength(5);
  });

  it('rejects a bad limit or cursor with 400', async () => {
    const deps = setup();
    for (const query of [{ limit: '0' }, { limit: '51' }, { limit: 'x' }, { cursor: 'nope' }, { cursor: 'a'.repeat(400) }] as Array<Record<string, string>>) {
      expect((await call(deps, event('GET', '/api/threads', { query }))).statusCode).toBe(400);
    }
  });

  it('answers 401 without an identity', async () => {
    const e = event('GET', '/api/threads');
    (e.requestContext as any).authorizer = undefined;
    expect((await call(setup(), e)).statusCode).toBe(401);
  });

  it('keeps a guest on the guest route and a user off it (SEM-003)', async () => {
    const deps = setup();
    const e = event('GET', '/api/threads', { guest: true });
    (e.requestContext as any).http.path = '/api/threads';
    expect((await call(deps, e)).statusCode).toBe(403);
  });
});

describe('PUT /api/sessions/{id} for accounts', () => {
  it('stores a signed-in thread with no expiry and a guest thread with one (AC-7, AC-8)', async () => {
    const deps = setup();
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { body: thread('mine') }));
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { guest: true, body: thread('guest') }));
    const day = 24 * 3600 * 1000;
    const later = clock + 31 * day;
    expect(await deps.sessions.get('user:u-1', sid(1), later)).toBeDefined();
    expect(await deps.sessions.get('guest:us-east-1:u-1', sid(1), later)).toBeUndefined();
  });

  it('strips markup from the title and turns but keeps paragraph breaks (SEC-805)', async () => {
    const deps = setup();
    const body = { topic: '<img src=x onerror=alert(1)>Rocket <b>science</b>', turns: [{ role: 'teacher', text: 'one <script>x</script>\n\ntwo', at: 1 }] };
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { body }));
    const got = parse(await call(deps, event('GET', `/api/sessions/${sid(1)}`)));
    expect(got.body.topic).toBe('Rocket science');
    expect(got.body.turns[0].text).toBe('one x\n\ntwo');
    expect(parse(await call(deps, event('GET', '/api/threads'))).threads[0].title).toBe('Rocket science');
  });

  it('caps a title at 100 characters in the list', async () => {
    const deps = setup();
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { body: thread('x'.repeat(300)) }));
    expect(parse(await call(deps, event('GET', '/api/threads'))).threads[0].title).toHaveLength(100);
  });

  it('refuses a body over 64 KB with 413 and saves nothing', async () => {
    const deps = setup();
    const r = await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { body: { topic: 'x', turns: [{ role: 'student', text: 'y'.repeat(70_000), at: 1 }] } }));
    expect(r.statusCode).toBe(413);
    expect(parse(await call(deps, event('GET', '/api/threads'))).threads).toEqual([]);
  });

  it('refuses the 201st thread with a clear message and still saves an existing one (AC-13)', async () => {
    const deps = setup();
    for (let n = 0; n < 200; n++) await call(deps, event('PUT', `/api/sessions/${sid(n)}`, { body: thread(`t${n}`) }));
    const over = await call(deps, event('PUT', `/api/sessions/${sid(200)}`, { body: thread('one more') }));
    expect(over.statusCode).toBe(409);
    expect(parse(over)).toMatchObject({ error: 'thread_limit', message: expect.stringContaining('Delete an old chat') });
    expect((await call(deps, event('PUT', `/api/sessions/${sid(5)}`, { body: thread('edited') }))).statusCode).toBe(200);
    expect((await call(deps, event('DELETE', `/api/sessions/${sid(0)}`))).statusCode).toBe(200);
    expect((await call(deps, event('PUT', `/api/sessions/${sid(200)}`, { body: thread('one more') }))).statusCode).toBe(200);
  }, 20_000);

  it('does not replace an existing thread when create=1 and says so with 409 exists', async () => {
    const deps = setup();
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { body: thread('account copy') }));
    const r = await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { query: { create: '1' }, body: thread('guest copy') }));
    expect(r.statusCode).toBe(409);
    expect(parse(r).error).toBe('exists');
    expect(parse(await call(deps, event('GET', `/api/sessions/${sid(1)}`))).body.topic).toBe('account copy');
  });
});

describe('DELETE /api/sessions/{id}', () => {
  it('removes the caller\'s thread from the list and from get (AC-10)', async () => {
    const deps = setup();
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { body: thread('a') }));
    expect((await call(deps, event('DELETE', `/api/sessions/${sid(1)}`))).statusCode).toBe(200);
    expect((await call(deps, event('GET', `/api/sessions/${sid(1)}`))).statusCode).toBe(404);
    expect(parse(await call(deps, event('GET', '/api/threads'))).threads).toEqual([]);
  });

  it('gives the same 404 for a missing thread and someone else\'s, and leaves the other thread (SEC-801, SEM-005)', async () => {
    const deps = setup();
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { sub: 'alice', body: thread('a') }));
    const theirs = await call(deps, event('DELETE', `/api/sessions/${sid(1)}`, { sub: 'bob' }));
    const missing = await call(deps, event('DELETE', `/api/sessions/${sid(9)}`, { sub: 'bob' }));
    expect(theirs.statusCode).toBe(404);
    expect(parse(theirs)).toEqual(parse(missing));
    expect((await call(deps, event('GET', `/api/sessions/${sid(1)}`, { sub: 'alice' }))).statusCode).toBe(200);
  });

  it('rejects an id that is not 8 to 64 safe characters', async () => {
    expect((await call(setup(), event('DELETE', '/api/sessions/short'))).statusCode).toBe(400);
  });
});

describe('DELETE /api/threads (purge)', () => {
  it('removes every thread and the prefs of the caller and nothing of anyone else (AC-6, SEC-804)', async () => {
    const deps = setup();
    for (let n = 0; n < 30; n++) await call(deps, event('PUT', `/api/sessions/${sid(n)}`, { sub: 'alice', body: thread(`t${n}`) }));
    await call(deps, event('PUT', `/api/sessions/${sid(1)}`, { sub: 'bob', body: thread('bob') }));
    const prefs = { captions: false, rate: 1.1, voice: 'browser', policy: 'fast', layout: { side: 'left', stageHidden: true, chatPct: 0.4 } };
    await call(deps, event('PUT', '/api/prefs', { sub: 'alice', body: prefs }));
    const r = await call(deps, event('DELETE', '/api/threads', { sub: 'alice' }));
    expect(r.statusCode).toBe(200);
    expect(parse(r)).toEqual({ deleted: 31, done: true });
    expect(parse(await call(deps, event('GET', '/api/threads', { sub: 'alice' }))).threads).toEqual([]);
    expect((await call(deps, event('GET', '/api/prefs', { sub: 'alice' }))).statusCode).toBe(404);
    expect(parse(await call(deps, event('GET', '/api/threads', { sub: 'bob' }))).threads).toHaveLength(1);
  });

  it('is for signed-in accounts only', async () => {
    expect((await call(setup(), event('DELETE', '/api/threads', { guest: true }))).statusCode).toBe(403);
  });

  it('has a tighter limit than saving', async () => {
    const deps = setup({ RATE_USER_PER_MIN: '20' });
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) codes.push((await call(deps, event('DELETE', '/api/threads'))).statusCode ?? 0);
    expect(codes.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(codes[5]).toBe(429);
  });
});

describe('prefs routes (AC-11)', () => {
  const prefs = { captions: false, rate: 1.2, voice: 'browser', policy: 'best', layout: { side: 'left', stageHidden: false, chatPct: 0.45 } };

  it('round trips prefs for the caller and answers 404 when none are saved', async () => {
    const deps = setup();
    expect((await call(deps, event('GET', '/api/prefs'))).statusCode).toBe(404);
    expect((await call(deps, event('PUT', '/api/prefs', { body: prefs }))).statusCode).toBe(200);
    expect(parse(await call(deps, event('GET', '/api/prefs'))).prefs).toEqual(prefs);
    expect((await call(deps, event('GET', '/api/prefs', { sub: 'other' }))).statusCode).toBe(404);
  });

  it('works for guests under their own id only (SEM-801)', async () => {
    const deps = setup();
    await call(deps, event('PUT', '/api/prefs', { guest: true, body: prefs }));
    expect((await call(deps, event('GET', '/api/prefs', { guest: true }))).statusCode).toBe(200);
    expect((await call(deps, event('GET', '/api/prefs'))).statusCode).toBe(404);
    expect((await call(deps, event('GET', '/api/prefs', { guest: true, sub: 'someone-else' }))).statusCode).toBe(404);
  });

  it('validates values and drops unknown keys', async () => {
    const deps = setup();
    for (const bad of [{ ...prefs, rate: 5 }, { ...prefs, voice: 'robot' }, { ...prefs, layout: { ...prefs.layout, chatPct: 0.9 } }, { captions: true }]) {
      expect((await call(deps, event('PUT', '/api/prefs', { body: bad }))).statusCode).toBe(400);
    }
    await call(deps, event('PUT', '/api/prefs', { body: { ...prefs, extra: 'x', __proto__: { admin: true } } }));
    const got = parse(await call(deps, event('GET', '/api/prefs'))).prefs;
    expect(got).toEqual(prefs);
    expect(({} as any).admin).toBeUndefined();
  });
});

describe('rate limits (SEC-002)', () => {
  it('counts list calls against the sessions scope for the identity', async () => {
    const deps = setup({ RATE_USER_PER_MIN: '2' });
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push((await call(deps, event('GET', '/api/threads'))).statusCode ?? 0);
    expect(codes.slice(0, 10).every((c) => c === 200)).toBe(true);
    expect(codes[10]).toBe(429);
  });
});
