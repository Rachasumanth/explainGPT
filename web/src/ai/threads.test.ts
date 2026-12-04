import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionBody } from '../lib/schema';
import { LIMIT_PROBLEM, cleanTitle, createThreadStore, THREAD_TITLE_MAX, type ThreadStorage, type ThreadStore } from './threads';
import type { ApiFailure, ApiResult, Expect, ThreadsApi } from './threads-api';

function storage(): ThreadStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const body = (n = 2, topic = 'Water cycle'): SessionBody => ({ topic, turns: Array.from({ length: n }, (_, i) => ({ role: i % 2 ? 'teacher' : 'student', text: `m${i}`, at: i })) });
const id = (n: number) => `thread-${String(n).padStart(4, '0')}`;
const failure = (over: Partial<ApiFailure> = {}): { ok: false; error: ApiFailure } => ({ ok: false, error: { kind: 'network', message: 'offline', ...over } });

// A server that keeps what it is given, so the tests can look at what arrived and when.
function fakeApi() {
  const server = new Map<string, { body: SessionBody; updatedAt: number }>();
  const calls: Array<{ op: string; expect: Expect; id?: string; create?: boolean }> = [];
  let clock = 5_000_000;
  const state = { down: false, limit: false, pageSize: 50, failWith: undefined as ApiFailure | undefined };
  const gate = <T>(r: () => ApiResult<T extends object ? T : object>): ApiResult<any> => (state.down ? failure() : state.failWith ? { ok: false, error: state.failWith } : r());

  const api: ThreadsApi = {
    async list(expect, o = {}) {
      calls.push({ op: 'list', expect });
      return gate(() => {
        const all = [...server].map(([sessionId, v]) => ({ sessionId, title: v.body.topic, messageCount: v.body.turns.length, updatedAt: v.updatedAt })).sort((a, b) => b.updatedAt - a.updatedAt || (a.sessionId < b.sessionId ? 1 : -1));
        const start = o.cursor ? Number(o.cursor) : 0;
        const threads = all.slice(start, start + state.pageSize);
        return { ok: true, page: { threads, ...(start + state.pageSize < all.length ? { next: String(start + state.pageSize) } : {}) } };
      });
    },
    async get(expect, sid) {
      calls.push({ op: 'get', expect, id: sid });
      return gate(() => {
        const found = server.get(sid);
        return found ? { ok: true, session: found.body } : failure({ kind: 'http', status: 404 });
      });
    },
    async put(expect, sid, b, o = {}) {
      calls.push({ op: 'put', expect, id: sid, create: o.create });
      return gate(() => {
        if (state.limit && !server.has(sid)) return failure({ kind: 'http', status: 409, code: 'thread_limit' });
        if (o.create && server.has(sid)) return failure({ kind: 'http', status: 409, code: 'exists' });
        const updatedAt = (clock += 100);
        server.set(sid, { body: b, updatedAt });
        return { ok: true, updatedAt };
      });
    },
    async remove(expect, sid) {
      calls.push({ op: 'remove', expect, id: sid });
      return gate(() => {
        server.delete(sid);
        return { ok: true };
      });
    },
    async purge() {
      return { ok: true, deleted: 0, done: true };
    },
    async getPrefs() {
      return { ok: true, prefs: undefined };
    },
    async putPrefs() {
      return { ok: true };
    },
  };
  return { api, server, calls, state };
}

function setup(identity = 'guest', existing?: ReturnType<typeof storage>) {
  const s = existing ?? storage();
  const f = fakeApi();
  const threads = createThreadStore(f.api, s, identity);
  return { threads, store: s, ...f };
}

beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => vi.useRealTimers());
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

