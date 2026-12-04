import { z } from 'zod';
import { SessionBodySchema, type SessionBody } from '../lib/schema';
import { createOutbox, type Op, type Outbox, type OutboxTimers, type SendResult } from './outbox';
import type { ApiResult, Expect, ThreadsApi } from './threads-api';

// Chat threads. The server is the source of truth for a signed-in user, and the local copy is what opens when the
// server cannot be reached. Every change is written locally first and goes out through the outbox (AC-7, AC-10, AC-14).

export interface ThreadMeta {
  id: string;
  title: string;
  /** Messages in the thread. */
  count: number;
  updatedAt: number;
  /** Set by the store: a change to this thread has not reached the server yet. */
  unsynced?: boolean;
  /** Set by the store: the server refused this thread. Shown next to it. */
  problem?: string;
}

export interface ThreadStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveOptions {
  title?: string;
  /** Send now instead of after the 2 second debounce. Used at the end of a beat (AC-7). */
  flush?: boolean;
}

export interface ThreadStore {
  list(): ThreadMeta[];
  /** Writes the local copy and the index at once. The server copy follows after the debounce. */
  save(id: string, body: SessionBody, opts?: SaveOptions): void;
  /** Local copy first, then the server. */
  load(id: string): Promise<SessionBody | undefined>;
  rename(id: string, title: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** Reads the first page from the server and merges it into the list. `offline` when it could not be reached. */
  refresh(): Promise<'ok' | 'offline'>;
  hasMore(): boolean;
  loadMore(): Promise<void>;
  /** Changes not yet on the server. */
  pending(): number;
  /** This thread has a change the server does not have yet. */
  unsynced(id: string): boolean;
  /** Why a thread was refused, in words for the student. */
  problem(): string | undefined;
  /** Sends everything queued and waits at most `timeoutMs`. */
  flush(timeoutMs?: number): Promise<void>;
  /** Try the queue again now, for example when the browser comes back online. */
  kick(): void;
  /** Switch to another person's threads (sign-in or sign-out). Other identities' threads stay out of reach (SEM-201). */
  setIdentity(key: string): void;
  /** Moves the guest's local threads into the current account without replacing anything there (AC-8). Returns how many. */
  migrateGuest(): number;
  /** While locked nothing is queued for the server. Used during account deletion so a late save cannot recreate data. */
  lock(on: boolean): void;
  /** Forgets one identity's local threads, bodies and queue, for sign-out and account deletion. */
  clearLocal(key: string): void;
  subscribe(fn: () => void): () => void;
  dispose(): void;
}

export const THREAD_TITLE_MAX = 60;
export const LIMIT_PROBLEM = 'Not saved. You have 200 chats, so delete an old chat first.';
const REJECTED_PROBLEM = 'Not saved. The server refused this chat.';
const SAVE_DEBOUNCE_MS = 2000;
const FLUSH_TIMEOUT_MS = 4000;
// Guests keep every thread in full, because their server copies cannot be read once they sign in. A signed-in user
// keeps the newest bodies for offline use and reads the rest from the server.
const LIMITS = { guest: { threads: 50, bodies: 50 }, user: { threads: 200, bodies: 30 } } as const;

const threadMetaSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  title: z.string().max(500),
  count: z.number().int().nonnegative(),
  updatedAt: z.number().nonnegative(),
  problem: z.string().max(200).optional(),
});

export function cleanTitle(raw: string, fallback = 'New chat'): string {
  const t = raw.replace(/\s+/g, ' ').trim().slice(0, THREAD_TITLE_MAX).trim();
  return t || fallback;
}

export interface ThreadStoreDeps {
  now?: () => number;
  timers?: OutboxTimers;
}

