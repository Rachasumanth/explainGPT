import { describe, expect, it } from 'vitest';
import { fakeTable } from './fake-table';
import { MAX_THREADS } from './threads-schema';
import { SESSION_TTL_SEC, StoreError, decodeCursor, dynamoSessionStore, encodeCursor, memorySessionStore, titleOf, type SessionStore } from './session-store';

const body = { topic: 'gravity', turns: [] };
const T0 = 1_700_000_000_000;
const sid = (n: number) => `session-${String(n).padStart(4, '0')}`;
const prefs = { captions: true, rate: 1, voice: 'local', policy: 'auto', layout: { side: 'right', stageHidden: false, chatPct: 0.38 } } as const;

// The same behaviour is promised by both stores, so the examples run against each.
const stores: Array<[string, () => { store: SessionStore; table?: ReturnType<typeof fakeTable> }]> = [
  ['dynamo', () => { const table = fakeTable(); return { store: dynamoSessionStore('t', table.client as any, 'idx'), table }; }],
  ['memory', () => ({ store: memorySessionStore() })],
];

describe.each(stores)('%s session store', (_name, make) => {
  it('lists a user\'s threads newest first with title and message count', async () => {
    const { store } = make();
    await store.put('user:a', sid(1), { topic: 'one', turns: [] }, T0, { permanent: true });
    await store.put('user:a', sid(2), { topic: 'two', turns: [{ role: 'student', text: 'hi', at: 1 }] }, T0 + 5, { permanent: true });
    await store.put('user:b', sid(3), { topic: 'other', turns: [] }, T0 + 9, { permanent: true });
    const page = await store.list('user:a', { limit: 50, nowMs: T0 + 10, permanent: true });
    expect(page.threads).toEqual([
      { sessionId: sid(2), title: 'two', messageCount: 1, updatedAt: T0 + 5 },
      { sessionId: sid(1), title: 'one', messageCount: 0, updatedAt: T0 },
    ]);
    expect(page.next).toBeUndefined();
  });

  it('pages with a cursor and returns every thread once, including ties on time', async () => {
    const { store } = make();
    for (let n = 1; n <= 7; n++) await store.put('user:a', sid(n), { topic: `t${n}`, turns: [] }, T0 + Math.floor(n / 2), { permanent: true });
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await store.list('user:a', { limit: 3, cursor, nowMs: T0 + 100, permanent: true });
      expect(page.threads.length).toBeLessThanOrEqual(3);
      seen.push(...page.threads.map((t) => t.sessionId));
      cursor = page.next;
    } while (cursor);
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6, 7].map(sid));
    expect(new Set(seen).size).toBe(7);
  });

  it('keeps prefs out of the thread list and out of get', async () => {
    const { store } = make();
    await store.putPrefs('user:a', prefs, T0, { permanent: true });
    await store.put('user:a', sid(1), body, T0 + 1, { permanent: true });
    expect((await store.list('user:a', { limit: 50, nowMs: T0 + 2 })).threads.map((t) => t.sessionId)).toEqual([sid(1)]);
    expect(await store.get('user:a', 'prefs')).toBeUndefined();
    expect(await store.getPrefs('user:a', T0 + 2)).toEqual({ prefs, updatedAt: T0 });
    expect(await store.getPrefs('user:b', T0 + 2)).toBeUndefined();
  });

  it('answers the same for a missing session and one that belongs to someone else (SEM-005)', async () => {
    const { store } = make();
    await store.put('user:a', sid(1), body);
    expect(await store.get('user:b', sid(1))).toBeUndefined();
    expect(await store.get('user:a', sid(9))).toBeUndefined();
    expect(await store.remove('user:b', sid(1))).toBe(false);
    expect(await store.get('user:a', sid(1))).toBeDefined();
  });

  it('deletes one thread and reports a second delete as missing', async () => {
    const { store } = make();
    await store.put('user:a', sid(1), body, T0, { permanent: true });
    expect(await store.remove('user:a', sid(1))).toBe(true);
    expect(await store.remove('user:a', sid(1))).toBe(false);
    expect((await store.list('user:a', { limit: 50 })).threads).toEqual([]);
  });

  it('refuses a new thread over the cap and still saves an existing one (AC-13)', async () => {
    const { store } = make();
    for (let n = 0; n < MAX_THREADS; n++) await store.put('user:a', sid(n), body, T0 + n, { permanent: true });
    await expect(store.put('user:a', sid(MAX_THREADS), body, T0 + 999, { permanent: true })).rejects.toMatchObject({ code: 'thread_limit' });
    await expect(store.put('user:a', sid(3), { topic: 'edited', turns: [] }, T0 + 1000, { permanent: true })).resolves.toBeDefined();
    // Another user is not affected, and deleting one makes room again.
    await expect(store.put('user:b', sid(0), body, T0, { permanent: true })).resolves.toBeDefined();
    await store.remove('user:a', sid(0));
    await expect(store.put('user:a', sid(MAX_THREADS), body, T0 + 1001, { permanent: true })).resolves.toBeDefined();
  }, 20_000);

  it('does not replace a thread with createOnly (guest to account upload)', async () => {
    const { store } = make();
    await store.put('user:a', sid(1), { topic: 'mine', turns: [] }, T0, { permanent: true });
    await expect(store.put('user:a', sid(1), { topic: 'guest copy', turns: [] }, T0 + 1, { permanent: true, createOnly: true })).rejects.toMatchObject({ code: 'exists' });
    expect((await store.get('user:a', sid(1)))?.body.topic).toBe('mine');
    await expect(store.put('user:a', sid(2), body, T0 + 2, { permanent: true, createOnly: true })).resolves.toBeDefined();
  });

  it('purges every item of one user and leaves others alone (SEC-804)', async () => {
    const { store } = make();
    for (let n = 0; n < 60; n++) await store.put('user:a', sid(n), body, T0 + n, { permanent: true });
    await store.putPrefs('user:a', prefs, T0, { permanent: true });
    await store.put('user:b', sid(1), body, T0, { permanent: true });
    expect(await store.purge('user:a')).toEqual({ deleted: 61, done: true });
    expect((await store.list('user:a', { limit: 50 })).threads).toEqual([]);
    expect(await store.getPrefs('user:a')).toBeUndefined();
    expect(await store.get('user:b', sid(1))).toBeDefined();
  });

  it('gives guest items an expiry and signed-in items none (AC-7, AC-8)', async () => {
    const { store } = make();
    await store.put('guest:a', sid(1), body, T0);
    await store.put('user:a', sid(1), body, T0, { permanent: true });
    const later = T0 + (SESSION_TTL_SEC + 1) * 1000;
    expect(await store.get('guest:a', sid(1), later)).toBeUndefined();
    expect((await store.list('guest:a', { limit: 50, nowMs: later })).threads).toEqual([]);
    expect(await store.get('user:a', sid(1), later)).toBeDefined();
  });
});

