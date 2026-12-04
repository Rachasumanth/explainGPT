import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fakeTable } from './fake-table';
import { dynamoSessionStore, memorySessionStore, type SessionStore } from './session-store';

// INV-AC-1 and INV-AC-2 hold for both stores: the memory one the handlers tests use and the DynamoDB one against a fake table.
const makers: Array<[string, () => SessionStore]> = [
  ['memory', () => memorySessionStore()],
  ['dynamo', () => dynamoSessionStore('t', fakeTable().client as any, 'idx')],
];

const T0 = 1_700_000_000_000;
const ids = ['session-aaaa', 'session-bbbb', 'session-cccc', 'session-dddd', 'session-eeee'];
const users = ['user:a', 'user:b', 'guest:c'];
const kind = (u: string) => (u.startsWith('guest:') ? {} : { permanent: true });

type Op =
  | { op: 'save'; user: number; id: number; topic: string; dt: number }
  | { op: 'delete'; user: number; id: number }
  | { op: 'purge'; user: number };

const opArb: fc.Arbitrary<Op> = fc.oneof(
  { weight: 5, arbitrary: fc.record({ op: fc.constant('save' as const), user: fc.nat(2), id: fc.nat(4), topic: fc.string({ maxLength: 20 }), dt: fc.nat(2) }) },
  { weight: 2, arbitrary: fc.record({ op: fc.constant('delete' as const), user: fc.nat(2), id: fc.nat(4) }) },
  { weight: 1, arbitrary: fc.record({ op: fc.constant('purge' as const), user: fc.nat(2) }) },
);

async function all(store: SessionStore, user: string, limit: number, nowMs: number) {
  const out: Array<{ sessionId: string; title: string; updatedAt: number }> = [];
  let cursor: string | undefined;
  do {
    const page = await store.list(user, { limit, cursor, nowMs, ...kind(user) });
    out.push(...page.threads);
    cursor = page.next;
  } while (cursor);
  return out;
}

describe.each(makers)('%s store invariants', (_name, make) => {
  it('INV-AC-1: no operation by one user reads or changes another user\'s items', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(opArb, { maxLength: 40 }), fc.integer({ min: 1, max: 4 }), async (ops, limit) => {
        const store = make();
        const model = new Map<string, Map<string, { topic: string; at: number }>>(users.map((u) => [u, new Map()]));
        let now = T0;
        for (const o of ops) {
          const user = users[o.user]!;
          const before = new Map<string, string>();
          for (const other of users.filter((u) => u !== user)) before.set(other, JSON.stringify(await all(store, other, limit, now)));

          if (o.op === 'save') {
            now += o.dt;
            await store.put(user, ids[o.id]!, { topic: o.topic, turns: [] }, now, kind(user));
            model.get(user)!.set(ids[o.id]!, { topic: o.topic, at: now });
          } else if (o.op === 'delete') {
            const had = model.get(user)!.delete(ids[o.id]!);
            expect(await store.remove(user, ids[o.id]!)).toBe(had);
          } else {
            await store.purge(user);
            model.get(user)!.clear();
          }

          for (const [other, snapshot] of before) expect(JSON.stringify(await all(store, other, limit, now))).toBe(snapshot);
          // The caller sees exactly its own items, newest first.
          const mine = [...model.get(user)!].sort(([ia, a], [ib, b]) => b.at - a.at || (ia < ib ? 1 : -1)).map(([id]) => id);
          expect((await all(store, user, limit, now)).map((t) => t.sessionId)).toEqual(mine);
          for (const id of ids) {
            const found = await store.get(user, id, now);
            expect(!!found).toBe(model.get(user)!.has(id));
            // A thread is never readable under another user's partition.
            for (const other of users.filter((u) => u !== user)) expect(!!(await store.get(other, id, now))).toBe(model.get(other)!.has(id));
          }
        }
      }),
      { numRuns: 60 },
    );
  }, 60_000);

  it('INV-AC-2: pages hold every thread exactly once, newest first, and add up to the total', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.nat(30), { maxLength: 120 }), fc.integer({ min: 1, max: 50 }), async (offsets, limit) => {
        const store = make();
        const expected = new Map<string, number>();
        for (const [n, off] of offsets.entries()) {
          const id = `session-${String(n).padStart(4, '0')}`;
          await store.put('user:a', id, { topic: `t${n}`, turns: [] }, T0 + off, { permanent: true });
          expected.set(id, T0 + off);
        }
        const pages: Array<Array<{ sessionId: string; updatedAt: number }>> = [];
        let cursor: string | undefined;
        do {
          const page = await store.list('user:a', { limit, cursor, nowMs: T0 + 1000, permanent: true });
          expect(page.threads.length).toBeLessThanOrEqual(limit);
          // A page that says there is more must have been full, or the caller would stop early.
          if (page.next) expect(page.threads.length).toBe(limit);
          pages.push(page.threads);
          cursor = page.next;
        } while (cursor);

        const flat = pages.flat();
        expect(pages.reduce((n, p) => n + p.length, 0)).toBe(expected.size);
        expect(new Set(flat.map((t) => t.sessionId)).size).toBe(flat.length);
        expect(new Set(flat.map((t) => t.sessionId))).toEqual(new Set(expected.keys()));
        for (const t of flat) expect(t.updatedAt).toBe(expected.get(t.sessionId));
        for (let i = 1; i < flat.length; i++) {
          const a = flat[i - 1]!;
          const b = flat[i]!;
          expect(a.updatedAt > b.updatedAt || (a.updatedAt === b.updatedAt && a.sessionId > b.sessionId)).toBe(true);
        }
      }),
      { numRuns: 40 },
    );
  }, 60_000);

  it('INV-AC-1: a cursor from one user cannot be used to read another user\'s list', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 2, max: 12 }), async (n) => {
        const store = make();
        for (let i = 0; i < n; i++) {
          await store.put('user:a', `session-a${String(i).padStart(3, '0')}`, { topic: 'a', turns: [] }, T0 + i, { permanent: true });
          await store.put('user:b', `session-b${String(i).padStart(3, '0')}`, { topic: 'b', turns: [] }, T0 + i, { permanent: true });
        }
        const first = await store.list('user:a', { limit: 1, nowMs: T0 + 100, permanent: true });
        expect(first.next).toBeDefined();
        const replay = await store.list('user:b', { limit: 50, cursor: first.next, nowMs: T0 + 100, permanent: true });
        expect(replay.threads.every((t) => t.sessionId.startsWith('session-b'))).toBe(true);
      }),
      { numRuns: 15 },
    );
  });
});
