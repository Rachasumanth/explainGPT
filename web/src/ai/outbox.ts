import { z } from 'zod';

// Saves, renames and deletes that have not reached the server yet (AC-10, AC-14). The queue is kept in storage, so a
// reload or a closed tab does not lose them, and it is sent again with a growing wait until the server takes it.

export type OpKind = 'put' | 'delete' | 'rename';

export interface Op {
  kind: OpKind;
  id: string;
  /** Counts changes to this op. A send that finishes after a newer change must not remove the op. */
  v: number;
  /** Earliest time to send, in ms. A debounced save waits here. */
  at: number;
  /** Put only: do not replace a thread that already exists on the server. */
  create?: boolean;
  /** Rename only. */
  title?: string;
}

export type SendResult = 'done' | { retry: true; afterMs?: number } | { drop: true; reason?: string };

const opSchema = z.object({
  kind: z.enum(['put', 'delete', 'rename']),
  id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  v: z.number().int().nonnegative(),
  at: z.number(),
  create: z.boolean().optional(),
  title: z.string().max(500).optional(),
});

export interface OutboxStorage {
  read(): string | null;
  write(value: string | null): void;
}

export interface OutboxTimers {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export interface OutboxOptions {
  storage: OutboxStorage;
  send(op: Op): Promise<SendResult>;
  /** Called when the queue or a drop changes, so the UI can show "not saved yet". */
  onChange(): void;
  onDrop?(op: Op, reason: string | undefined): void;
  now?: () => number;
  timers?: OutboxTimers;
}

export interface Outbox {
  /** Adds or merges one change. `delayMs` debounces a save. */
  enqueue(change: { kind: OpKind; id: string; create?: boolean; title?: string; delayMs?: number }): void;
  ops(): readonly Op[];
  has(id: string): boolean;
  /** Sends what is due now, one op at a time, and stops at the first one the server could not take. */
  run(): Promise<void>;
  /** Makes everything due, sends it, and waits at most `timeoutMs`. */
  flush(timeoutMs: number): Promise<void>;
  /** Forget everything and stop the timer. */
  clear(): void;
  /** Stop the timer. The queue stays in storage. */
  stop(): void;
}

const BASE_DELAY_MS = 2000;
const MAX_DELAY_MS = 60_000;

export function backoffMs(attempt: number): number {
  return Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempt - 1));
}

export function createOutbox(o: OutboxOptions): Outbox {
  const now = o.now ?? (() => Date.now());
  const timers = o.timers ?? { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };
  let queue: Op[] = load();
  let timer: unknown;
  let running: Promise<void> | undefined;
  let attempt = 0;
  let stopped = false;

  function load(): Op[] {
    try {
      const raw = JSON.parse(o.storage.read() ?? '[]') as unknown;
      if (!Array.isArray(raw)) return [];
      const out: Op[] = [];
      for (const item of raw) {
        const parsed = opSchema.safeParse(item);
        if (parsed.success) out.push({ ...parsed.data, at: 0 });
      }
      return out;
    } catch {
      // Unreadable storage counts as an empty queue. Local copies of the threads are still there.
      return [];
    }
  }

  function persist() {
    try {
      o.storage.write(queue.length ? JSON.stringify(queue) : null);
    } catch {
      // Full or blocked storage. The queue still works for this visit.
    }
  }

  function arm() {
    timers.clear(timer);
    timer = undefined;
    if (stopped || queue.length === 0 || running) return;
    const next = Math.min(...queue.map((q) => q.at));
    const wait = Math.max(0, next - now());
    // One timer at most, cleared by stop and clear, so nothing runs after the visit ends (PR-9).
    timer = timers.set(() => void api.run().catch(() => undefined), wait);
  }

  const api: Outbox = {
    enqueue({ kind, id, create, title, delayMs = 0 }) {
      stopped = false;
      const same = queue.filter((q) => q.id === id);
      const prev = same.find((q) => q.kind === 'put');
      const v = Math.max(0, ...same.map((q) => q.v)) + 1;
      if (kind === 'delete') {
        queue = queue.filter((q) => q.id !== id);
        queue.push({ kind, id, v, at: now() });
      } else if (kind === 'put') {
        // A delete queued for this id came first. A save after it recreates the thread, so the delete is still sent first.
        queue = queue.filter((q) => !(q.id === id && (q.kind === 'put' || q.kind === 'rename')));
        queue.push({ kind, id, v, at: now() + delayMs, ...(create || prev?.create ? { create: true } : {}) });
      } else {
        queue = queue.filter((q) => !(q.id === id && q.kind === 'rename'));
        queue.push({ kind, id, v, at: now() + delayMs, ...(title !== undefined ? { title } : {}) });
      }
      persist();
      o.onChange();
      arm();
    },

    ops: () => queue,
    has: (id) => queue.some((q) => q.id === id),

    run() {
      running ??= (async () => {
        timers.clear(timer);
        timer = undefined;
        try {
          for (;;) {
            if (stopped) return;
            const op = queue.find((q) => q.at <= now());
            if (!op) return;
            let result: SendResult;
            try {
              result = await o.send(op);
            } catch {
              // A send that throws is treated like a network failure: keep the op and try again later.
              result = { retry: true };
            }
            if (stopped) return;
            if (result === 'done' || 'drop' in result) {
              // A newer change to the same id came in while this was out. That one stays queued.
              const stillSame = queue.find((q) => q.kind === op.kind && q.id === op.id);
              if (stillSame && stillSame.v === op.v) queue = queue.filter((q) => q !== stillSame);
              if (result !== 'done') o.onDrop?.(op, result.reason);
              attempt = 0;
              persist();
              o.onChange();
              continue;
            }
            attempt++;
            const wait = result.afterMs ?? backoffMs(attempt);
            for (const q of queue) if (q.at <= now()) q.at = now() + wait;
            o.onChange();
            return;
          }
        } finally {
          running = undefined;
          arm();
        }
      })();
      return running;
    },

    async flush(timeoutMs) {
      for (const q of queue) q.at = Math.min(q.at, now());
      attempt = 0;
      stopped = false;
      let timeout: unknown;
      const limit = new Promise<void>((resolve) => {
        timeout = timers.set(resolve, timeoutMs);
      });
      try {
        await Promise.race([api.run(), limit]);
      } finally {
        timers.clear(timeout);
      }
    },

    clear() {
      queue = [];
      stopped = true;
      timers.clear(timer);
      timer = undefined;
      persist();
      o.onChange();
    },

    stop() {
      stopped = true;
      timers.clear(timer);
      timer = undefined;
    },
  };

  // A queue left from the last visit is sent as soon as the store asks for it, which is when it is created.
  if (queue.length) arm();
  return api;
}