describe('saving (AC-7)', () => {
  it('writes the local copy at once and sends it after the 2 second debounce, once', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(2));
    t.threads.save(id(1), body(3));
    t.threads.save(id(1), body(4));
    expect(t.threads.list().map((x) => [x.id, x.count, x.unsynced])).toEqual([[id(1), 4, true]]);
    expect(await t.threads.load(id(1))).toMatchObject({ turns: expect.any(Array) });
    await tick(1999);
    expect(t.calls.filter((c) => c.op === 'put')).toHaveLength(0);
    await tick(2);
    expect(t.calls.filter((c) => c.op === 'put')).toHaveLength(1);
    expect(t.server.get(id(1))!.body.turns).toHaveLength(4);
    expect(t.threads.list()[0]!.unsynced).toBeUndefined();
    expect(t.threads.pending()).toBe(0);
  });

  it('sends at once with flush, as at the end of a beat', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(), { flush: true });
    await tick(0);
    expect(t.server.has(id(1))).toBe(true);
  });

  it('acts as the right identity: a guest as guest, a signed-in user as user', async () => {
    const g = setup('guest');
    g.threads.save(id(1), body(), { flush: true });
    await tick(0);
    const u = setup('u:me@example.com');
    u.threads.save(id(1), body(), { flush: true });
    await tick(0);
    expect(g.calls.map((c) => c.expect)).toEqual(['guest']);
    expect(u.calls.map((c) => c.expect)).toEqual(['user']);
  });

  it('keeps working offline: the thread is listed and opens, the mark shows, and the retry delivers it (AC-14)', async () => {
    const t = setup('u:me@example.com');
    t.state.down = true;
    t.threads.save(id(1), body(3, 'Offline chat'), { flush: true });
    await tick(0);
    expect(t.threads.list()).toMatchObject([{ id: id(1), title: 'Offline chat', unsynced: true }]);
    expect(t.threads.unsynced(id(1))).toBe(true);
    expect((await t.threads.load(id(1)))?.turns).toHaveLength(3);
    await tick(10_000);
    expect(t.server.size).toBe(0);
    t.state.down = false;
    await tick(60_000);
    expect(t.server.has(id(1))).toBe(true);
    expect(t.threads.unsynced(id(1))).toBe(false);
  });

  it('survives a reload: the queue is read back and sent', async () => {
    const s = storage();
    const first = setup('u:me@example.com', s);
    first.state.down = true;
    first.threads.save(id(1), body(), { flush: true });
    await tick(0);
    first.threads.dispose();
    const second = setup('u:me@example.com', s);
    await tick(0);
    expect(second.server.has(id(1))).toBe(true);
  });

  it('takes the server\'s time for the thread after a save so the order matches other devices', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(), { flush: true });
    await tick(0);
    expect(t.threads.list()[0]!.updatedAt).toBe(t.server.get(id(1))!.updatedAt);
  });

  it('shows a refused thread as not saved with a reason, and offers it again after a delete (AC-13)', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(1, 'Existing'), { flush: true });
    await tick(0);
    t.state.limit = true;
    t.threads.save(id(2), body(2, 'One too many'), { flush: true });
    await tick(0);
    expect(t.threads.problem()).toBe(LIMIT_PROBLEM);
    expect(t.threads.list().find((x) => x.id === id(2))?.problem).toBe(LIMIT_PROBLEM);
    expect(t.threads.pending()).toBe(0);
    await t.threads.remove(id(1));
    t.state.limit = false;
    await tick(0);
    expect(t.server.has(id(2))).toBe(true);
    expect(t.threads.problem()).toBeUndefined();
  });

  it('does not retry a request the server refused, and does retry a busy one', async () => {
    const t = setup('u:me@example.com');
    t.state.failWith = { kind: 'http', status: 413, message: 'big' };
    t.threads.save(id(1), body(), { flush: true });
    await tick(120_000);
    expect(t.calls.filter((c) => c.op === 'put')).toHaveLength(1);
    const busy = setup('u:me@example.com');
    busy.state.failWith = { kind: 'rate_limited', status: 429, message: 'slow', retryAfterSec: 5 };
    busy.threads.save(id(1), body(), { flush: true });
    await tick(4900);
    expect(busy.calls.filter((c) => c.op === 'put')).toHaveLength(1);
    await tick(200);
    expect(busy.calls.filter((c) => c.op === 'put')).toHaveLength(2);
  });
});

