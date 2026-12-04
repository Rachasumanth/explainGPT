import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backoffMs, createOutbox, type Op, type SendResult } from './outbox';

const id = (n: number) => `thread-${String(n).padStart(4, '0')}`;

function setup(send: (op: Op) => Promise<SendResult> | SendResult = () => 'done', seed?: unknown) {
  let stored: string | null = seed === undefined ? null : JSON.stringify(seed);
  const sent: Array<Pick<Op, 'kind' | 'id' | 'create' | 'title'>> = [];
  const onChange = vi.fn();
  const onDrop = vi.fn();
  const outbox = createOutbox({
    storage: { read: () => stored, write: (v) => void (stored = v) },
    send: async (op) => {
      sent.push({ kind: op.kind, id: op.id, create: op.create, title: op.title });
      return send(op);
    },
    onChange,
    onDrop,
  });
  return { outbox, sent, onChange, onDrop, stored: () => stored };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('outbox', () => {
  it('sends a debounced save after its delay, once, with later saves replacing earlier ones', async () => {
    const t = setup();
    t.outbox.enqueue({ kind: 'put', id: id(1), delayMs: 2000 });
    await vi.advanceTimersByTimeAsync(1000);
    t.outbox.enqueue({ kind: 'put', id: id(1), delayMs: 2000 });
    await vi.advanceTimersByTimeAsync(1999);
    expect(t.sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(2);
    expect(t.sent).toEqual([{ kind: 'put', id: id(1) }]);
    expect(t.outbox.ops()).toEqual([]);
  });

  it('keeps the queue in storage until it is sent, and picks it up in a new visit', async () => {
    const failing = setup(() => ({ retry: true }));
    failing.outbox.enqueue({ kind: 'put', id: id(1) });
    await vi.advanceTimersByTimeAsync(0);
    expect(JSON.parse(failing.stored()!)).toHaveLength(1);
    const again = setup(() => 'done', JSON.parse(failing.stored()!));
    await vi.advanceTimersByTimeAsync(0);
    expect(again.sent).toEqual([{ kind: 'put', id: id(1) }]);
    expect(again.stored()).toBeNull();
  });

  it('retries with a growing wait and shows the op as waiting meanwhile (AC-14)', async () => {
    let fail = 3;
    const t = setup(() => (fail-- > 0 ? { retry: true } : 'done'));
    t.outbox.enqueue({ kind: 'put', id: id(1) });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.sent).toHaveLength(1);
    expect(t.outbox.has(id(1))).toBe(true);
    await vi.advanceTimersByTimeAsync(backoffMs(1) - 1);
    expect(t.sent).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(t.sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(backoffMs(2));
    expect(t.sent).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(backoffMs(3));
    expect(t.sent).toHaveLength(4);
    expect(t.outbox.has(id(1))).toBe(false);
  });

  it('backs off 2 s, 4 s, 8 s and stops growing at 60 s', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 20].map(backoffMs)).toEqual([2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000]);
  });

  it('honours the wait the server asks for', async () => {
    let first = true;
    const t = setup(() => (first ? ((first = false), { retry: true, afterMs: 10_000 }) : 'done'));
    t.outbox.enqueue({ kind: 'put', id: id(1) });
    await vi.advanceTimersByTimeAsync(9_999);
    expect(t.sent).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(t.sent).toHaveLength(2);
  });

  it('treats a send that throws as a failure to retry, not a lost op', async () => {
    let first = true;
    const t = setup(() => { if (first) { first = false; throw new Error('boom'); } return 'done'; });
    t.outbox.enqueue({ kind: 'put', id: id(1) });
    await vi.advanceTimersByTimeAsync(backoffMs(1) + 1);
    expect(t.sent).toHaveLength(2);
    expect(t.outbox.ops()).toEqual([]);
  });

  it('drops an op the server refused for good, and says which', async () => {
    const t = setup(() => ({ drop: true, reason: 'thread_limit' }));
    t.outbox.enqueue({ kind: 'put', id: id(1) });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.onDrop).toHaveBeenCalledWith(expect.objectContaining({ id: id(1) }), 'thread_limit');
    expect(t.outbox.ops()).toEqual([]);
  });

  it('sends one op at a time, in order, and stops at the first failure', async () => {
    const order: string[] = [];
    const t = setup((op) => { order.push(op.id); return op.id === id(2) ? { retry: true } : 'done'; });
    t.outbox.enqueue({ kind: 'put', id: id(1) });
    t.outbox.enqueue({ kind: 'put', id: id(2) });
    t.outbox.enqueue({ kind: 'put', id: id(3) });
    await vi.advanceTimersByTimeAsync(0);
    expect(order).toEqual([id(1), id(2)]);
    expect(t.outbox.ops().map((o) => o.id)).toEqual([id(2), id(3)]);
  });

  it('a delete replaces queued saves and renames of the thread, and a save after it still follows it', async () => {
    const t = setup(() => ({ retry: true }));
    t.outbox.enqueue({ kind: 'put', id: id(1), delayMs: 5000 });
    t.outbox.enqueue({ kind: 'rename', id: id(1), title: 'x', delayMs: 5000 });
    t.outbox.enqueue({ kind: 'delete', id: id(1) });
    expect(t.outbox.ops().map((o) => o.kind)).toEqual(['delete']);
    t.outbox.enqueue({ kind: 'put', id: id(1), delayMs: 0 });
    expect(t.outbox.ops().map((o) => o.kind)).toEqual(['delete', 'put']);
  });

  it('keeps the create flag when a migrated thread is saved again before it was uploaded', () => {
    const t = setup(() => ({ retry: true }));
    t.outbox.enqueue({ kind: 'put', id: id(1), create: true, delayMs: 9000 });
    t.outbox.enqueue({ kind: 'put', id: id(1), delayMs: 9000 });
    expect(t.outbox.ops()[0]!.create).toBe(true);
  });

  it('leaves a newer change queued when an older send finishes', async () => {
    let release!: () => void;
    const t = setup(() => new Promise<SendResult>((r) => (release = () => r('done'))));
    t.outbox.enqueue({ kind: 'put', id: id(1) });
    await vi.advanceTimersByTimeAsync(0);
    t.outbox.enqueue({ kind: 'put', id: id(1), delayMs: 0 });
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.outbox.has(id(1))).toBe(true);
  });

  it('flush sends everything now, whatever the debounce says, and gives up after the time limit', async () => {
    const t = setup();
    t.outbox.enqueue({ kind: 'put', id: id(1), delayMs: 60_000 });
    await t.outbox.flush(1000);
    expect(t.sent).toHaveLength(1);

    const stuck = setup(() => new Promise<SendResult>(() => undefined));
    stuck.outbox.enqueue({ kind: 'put', id: id(2), delayMs: 60_000 });
    const done = stuck.outbox.flush(1000);
    await vi.advanceTimersByTimeAsync(1000);
    await done;
    expect(stuck.outbox.has(id(2))).toBe(true);
  });

  it('stops its timer on stop and on clear, so nothing runs afterwards (PR-9)', async () => {
    const t = setup();
    t.outbox.enqueue({ kind: 'put', id: id(1), delayMs: 5000 });
    t.outbox.stop();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.sent).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
    t.outbox.enqueue({ kind: 'put', id: id(2), delayMs: 5000 });
    t.outbox.clear();
    expect(vi.getTimerCount()).toBe(0);
    expect(t.stored()).toBeNull();
  });

  it('ignores damaged storage', () => {
    for (const seed of ['nope', { a: 1 }, [{ kind: 'put', id: 'x' }], [{ kind: 'eval', id: id(1), v: 1, at: 0 }]]) {
      expect(setup(() => 'done', seed).outbox.ops()).toEqual([]);
    }
  });
});