describe('dynamo session store details', () => {
  it('writes a ttl 30 days out on a guest put and none on a signed-in put (REQ-5, AC-7)', async () => {
    const t = fakeTable();
    const store = dynamoSessionStore('t', t.client as any);
    await store.put('guest:a', sid(1), body, T0);
    await store.put('user:a', sid(1), body, T0, { permanent: true });
    expect(t.items.get(`guest:a\u0000${sid(1)}`)!.ttl).toBe(T0 / 1000 + SESSION_TTL_SEC);
    expect('ttl' in t.items.get(`user:a\u0000${sid(1)}`)!).toBe(false);
  });

  it('replaces the ttl when a signed-in user saves a thread that still has one', async () => {
    const t = fakeTable();
    t.items.set(`user:a\u0000${sid(1)}`, { userId: 'user:a', sessionId: sid(1), updatedAt: T0, data: JSON.stringify(body), ttl: 9_999_999_999 });
    await dynamoSessionStore('t', t.client as any).put('user:a', sid(1), body, T0 + 1, { permanent: true });
    expect('ttl' in t.items.get(`user:a\u0000${sid(1)}`)!).toBe(false);
  });

  it('does not serve a session whose ttl has passed but which DynamoDB has not removed yet', async () => {
    const t = fakeTable();
    const store = dynamoSessionStore('t', t.client as any);
    await store.put('guest:a', sid(1), body, T0);
    expect(await store.get('guest:a', sid(1), T0 + (SESSION_TTL_SEC - 10) * 1000)).toMatchObject({ body });
    expect(await store.get('guest:a', sid(1), T0 + (SESSION_TTL_SEC + 1) * 1000)).toBeUndefined();
  });

  it('puts a time limit on every table call', async () => {
    const calls: any[] = [];
    const t = fakeTable();
    const client = { send: async (c: any, o: any) => { calls.push(o); return t.client.send(c); } };
    const store = dynamoSessionStore('t', client as any);
    await store.put('user:a', sid(1), body, T0, { permanent: true });
    await store.get('user:a', sid(1));
    await store.list('user:a', { limit: 5 });
    await store.purge('user:a');
    expect(calls.length).toBeGreaterThan(4);
    for (const o of calls) expect(o.abortSignal).toBeInstanceOf(AbortSignal);
  });

  it('treats an item that no longer fits the schema as missing', async () => {
    const t = fakeTable();
    t.items.set(`user:a\u0000${sid(1)}`, { userId: 'user:a', sessionId: sid(1), data: '{"nope":1}', ttl: 9_999_999_999 });
    expect(await dynamoSessionStore('t', t.client as any).get('user:a', sid(1))).toBeUndefined();
  });

  it('reads on past expired guest items so a page is still full', async () => {
    const t = fakeTable();
    const store = dynamoSessionStore('t', t.client as any);
    for (let n = 1; n <= 6; n++) await store.put('guest:a', sid(n), body, T0 + n);
    // The three newest are past their expiry, the rest are not.
    for (const n of [4, 5, 6]) t.items.get(`guest:a\u0000${sid(n)}`)!.ttl = T0 / 1000;
    const page = await store.list('guest:a', { limit: 2, nowMs: T0 + 10 });
    expect(page.threads.map((x) => x.sessionId)).toEqual([sid(3), sid(2)]);
    expect(page.next).toBeDefined();
  });

  it('lists threads saved before the index and the title existed, and keeps them for a signed-in owner', async () => {
    const t = fakeTable();
    const old = { userId: 'user:a', sessionId: sid(1), updatedAt: T0, ttl: T0 / 1000 + 1000, data: JSON.stringify({ topic: 'old chat', turns: [{ role: 'student', text: 'hi', at: 1 }] }) };
    t.items.set(`user:a\u0000${sid(1)}`, old);
    const store = dynamoSessionStore('t', t.client as any);
    const page = await store.list('user:a', { limit: 50, nowMs: T0 + 1, permanent: true });
    expect(page.threads).toEqual([{ sessionId: sid(1), title: 'old chat', messageCount: 1, updatedAt: T0 }]);
    const stored = t.items.get(`user:a\u0000${sid(1)}`)!;
    expect(stored.title).toBe('old chat');
    expect('ttl' in stored).toBe(false);
    // The body is not touched.
    expect(stored.data).toBe(old.data);
  });

  it('lets a guest\'s legacy thread keep its expiry', async () => {
    const t = fakeTable();
    t.items.set(`guest:a\u0000${sid(1)}`, { userId: 'guest:a', sessionId: sid(1), updatedAt: T0, ttl: T0 / 1000 + 1000, data: JSON.stringify(body) });
    await dynamoSessionStore('t', t.client as any).list('guest:a', { limit: 50, nowMs: T0 + 1, permanent: false });
    expect(t.items.get(`guest:a\u0000${sid(1)}`)!.ttl).toBe(T0 / 1000 + 1000);
  });

  it('does not overwrite a thread saved while it was being adopted', async () => {
    const t = fakeTable();
    const old = { userId: 'user:a', sessionId: sid(1), updatedAt: T0, ttl: T0 / 1000 + 1000, data: JSON.stringify(body) };
    t.items.set(`user:a\u0000${sid(1)}`, old);
    const send = t.client.send;
    t.client.send = async (cmd: any, o: any) => {
      // A save lands between the read and the update.
      if (cmd.constructor.name === 'UpdateCommand') t.items.get(`user:a\u0000${sid(1)}`)!.updatedAt = T0 + 5;
      return send(cmd, o);
    };
    await dynamoSessionStore('t', t.client as any).list('user:a', { limit: 50, nowMs: T0 + 1, permanent: true });
    expect(t.items.get(`user:a\u0000${sid(1)}`)!.ttl).toBe(T0 / 1000 + 1000);
  });

  it('finishes a purge that DynamoDB only partly processed', async () => {
    const t = fakeTable({ unprocessedOnce: true });
    const store = dynamoSessionStore('t', t.client as any);
    for (let n = 0; n < 30; n++) await store.put('user:a', sid(n), body, T0, { permanent: true });
    const r = await store.purge('user:a');
    expect(r.done).toBe(true);
    expect(r.deleted).toBe(30);
    expect([...t.items.keys()]).toEqual([]);
  });

  it('says it is not done when the time budget runs out', async () => {
    const t = fakeTable();
    const store = dynamoSessionStore('t', t.client as any);
    for (let n = 0; n < 60; n++) await store.put('user:a', sid(n), body, T0, { permanent: true });
    expect(await store.purge('user:a', -1)).toEqual({ deleted: 25, done: false });
    expect(await store.purge('user:a')).toEqual({ deleted: 35, done: true });
  });

  it('rejects a cursor that is not one of ours', async () => {
    const store = dynamoSessionStore('t', fakeTable().client as any);
    await expect(store.list('user:a', { limit: 5, cursor: 'not-a-cursor' })).rejects.toBeInstanceOf(StoreError);
  });
});

describe('cursor and title helpers', () => {
  it('round trips a cursor and rejects junk', () => {
    expect(decodeCursor(encodeCursor({ u: 5, s: sid(1) }))).toEqual({ u: 5, s: sid(1) });
    expect(decodeCursor('%%%')).toBeUndefined();
    expect(decodeCursor(Buffer.from('{"u":-1,"s":"x"}').toString('base64url'))).toBeUndefined();
  });

  it('cuts titles at 100 characters, strips tags and names an empty one', () => {
    expect(titleOf('<b>Hello</b> world')).toBe('Hello world');
    expect(titleOf('x'.repeat(300))).toHaveLength(100);
    expect(titleOf('<i></i>')).toBe('Untitled chat');
  });
});