describe('listing from the server (AC-9)', () => {
  const seed = (t: ReturnType<typeof setup>, n: number, base = 6_000_000) => {
    for (let i = 0; i < n; i++) t.server.set(id(i), { body: body(2, `Server ${i}`), updatedAt: base + i });
  };

  it('fills an empty device from the first page and loads more on request', async () => {
    const t = setup('u:me@example.com');
    seed(t, 5);
    t.state.pageSize = 2;
    expect(await t.threads.refresh()).toBe('ok');
    expect(t.threads.list().map((x) => x.title)).toEqual(['Server 4', 'Server 3']);
    expect(t.threads.hasMore()).toBe(true);
    await t.threads.loadMore();
    await t.threads.loadMore();
    expect(t.threads.list().map((x) => x.title)).toEqual(['Server 4', 'Server 3', 'Server 2', 'Server 1', 'Server 0']);
    expect(t.threads.hasMore()).toBe(false);
  });

  it('reports offline and leaves the local list alone', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(1, 'Mine'));
    t.state.down = true;
    expect(await t.threads.refresh()).toBe('offline');
    expect(t.threads.list().map((x) => x.title)).toEqual(['Mine']);
  });

  it('keeps a change that is waiting to be sent over what the server has', async () => {
    const t = setup('u:me@example.com');
    seed(t, 1);
    await t.threads.refresh();
    t.state.down = true;
    await t.threads.rename(id(0), 'Renamed here');
    t.state.down = false;
    await t.threads.refresh();
    expect(t.threads.list()[0]!.title).toBe('Renamed here');
  });

  it('removes a thread another device deleted, but only once the whole list was read or the thread is inside the page', async () => {
    const t = setup('u:me@example.com');
    seed(t, 4);
    await t.threads.refresh();
    t.server.delete(id(3));
    await t.threads.refresh();
    expect(t.threads.list().map((x) => x.id)).not.toContain(id(3));

    // A thread older than the page that was read says nothing about it being gone.
    const small = setup('u:me@example.com');
    seed(small, 4);
    await small.threads.refresh();
    small.state.pageSize = 2;
    small.server.delete(id(0));
    await small.threads.refresh();
    expect(small.threads.list().map((x) => x.id)).toContain(id(0));
    await small.threads.loadMore();
    expect(small.threads.list().map((x) => x.id)).not.toContain(id(0));
  });

  it('does not remove a thread that was saved while the list was on its way', async () => {
    const t = setup('u:me@example.com');
    seed(t, 2);
    await t.threads.refresh();
    const original = t.api.list;
    t.api.list = async (e, o) => {
      const r = await original(e, o);
      // The save lands after the server built this page.
      t.threads.save(id(9), body(1, 'Just now'), { flush: true });
      await tick(0);
      return r;
    };
    await t.threads.refresh();
    expect(t.threads.list().map((x) => x.id)).toContain(id(9));
  });

  it('opens a thread that is only on the server and keeps a copy', async () => {
    const t = setup('u:me@example.com');
    seed(t, 1);
    expect((await t.threads.load(id(0)))?.topic).toBe('Server 0');
    t.state.down = true;
    expect((await t.threads.load(id(0)))?.topic).toBe('Server 0');
    expect(await t.threads.load(id(7))).toBeUndefined();
  });
});

describe('rename and delete (AC-10)', () => {
  it('renames from the local copy and sends it as a save, and keeps the title across later saves', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(2, 'Water cycle'), { flush: true });
    await t.threads.rename(id(1), '  My   water   notes ');
    await tick(0);
    expect(t.threads.list()[0]!.title).toBe('My water notes');
    expect(t.server.get(id(1))!.body.topic).toBe('My water notes');
    t.threads.save(id(1), body(4, 'Water cycle'), { flush: true });
    await tick(0);
    expect(t.server.get(id(1))!.body.topic).toBe('My water notes');
  });

  it('renames a thread whose body is only on the server by reading it first', async () => {
    const t = setup('u:me@example.com');
    t.server.set(id(1), { body: body(3, 'Old title'), updatedAt: 6_000_000 });
    await t.threads.refresh();
    await t.threads.rename(id(1), 'New title');
    expect(t.threads.list()[0]!.title).toBe('New title');
    await tick(0);
    expect(t.server.get(id(1))!.body).toMatchObject({ topic: 'New title' });
    expect(t.server.get(id(1))!.body.turns).toHaveLength(3);
  });

  it('keeps a rename and retries it when the server cannot be reached', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(2, 'Water cycle'), { flush: true });
    await tick(0);
    t.state.down = true;
    await t.threads.rename(id(1), 'Offline name');
    await tick(5000);
    expect(t.threads.list()[0]).toMatchObject({ title: 'Offline name', unsynced: true });
    t.state.down = false;
    await tick(60_000);
    expect(t.server.get(id(1))!.body.topic).toBe('Offline name');
  });

  it('ignores a blank rename and a rename of an unknown thread', async () => {
    const t = setup();
    t.threads.save(id(1), body(2, 'Keep me'));
    await t.threads.rename(id(1), '   ');
    await t.threads.rename(id(9), 'ghost');
    expect(t.threads.list().map((x) => x.title)).toEqual(['Keep me']);
  });

  it('deletes on the server and locally, and a thread the server never had counts as deleted', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(), { flush: true });
    await tick(0);
    await t.threads.remove(id(1));
    await tick(0);
    expect(t.server.has(id(1))).toBe(false);
    expect(t.threads.list()).toEqual([]);
    expect(await t.threads.load(id(1))).toBeUndefined();
    expect([...t.store.data.keys()].some((k) => k.includes(id(1)))).toBe(false);
  });

  it('keeps a delete and retries it when offline, and a save queued before it is not sent after it', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(), { flush: true });
    await tick(0);
    t.state.down = true;
    t.threads.save(id(1), body(5));
    await t.threads.remove(id(1));
    t.state.down = false;
    await tick(60_000);
    expect(t.server.has(id(1))).toBe(false);
    expect(t.calls.filter((c) => c.op === 'put')).toHaveLength(1);
  });
});