export function createThreadStore(api: ThreadsApi, storage: ThreadStorage | null | undefined, identity = 'guest', deps: ThreadStoreDeps = {}): ThreadStore {
  const now = deps.now ?? (() => Date.now());
  let who = identity;
  let next: string | undefined;
  let locked = false;
  // Threads saved or confirmed while a list request was out. That request cannot say anything about them.
  const touched = new Set<string>();
  // What the server listed since the last refresh, over all the pages read so far.
  const serverSeen = new Set<string>();
  const listeners = new Set<() => void>();
  const memory = new Map<string, string>();

  const read = (k: string): string | null => {
    try {
      return storage ? storage.getItem(k) : (memory.get(k) ?? null);
    } catch {
      // Storage is blocked or full. The copy kept in memory for this visit is used instead.
      return memory.get(k) ?? null;
    }
  };
  const write = (k: string, v: string | null) => {
    try {
      if (!storage) throw new Error('none');
      if (v === null) storage.removeItem(k);
      else storage.setItem(k, v);
    } catch {
      // Same reason as `read`, and also the case of no storage at all: keep the value for this visit.
      if (v === null) memory.delete(k);
      else memory.set(k, v);
    }
  };

  const kindOf = (key: string): 'guest' | 'user' => (key === 'guest' ? 'guest' : 'user');
  const expectFor = (key: string): Expect => kindOf(key);
  const indexKey = (key = who) => `explaingpt.threads.${key}`;
  const bodyKey = (id: string, key = who) => `explaingpt.thread.${key}.${id}`;
  const outboxKey = (key = who) => `explaingpt.outbox.${key}`;

  const changed = () => {
    for (const fn of [...listeners]) fn();
  };

  function readIndex(key = who): ThreadMeta[] {
    try {
      const raw = JSON.parse(read(indexKey(key)) ?? '[]') as unknown;
      if (!Array.isArray(raw)) return [];
      const out: ThreadMeta[] = [];
      for (const item of raw) {
        const parsed = threadMetaSchema.safeParse(item);
        if (parsed.success) out.push(parsed.data);
      }
      return out;
    } catch {
      // An unreadable index counts as no saved chats. The next save or refresh writes a fresh one.
      return [];
    }
  }

  function readBody(id: string, key = who): SessionBody | undefined {
    const raw = read(bodyKey(id, key));
    if (!raw) return undefined;
    try {
      return SessionBodySchema.parse(JSON.parse(raw));
    } catch {
      // A damaged copy is as good as none. The server copy is read instead.
      return undefined;
    }
  }

  function writeIndex(items: ThreadMeta[]) {
    const limits = LIMITS[kindOf(who)];
    const sorted = [...items].sort((a, b) => b.updatedAt - a.updatedAt || (a.id < b.id ? 1 : -1));
    const protectedIds = (id: string, m?: ThreadMeta) => outbox.has(id) || !!m?.problem;
    sorted.slice(limits.threads).forEach((old) => {
      if (!protectedIds(old.id, old)) write(bodyKey(old.id), null);
    });
    // A thread past the cap that is still waiting to be saved stays, so nothing the student wrote is dropped quietly.
    const kept = sorted.filter((m, i) => i < limits.threads || protectedIds(m.id, m));
    kept.slice(limits.bodies).forEach((m) => {
      if (!protectedIds(m.id, m)) write(bodyKey(m.id), null);
    });
    write(indexKey(), JSON.stringify(kept));
  }

  const patchMeta = (id: string, fn: (m: ThreadMeta) => ThreadMeta) => writeIndex(readIndex().map((m) => (m.id === id ? fn(m) : m)));

  // ---- sending ---------------------------------------------------------------------------------------------

  function classify(r: ApiResult<object>, o: { existsIsDone?: boolean } = {}): SendResult {
    if (r.ok) return 'done';
    const { kind, status, code, retryAfterSec } = r.error;
    if (status === 409 && code === 'exists') return o.existsIsDone ? 'done' : { drop: true, reason: 'exists' };
    if (status === 409 && code === 'thread_limit') return { drop: true, reason: 'thread_limit' };
    if (kind === 'rate_limited') return { retry: true, afterMs: retryAfterSec ? retryAfterSec * 1000 : undefined };
    // The request itself was refused. Sending it again would be refused again.
    if (kind === 'http' && status !== undefined && status >= 400 && status < 500 && status !== 408) return { drop: true, reason: 'rejected' };
    return { retry: true };
  }

  function makeOutbox(key: string): Outbox {
    return createOutbox({
      storage: { read: () => read(outboxKey(key)), write: (v) => write(outboxKey(key), v) },
      timers: deps.timers,
      now,
      onChange: changed,
      onDrop: (op, reason) => {
        if (key !== who) return;
        patchMeta(op.id, (m) => ({ ...m, problem: reason === 'thread_limit' ? LIMIT_PROBLEM : REJECTED_PROBLEM }));
        changed();
      },
      send: (op) => send(op, key),
    });
  }

  async function send(op: Op, key: string): Promise<SendResult> {
    const expect = expectFor(key);
    if (op.kind === 'delete') {
      const r = await api.remove(expect, op.id);
      return classify(r);
    }
    if (op.kind === 'rename') {
      const got = await api.get(expect, op.id);
      if (!got.ok) return got.error.status === 404 ? { drop: true, reason: 'gone' } : classify(got);
      return classify(await api.put(expect, op.id, { ...got.session, topic: op.title ?? got.session.topic }));
    }
    const body = readBody(op.id, key);
    // The copy was evicted or the thread was deleted since the save was queued.
    if (!body) return { drop: true, reason: 'gone' };
    const before = key === who ? readIndex().find((m) => m.id === op.id)?.updatedAt : undefined;
    const r = await api.put(expect, op.id, body, { create: op.create });
    if (r.ok && key === who) {
      touched.add(op.id);
      // Take the server's time, so the order matches what other devices see. A newer local change keeps its own.
      const meta = readIndex().find((m) => m.id === op.id);
      if (meta && meta.updatedAt === before && r.updatedAt > 0) patchMeta(op.id, (m) => ({ ...m, updatedAt: r.updatedAt }));
    }
    return classify(r, { existsIsDone: op.create });
  }

  let outbox = makeOutbox(who);
  const queue: Outbox['enqueue'] = (change) => {
    if (!locked) outbox.enqueue(change);
  };

  // ---- merging the server list -----------------------------------------------------------------------------

  function merge(server: Array<{ sessionId: string; title: string; messageCount: number; updatedAt: number }>, complete: boolean) {
    for (const s of server) serverSeen.add(s.sessionId);
    const local = new Map(readIndex().map((m) => [m.id, m]));
    for (const s of server) {
      const mine = local.get(s.sessionId);
      // A change waiting to be sent is newer than anything the server has.
      if (mine && (outbox.has(s.sessionId) || mine.problem)) continue;
      local.set(s.sessionId, { id: s.sessionId, title: s.title, count: s.messageCount, updatedAt: s.updatedAt });
    }
    const oldest = server.reduce((lo, s) => Math.min(lo, s.updatedAt), Infinity);
    for (const [id, m] of local) {
      if (serverSeen.has(id) || outbox.has(id) || m.problem || touched.has(id)) continue;
      // The server did not list it. Either it was deleted somewhere else, or it is older than this page.
      if (complete || m.updatedAt > oldest) {
        local.delete(id);
        write(bodyKey(id), null);
      }
    }
    writeIndex([...local.values()]);
  }

  function clearLocal(key: string) {
    for (const m of readIndex(key)) write(bodyKey(m.id, key), null);
    write(indexKey(key), null);
    write(outboxKey(key), null);
    if (key === who) outbox.clear();
    changed();
  }

  // ---- the store -------------------------------------------------------------------------------------------

  return {
    list: () =>
      readIndex()
        .sort((a, b) => b.updatedAt - a.updatedAt || (a.id < b.id ? 1 : -1))
        .map((m) => ({ ...m, ...(outbox.has(m.id) ? { unsynced: true } : {}) })),

    save(id, body, opts = {}) {
      const index = readIndex();
      const existing = index.find((t) => t.id === id);
      const title = cleanTitle(opts.title ?? existing?.title ?? body.topic);
      const stored: SessionBody = { ...body, topic: title };
      touched.add(id);
      write(bodyKey(id), JSON.stringify(stored));
      queue({ kind: 'put', id, delayMs: opts.flush ? 0 : SAVE_DEBOUNCE_MS });
      writeIndex([...index.filter((t) => t.id !== id), { id, title, count: body.turns.length, updatedAt: now() }]);
      changed();
    },

    async load(id) {
      // The local copy is written before every send, so on this device it is never older than the server copy.
      const local = readBody(id);
      if (local) return local;
      const me = who;
      const r = await api.get(expectFor(me), id);
      if (!r.ok) return undefined;
      if (me === who) write(bodyKey(id), JSON.stringify(r.session));
      return r.session;
    },

    async rename(id, title) {
      const index = readIndex();
      const meta = index.find((t) => t.id === id);
      if (!meta) return;
      const next = cleanTitle(title, meta.title);
      writeIndex(index.map((t) => (t.id === id ? { ...t, title: next } : t)));
      const body = readBody(id);
      if (body) {
        write(bodyKey(id), JSON.stringify({ ...body, topic: next }));
        queue({ kind: 'put', id });
      } else {
        // The body lives on the server only. It is read, retitled and written back when the queue runs.
        queue({ kind: 'rename', id, title: next });
      }
      changed();
    },

    async remove(id) {
      writeIndex(readIndex().filter((t) => t.id !== id));
      write(bodyKey(id), null);
      touched.add(id);
      queue({ kind: 'delete', id });
      // A delete makes room under the cap, so chats the server refused are offered again.
      for (const m of readIndex().filter((t) => t.problem === LIMIT_PROBLEM)) {
        patchMeta(m.id, ({ problem: _p, ...rest }) => rest);
        if (read(bodyKey(m.id))) queue({ kind: 'put', id: m.id, delayMs: 0 });
      }
      changed();
    },

    async refresh() {
      const me = who;
      touched.clear();
      serverSeen.clear();
      const r = await api.list(expectFor(me));
      if (me !== who) return 'ok';
      if (!r.ok) return 'offline';
      next = r.page.next;
      merge(r.page.threads, !r.page.next);
      changed();
      return 'ok';
    },

    hasMore: () => !!next,

    async loadMore() {
      const me = who;
      if (!next) return;
      const r = await api.list(expectFor(me), { cursor: next });
      if (me !== who || !r.ok) return;
      next = r.page.next;
      merge(r.page.threads, !r.page.next);
      changed();
    },

    pending: () => outbox.ops().length,
    unsynced: (id) => outbox.has(id),

    problem: () => readIndex().find((m) => m.problem)?.problem,

    flush: (timeoutMs = FLUSH_TIMEOUT_MS) => outbox.flush(timeoutMs),
    kick: () => void outbox.run().catch(() => undefined),

    setIdentity(key) {
      if (key === who) return;
      outbox.stop();
      locked = false;
      who = key;
      next = undefined;
      touched.clear();
      serverSeen.clear();
      outbox = makeOutbox(who);
      changed();
    },

    migrateGuest() {
      if (who === 'guest') return 0;
      const guest = readIndex('guest').sort((a, b) => a.updatedAt - b.updatedAt);
      if (guest.length === 0) return 0;
      const mine = readIndex();
      const have = new Set(mine.map((m) => m.id));
      let moved = 0;
      for (const m of guest) {
        const body = readBody(m.id, 'guest');
        // Same id on the account: that one stays as it is.
        if (!body || have.has(m.id)) continue;
        write(bodyKey(m.id), JSON.stringify(body));
        mine.push({ id: m.id, title: m.title, count: m.count, updatedAt: m.updatedAt });
        queue({ kind: 'put', id: m.id, create: true });
        moved++;
      }
      writeIndex(mine);
      // The account copies are queued and stored, so the guest copies are not needed any more.
      clearLocal('guest');
      changed();
      return moved;
    },

    clearLocal,

    lock(on) {
      locked = on;
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    dispose() {
      outbox.stop();
      listeners.clear();
    },
  };
}
