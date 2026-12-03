import { z } from 'zod';
import { SessionBodySchema, type SessionBody } from '../lib/schema';
import type { AiClient } from './client';

export type SessionMode = 'remote' | 'local';

export interface SessionSync {
  readonly id: string;
  /** Where the last save ended up. */
  mode(): SessionMode;
  /** Latest wins. If a save is still in flight, the newest body is sent right after it. */
  save(body: SessionBody): Promise<SessionMode>;
  /** Server copy if reachable, else the local copy. */
  load(): Promise<SessionBody | undefined>;
}

export function newSessionId(): string {
  // The backend wants 8 to 64 letters, digits, - or _. A UUID fits.
  return crypto.randomUUID();
}

export function createSessionSync(client: Pick<AiClient, 'putSession' | 'getSession'>, id = newSessionId()): SessionSync {
  // Only used when the API cannot be reached. The server copy is the source of truth otherwise.
  let memory: SessionBody | undefined;
  let mode: SessionMode = 'remote';
  let inFlight: Promise<SessionMode> | undefined;
  let queued: SessionBody | undefined;

  async function send(body: SessionBody): Promise<SessionMode> {
    const r = await client.putSession(id, body);
    mode = r.ok ? 'remote' : 'local';
    return mode;
  }

  return {
    id,
    mode: () => mode,

    save(body) {
      memory = body;
      if (inFlight) {
        queued = body;
        return inFlight;
      }
      const run = async (b: SessionBody): Promise<SessionMode> => {
        try {
          let result = await send(b);
          while (queued) {
            const next = queued;
            queued = undefined;
            result = await send(next);
          }
          return result;
        } finally {
          inFlight = undefined;
        }
      };
      inFlight = run(body);
      return inFlight;
    },

    async load() {
      const r = await client.getSession(id);
      if (r.ok) return r.session;
      return memory;
    },
  };
}

// ---- Chat threads -------------------------------------------------------------------------------------------
// The sessions route has no list call (SEM-006 forbids listing across identities and nobody asked for a per-user
// one yet), so the list of threads is an index in localStorage, one per identity. Each thread body is also saved
// through the sessions API, and the local copy is what opens when the API is unreachable.

export interface ThreadMeta {
  id: string;
  title: string;
  /** Messages in the thread. */
  count: number;
  updatedAt: number;
}

export interface ThreadStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ThreadStore {
  list(): ThreadMeta[];
  /** Writes the local copy and the index at once, then sends the body to the API. Resolves to where it ended up. */
  save(id: string, body: SessionBody, title?: string): Promise<SessionMode>;
  /** Local copy first, then the API. */
  load(id: string): Promise<SessionBody | undefined>;
  rename(id: string, title: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** Switch to another person's threads (sign-in or sign-out). Other identities' threads stay out of reach (SEM-201). */
  setIdentity(key: string): void;
  subscribe(fn: () => void): () => void;
}

const MAX_THREADS = 50;
export const THREAD_TITLE_MAX = 60;

const threadMetaSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  title: z.string().max(500),
  count: z.number().int().nonnegative(),
  updatedAt: z.number().nonnegative(),
});

export function cleanTitle(raw: string, fallback = 'New chat'): string {
  const t = raw.replace(/\s+/g, ' ').trim().slice(0, THREAD_TITLE_MAX).trim();
  return t || fallback;
}

export function createThreadStore(
  client: Pick<AiClient, 'putSession' | 'getSession'>,
  storage: ThreadStorage | null | undefined,
  identity = 'guest',
  now: () => number = () => Date.now(),
): ThreadStore {
  let who = identity;
  const syncs = new Map<string, SessionSync>();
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

  const indexKey = () => `explaingpt.threads.${who}`;
  const bodyKey = (id: string) => `explaingpt.thread.${who}.${id}`;
  const syncKey = (id: string) => `${who}|${id}`;
  const sync = (id: string) => {
    const k = syncKey(id);
    let s = syncs.get(k);
    if (!s) syncs.set(k, (s = createSessionSync(client, id)));
    return s;
  };

  function readIndex(): ThreadMeta[] {
    try {
      const raw = JSON.parse(read(indexKey()) ?? '[]') as unknown;
      if (!Array.isArray(raw)) return [];
      const out: ThreadMeta[] = [];
      for (const item of raw) {
        const parsed = threadMetaSchema.safeParse(item);
        if (parsed.success) out.push(parsed.data);
      }
      return out;
    } catch {
      // An unreadable index counts as no saved chats. The next save writes a fresh one.
      return [];
    }
  }

  function writeIndex(items: ThreadMeta[]) {
    const sorted = [...items].sort((a, b) => b.updatedAt - a.updatedAt);
    for (const old of sorted.slice(MAX_THREADS)) write(bodyKey(old.id), null);
    write(indexKey(), JSON.stringify(sorted.slice(0, MAX_THREADS)));
  }

  const changed = () => {
    for (const fn of listeners) fn();
  };

  return {
    list: () => readIndex().sort((a, b) => b.updatedAt - a.updatedAt),

    async save(id, body, title) {
      const index = readIndex();
      const existing = index.find((t) => t.id === id);
      const nextTitle = cleanTitle(title ?? existing?.title ?? body.topic);
      const stored: SessionBody = { ...body, topic: nextTitle };
      write(bodyKey(id), JSON.stringify(stored));
      writeIndex([...index.filter((t) => t.id !== id), { id, title: nextTitle, count: body.turns.length, updatedAt: now() }]);
      changed();
      return sync(id).save(stored);
    },

    async load(id) {
      // The local copy is written before every send, so on this device it is never older than the server copy.
      const raw = read(bodyKey(id));
      if (raw) {
        try {
          return SessionBodySchema.parse(JSON.parse(raw));
        } catch {
          // Fall through to the server copy.
        }
      }
      const remote = await client.getSession(id);
      return remote.ok ? remote.session : undefined;
    },

    async rename(id, title) {
      const index = readIndex();
      const meta = index.find((t) => t.id === id);
      if (!meta) return;
      const nextTitle = cleanTitle(title, meta.title);
      writeIndex(index.map((t) => (t.id === id ? { ...t, title: nextTitle } : t)));
      changed();
      const raw = read(bodyKey(id));
      if (!raw) return;
      try {
        const stored: SessionBody = { ...SessionBodySchema.parse(JSON.parse(raw)), topic: nextTitle };
        write(bodyKey(id), JSON.stringify(stored));
        await sync(id).save(stored);
      } catch {
        // The local title is already changed, a failed remote copy only means the old title stays there.
      }
    },

    async remove(id) {
      writeIndex(readIndex().filter((t) => t.id !== id));
      write(bodyKey(id), null);
      changed();
      // There is no delete route. An empty body replaces the content and the 30 day TTL clears the rest.
      await sync(id).save({ topic: '', turns: [] });
      syncs.delete(syncKey(id));
    },

    setIdentity(key) {
      if (key === who) return;
      who = key;
      changed();
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