describe('identities (SEM-201)', () => {
  it('keeps each identity\'s threads and queue apart, and never sends one identity\'s queue as another', async () => {
    const t = setup('guest');
    t.state.down = true;
    t.threads.save(id(1), body(2, 'Guest chat'), { flush: true });
    await tick(0);
    t.threads.setIdentity('u:ann@example.com');
    expect(t.threads.list()).toEqual([]);
    expect(t.threads.pending()).toBe(0);
    t.state.down = false;
    await tick(120_000);
    // The guest's save waits for the guest. It was not sent under the account.
    expect(t.calls.filter((c) => c.op === 'put' && c.expect === 'user')).toHaveLength(0);
    t.threads.save(id(2), body(2, 'Ann chat'));
    expect(t.threads.list().map((x) => x.title)).toEqual(['Ann chat']);
    expect(await t.threads.load(id(1))).toBeUndefined();
    t.threads.setIdentity('guest');
    expect(t.threads.list().map((x) => x.title)).toEqual(['Guest chat']);
    await tick(60_000);
    expect(t.calls.some((c) => c.op === 'put' && c.expect === 'guest' && c.id === id(1))).toBe(true);
  });
});

describe('guest threads move to the account (AC-8)', () => {
  it('queues every guest thread under the account without replacing, then clears the guest copies', async () => {
    const t = setup('guest');
    t.threads.save(id(1), body(2, 'First'));
    t.threads.save(id(2), body(3, 'Second'));
    t.threads.setIdentity('u:me@example.com');
    expect(t.threads.migrateGuest()).toBe(2);
    expect(t.threads.list().map((x) => x.title).sort()).toEqual(['First', 'Second']);
    await tick(0);
    expect(t.calls.filter((c) => c.op === 'put').map((c) => [c.expect, c.create])).toEqual([['user', true], ['user', true]]);
    expect(t.server.size).toBe(2);
    expect([...t.store.data.keys()].filter((k) => k.includes('.guest'))).toEqual([]);
    t.threads.setIdentity('guest');
    expect(t.threads.list()).toEqual([]);
  });

  it('leaves a thread with the same id on the account as it is, here and on the server', async () => {
    const t = setup('u:me@example.com');
    t.threads.save(id(1), body(2, 'Account copy'), { flush: true });
    await tick(0);
    t.threads.setIdentity('guest');
    t.threads.save(id(1), body(9, 'Guest copy'));
    t.threads.setIdentity('u:me@example.com');
    expect(t.threads.migrateGuest()).toBe(0);
    expect(t.threads.list()[0]!.title).toBe('Account copy');
    expect(t.server.get(id(1))!.body.topic).toBe('Account copy');
  });

  it('counts an upload that finds the thread already there as done', async () => {
    const t = setup('guest');
    t.threads.save(id(1), body(2, 'Guest copy'));
    t.threads.setIdentity('u:me@example.com');
    t.server.set(id(1), { body: body(1, 'Already there'), updatedAt: 6_000_000 });
    t.threads.migrateGuest();
    await tick(0);
    expect(t.threads.pending()).toBe(0);
    expect(t.server.get(id(1))!.body.topic).toBe('Already there');
  });

  it('keeps the moved threads queued when the upload fails and sends them later', async () => {
    const t = setup('guest');
    t.threads.save(id(1), body());
    t.threads.setIdentity('u:me@example.com');
    t.state.down = true;
    t.threads.migrateGuest();
    await tick(10_000);
    expect(t.threads.pending()).toBe(1);
    t.state.down = false;
    await tick(60_000);
    expect(t.server.has(id(1))).toBe(true);
  });

  it('does nothing for a guest or when there is nothing to move', () => {
    expect(setup('guest').threads.migrateGuest()).toBe(0);
    expect(setup('u:me@example.com').threads.migrateGuest()).toBe(0);
  });
});

