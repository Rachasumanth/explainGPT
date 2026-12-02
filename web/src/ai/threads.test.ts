import { describe, expect, it, vi } from 'vitest';
import type { SessionBody } from '../lib/schema';
import { cleanTitle, createThreadStore, THREAD_TITLE_MAX, type ThreadStorage } from './sessions';

function storage(): ThreadStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const body = (n = 2, topic = 'Water cycle'): SessionBody => ({ topic, turns: Array.from({ length: n }, (_, i) => ({ role: i % 2 ? 'teacher' : 'student', text: `m${i}`, at: i })) });
const id = (n: number) => `thread-${String(n).padStart(4, '0')}`;

function setup(over: { putOk?: boolean } = {}) {
  const put = vi.fn(async (_id: string, _b: SessionBody) => (over.putOk === false ? ({ ok: false, error: { kind: 'network', message: 'x' } } as const) : ({ ok: true } as const)));
  const get = vi.fn(async (_id: string) => ({ ok: false, error: { kind: 'http', message: 'x' } }) as never);
  let t = 1000;
  const store = storage();
  const threads = createThreadStore({ putSession: put as never, getSession: get }, store, 'guest', () => ++t);
  return { threads, put, get, store };
}

describe('thread store', () => {
  it('lists saved threads newest first with title, count and date', async () => {
    const { threads } = setup();
    await threads.save(id(1), body(2, 'First'));
    await threads.save(id(2), body(5, 'Second'));
    await threads.save(id(1), body(3, 'First'));
    expect(threads.list().map((t) => [t.id, t.title, t.count])).toEqual([[id(1), 'First', 3], [id(2), 'Second', 5]]);
    expect(threads.list()[0]!.updatedAt).toBeGreaterThan(threads.list()[1]!.updatedAt);
  });

  it('sends each save through the sessions API and reports the mode', async () => {
    const { threads, put } = setup();
    expect(await threads.save(id(1), body())).toBe('remote');
    expect(put).toHaveBeenCalledWith(id(1), expect.objectContaining({ topic: 'Water cycle' }));
    const offline = setup({ putOk: false });
    expect(await offline.threads.save(id(1), body())).toBe('local');
    // Offline, the thread is still listed and opens from the local copy.
    expect(offline.threads.list()).toHaveLength(1);
    expect((await offline.threads.load(id(1)))?.turns).toHaveLength(2);
  });

  it('keeps a renamed title across later saves and sends it as the topic', async () => {
    const { threads, put } = setup();
    await threads.save(id(1), body(2, 'Water cycle'));
    await threads.rename(id(1), '  My   water   notes ');
    expect(threads.list()[0]!.title).toBe('My water notes');
    await threads.save(id(1), body(4, 'Water cycle'));
    expect(threads.list()[0]!.title).toBe('My water notes');
    expect(put).toHaveBeenLastCalledWith(id(1), expect.objectContaining({ topic: 'My water notes' }));
  });

  it('ignores a blank rename and a rename of an unknown thread', async () => {
    const { threads } = setup();
    await threads.save(id(1), body(2, 'Keep me'));
    await threads.rename(id(1), '   ');
    await threads.rename(id(9), 'ghost');
    expect(threads.list().map((t) => t.title)).toEqual(['Keep me']);
  });

  it('deletes locally and blanks the server copy', async () => {
    const { threads, put, store } = setup();
    await threads.save(id(1), body());
    await threads.remove(id(1));
    expect(threads.list()).toEqual([]);
    expect(await threads.load(id(1))).toBeUndefined();
    expect([...store.data.keys()].some((k) => k.includes(id(1)))).toBe(false);
    expect(put).toHaveBeenLastCalledWith(id(1), { topic: '', turns: [] });
  });

  it('keeps each identity\'s threads apart (SEM-201)', async () => {
    const { threads } = setup();
    await threads.save(id(1), body(2, 'Guest chat'));
    threads.setIdentity('u:ann@example.com');
    expect(threads.list()).toEqual([]);
    await threads.save(id(2), body(2, 'Ann chat'));
    expect(threads.list().map((t) => t.title)).toEqual(['Ann chat']);
    expect(await threads.load(id(1))).toBeUndefined();
    threads.setIdentity('guest');
    expect(threads.list().map((t) => t.title)).toEqual(['Guest chat']);
  });

  it('survives a corrupt index and drops bad entries', () => {
    const { threads, store } = setup();
    store.data.set('explaingpt.threads.guest', '{nope');
    expect(threads.list()).toEqual([]);
    store.data.set('explaingpt.threads.guest', JSON.stringify([{ id: 'x', title: 1 }, { id: id(1), title: 'ok', count: 1, updatedAt: 5 }, 7]));
    expect(threads.list().map((t) => t.id)).toEqual([id(1)]);
  });

  it('works with no storage at all and keeps at most 50 threads', async () => {
    const mem = createThreadStore({ putSession: (async () => ({ ok: true })) as never, getSession: (async () => ({ ok: false })) as never }, null);
    await mem.save(id(1), body());
    expect(mem.list()).toHaveLength(1);
    const { threads, store } = setup();
    for (let i = 0; i < 55; i++) await threads.save(id(i), body(1, `t${i}`));
    expect(threads.list()).toHaveLength(50);
    expect(threads.list()[0]!.title).toBe('t54');
    expect([...store.data.keys()].filter((k) => k.startsWith('explaingpt.thread.guest.')).length).toBe(50);
  });

  it('tells subscribers when the list changes', async () => {
    const { threads } = setup();
    const fn = vi.fn();
    const off = threads.subscribe(fn);
    await threads.save(id(1), body());
    await threads.rename(id(1), 'x y z');
    await threads.remove(id(1));
    off();
    await threads.save(id(2), body());
    expect(fn).toHaveBeenCalledTimes(3);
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