describe('clearing local data', () => {
  it('forgets one identity\'s threads, bodies and queue, and no other', async () => {
    const t = setup('u:me@example.com');
    t.state.down = true;
    t.threads.save(id(1), body(), { flush: true });
    t.threads.setIdentity('guest');
    t.threads.save(id(2), body());
    t.threads.clearLocal('u:me@example.com');
    expect([...t.store.data.keys()].filter((k) => k.includes('me@example.com'))).toEqual([]);
    expect(t.threads.list().map((x) => x.id)).toEqual([id(2)]);
  });

  it('stops sending the current identity\'s queue when it is cleared (PR-9)', async () => {
    const t = setup('u:me@example.com');
    t.state.down = true;
    t.threads.save(id(1), body(), { flush: true });
    await tick(0);
    t.threads.clearLocal('u:me@example.com');
    t.state.down = false;
    await tick(120_000);
    expect(t.server.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('local limits and storage', () => {
  it('keeps at most 50 guest threads, each with its body, and drops older ones only after they are saved', async () => {
    const t = setup();
    for (let i = 0; i < 55; i++) t.threads.save(id(i), body(1, `t${i}`));
    // Everything is still waiting for the server, so nothing is dropped yet.
    expect(t.threads.list()).toHaveLength(55);
    await tick(5000);
    t.threads.save(id(55), body(1, 't55'), { flush: true });
    await tick(0);
    t.threads.save(id(56), body(1, 't56'));
    expect(t.threads.list()).toHaveLength(51);
    expect([...t.store.data.keys()].filter((k) => k.startsWith('explaingpt.thread.guest.')).length).toBe(51);
  });

  it('keeps the newest 30 bodies of a signed-in user but never one that is waiting to be sent', async () => {
    const t = setup('u:me@example.com');
    t.state.down = true;
    for (let i = 0; i < 40; i++) t.threads.save(id(i), body(1, `t${i}`));
    expect(t.threads.list()).toHaveLength(40);
    expect([...t.store.data.keys()].filter((k) => k.startsWith('explaingpt.thread.u:')).length).toBe(40);
    t.state.down = false;
    await tick(120_000);
    t.threads.save(id(40), body(1, 't40'));
    expect([...t.store.data.keys()].filter((k) => k.startsWith('explaingpt.thread.u:')).length).toBeLessThanOrEqual(31);
    expect(t.threads.list()).toHaveLength(41);
  });

  it('survives a corrupt index and drops bad entries', () => {
    const t = setup();
    t.store.data.set('explaingpt.threads.guest', '{nope');
    expect(t.threads.list()).toEqual([]);
    t.store.data.set('explaingpt.threads.guest', JSON.stringify([{ id: 'x', title: 1 }, { id: id(1), title: 'ok', count: 1, updatedAt: 5 }, 7]));
    expect(t.threads.list().map((x) => x.id)).toEqual([id(1)]);
  });

  it('works with no storage at all', () => {
    const mem = createThreadStore(fakeApi().api, null);
    mem.save(id(1), body());
    expect(mem.list()).toHaveLength(1);
  });

  it('tells subscribers when the list or a mark changes, and stops after unsubscribe', async () => {
    const t = setup('u:me@example.com');
    const fn = vi.fn();
    const off = t.threads.subscribe(fn);
    t.threads.save(id(1), body(), { flush: true });
    expect(fn).toHaveBeenCalled();
    await tick(0);
    const count = fn.mock.calls.length;
    off();
    t.threads.save(id(2), body());
    expect(fn.mock.calls.length).toBe(count);
  });
});

describe('cleanTitle', () => {
  it('collapses spaces, trims, caps the length and falls back when empty', () => {
    expect(cleanTitle('  a   b  ')).toBe('a b');
    expect(cleanTitle('x'.repeat(200))).toHaveLength(THREAD_TITLE_MAX);
    expect(cleanTitle('   ')).toBe('New chat');
    expect(cleanTitle('', 'kept')).toBe('kept');
  });
});

export type { ThreadStore };
