import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { BatchWriteCommand, DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { z } from 'zod';
import { SessionBodySchema, safeSlice, stripHtml, type SessionBody } from './schema';
import { MAX_THREADS, PrefsBodySchema, THREAD_LIST_MAX, THREAD_TITLE_MAX, type PrefsBody, type ThreadSummary } from './threads-schema';

// The SDK has no request timeout by default. The sessions function has 10 s in total.
const TABLE_TIMEOUT_MS = 4000;
export const SESSION_TTL_SEC = 30 * 24 * 3600;
export const SESSION_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
export const SESSIONS_INDEX_DEFAULT = 'byUpdated';
// Shorter than every session id (8 characters minimum), so a thread can never collide with it.
const PREFS_SORT_KEY = 'prefs';
export const UNTITLED = 'Untitled chat';
// The Lambda has 10 s. The purge stops early and says it is not done, and the caller asks again.
const PURGE_BUDGET_MS = 6000;

export interface StoredSession {
  sessionId: string;
  updatedAt: number;
  body: SessionBody;
}

export interface PutOptions {
  /** Signed-in threads are kept until the owner deletes them. Without this the item expires after 30 days (guests). */
  permanent?: boolean;
  /** Fail with `exists` instead of replacing a thread that is already there. Used when a guest's threads move to an account. */
  createOnly?: boolean;
}

export interface ListOptions {
  limit: number;
  cursor?: string;
  nowMs?: number;
  /** Threads saved before accounts kept them lose their TTL when the owner lists them. */
  permanent?: boolean;
}

export interface ListPage {
  threads: ThreadSummary[];
  next?: string;
}

export interface StoredPrefs {
  prefs: PrefsBody;
  updatedAt: number;
}

export class StoreError extends Error {
  constructor(readonly code: 'thread_limit' | 'exists' | 'bad_cursor') {
    super(code);
    this.name = 'StoreError';
  }
}

export interface SessionStore {
  get(userId: string, sessionId: string, nowMs?: number): Promise<StoredSession | undefined>;
  put(userId: string, sessionId: string, body: SessionBody, nowMs?: number, opts?: PutOptions): Promise<StoredSession>;
  /** False when there was nothing to delete, which the caller reports like any other missing thread. */
  remove(userId: string, sessionId: string): Promise<boolean>;
  list(userId: string, opts: ListOptions): Promise<ListPage>;
  getPrefs(userId: string, nowMs?: number): Promise<StoredPrefs | undefined>;
  putPrefs(userId: string, prefs: PrefsBody, nowMs?: number, opts?: Pick<PutOptions, 'permanent'>): Promise<StoredPrefs>;
  /** Deletes every item of the user, prefs included. `done` is false when time ran out and the caller should ask again. */
  purge(userId: string, budgetMs?: number): Promise<{ deleted: number; done: boolean }>;
}

export function titleOf(topic: string): string {
  return safeSlice(stripHtml(topic), THREAD_TITLE_MAX).trim() || UNTITLED;
}

// ---- cursor ---------------------------------------------------------------------------------------------------
// The cursor carries no user id. The store adds the caller's own, so a cursor taken from someone else's list
// cannot point into their partition (SEC-801).

const CursorSchema = z.object({ u: z.number().int().nonnegative(), s: z.string().regex(SESSION_ID_RE) });
type Cursor = z.infer<typeof CursorSchema>;

export function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify(c), 'utf8').toString('base64url');
}

export function decodeCursor(raw: string): Cursor | undefined {
  try {
    const parsed = CursorSchema.safeParse(JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')));
    return parsed.success ? parsed.data : undefined;
  } catch {
    // Not base64 or not JSON: the handler answers 400.
    return undefined;
  }
}

// Newest first. Equal times are ordered by id so a page boundary never repeats or skips a thread.
function after(a: Cursor, b: Cursor): boolean {
  return a.u < b.u || (a.u === b.u && a.s < b.s);
}

const expired = (ttl: unknown, nowMs: number) => typeof ttl === 'number' && ttl <= Math.floor(nowMs / 1000);
const ttlFor = (nowMs: number) => Math.floor(nowMs / 1000) + SESSION_TTL_SEC;

// ---- DynamoDB -------------------------------------------------------------------------------------------------

const isConditionFailure = (err: unknown) => err instanceof Error && err.name === 'ConditionalCheckFailedException';
const opts = () => ({ abortSignal: AbortSignal.timeout(TABLE_TIMEOUT_MS) });

export function dynamoSessionStore(
  table: string,
  client = DynamoDBDocumentClient.from(new DynamoDBClient({})),
  index = SESSIONS_INDEX_DEFAULT,
): SessionStore {
  async function countThreads(userId: string, nowMs: number): Promise<number> {
    let total = 0;
    let start: Record<string, unknown> | undefined;
    do {
      const res = await client.send(
        new QueryCommand({
          TableName: table,
          IndexName: index,
          KeyConditionExpression: 'userId = :u',
          FilterExpression: 'attribute_not_exists(#ttl) OR #ttl > :now',
          ExpressionAttributeNames: { '#ttl': 'ttl' },
          ExpressionAttributeValues: { ':u': userId, ':now': Math.floor(nowMs / 1000) },
          Select: 'COUNT',
          ExclusiveStartKey: start,
        }),
        opts(),
      );
      total += res.Count ?? 0;
      start = res.LastEvaluatedKey;
    } while (start);
    return total;
  }

  // Fills in what the list needs for a thread saved by the previous version (no title or count) and, for a signed-in
  // owner, drops its TTL so it is not deleted 30 days after it was last saved. Failing here only leaves the thread as it was.
  async function adopt(userId: string, item: Record<string, unknown>, permanent: boolean): Promise<ThreadSummary> {
    const sessionId = String(item.sessionId);
    const updatedAt = Number(item.updatedAt) || 0;
    const known = typeof item.title === 'string' && typeof item.messageCount === 'number';
    const summary: ThreadSummary = { sessionId, updatedAt, title: known ? titleOf(item.title as string) : UNTITLED, messageCount: known ? (item.messageCount as number) : 0 };
    const stale = permanent && item.ttl !== undefined;
    if (known && !stale) return summary;
    try {
      let title = summary.title;
      let messageCount = summary.messageCount;
      if (!known) {
        const full = await client.send(new GetCommand({ TableName: table, Key: { userId, sessionId } }), opts());
        const body = full.Item ? parseBody(full.Item.data) : undefined;
        if (body) {
          title = titleOf(body.topic);
          messageCount = body.turns.length;
        }
      }
      await client.send(
        new UpdateCommand({
          TableName: table,
          Key: { userId, sessionId },
          UpdateExpression: `SET #t = :t, messageCount = :c${permanent ? ' REMOVE #ttl' : ''}`,
          // A save that landed in between has newer content and sets all of this itself.
          ConditionExpression: 'updatedAt = :u',
          ExpressionAttributeNames: { '#t': 'title', ...(permanent ? { '#ttl': 'ttl' } : {}) },
          ExpressionAttributeValues: { ':t': title, ':c': messageCount, ':u': updatedAt },
        }),
        opts(),
      );
      return { ...summary, title, messageCount };
    } catch {
      // A lost race, a throttled call or an unreadable old item. The thread is listed as it is and the next list tries again.
      return summary;
    }
  }

  return {
    async get(userId, sessionId, nowMs = Date.now()) {
      const res = await client.send(new GetCommand({ TableName: table, Key: { userId, sessionId } }), opts());
      if (!res.Item) return undefined;
      // DynamoDB deletes expired items some time after `ttl`, up to 48 hours later. Until then they would still be
      // served, so a session older than 30 days could still be restored.
      if (expired(res.Item.ttl, nowMs)) return undefined;
      return fromItem(res.Item);
    },

    async put(userId, sessionId, body, nowMs = Date.now(), options = {}) {
      const updatedAt = nowMs;
      const item: Record<string, unknown> = {
        userId,
        sessionId,
        updatedAt,
        title: titleOf(body.topic),
        messageCount: body.turns.length,
        data: JSON.stringify(body),
        ...(options.permanent ? {} : { ttl: ttlFor(nowMs) }),
      };
      const stored = { sessionId, updatedAt, body };
      if (!options.createOnly) {
        try {
          // Saving an existing thread is the common case: one write, no count.
          await client.send(new PutCommand({ TableName: table, Item: item, ConditionExpression: 'attribute_exists(sessionId)' }), opts());
          return stored;
        } catch (err) {
          if (!isConditionFailure(err)) throw err;
        }
      }
      if ((await countThreads(userId, nowMs)) >= MAX_THREADS) throw new StoreError('thread_limit');
      try {
        await client.send(new PutCommand({ TableName: table, Item: item, ConditionExpression: 'attribute_not_exists(sessionId)' }), opts());
      } catch (err) {
        if (!isConditionFailure(err)) throw err;
        if (options.createOnly) throw new StoreError('exists');
        // Created by a parallel save since the first try. Overwrite it, this one is newer.
        await client.send(new PutCommand({ TableName: table, Item: item }), opts());
      }
      return stored;
    },

    async remove(userId, sessionId) {
      try {
        await client.send(new DeleteCommand({ TableName: table, Key: { userId, sessionId }, ConditionExpression: 'attribute_exists(sessionId)' }), opts());
        return true;
      } catch (err) {
        if (isConditionFailure(err)) return false;
        throw err;
      }
    },

    async list(userId, { limit, cursor, nowMs = Date.now(), permanent = false }) {
      const start = cursor ? decodeCursor(cursor) : undefined;
      if (cursor && !start) throw new StoreError('bad_cursor');
      const kept: Array<Record<string, unknown>> = [];
      let lastKey: Record<string, unknown> | undefined = start ? { userId, sessionId: start.s, updatedAt: start.u } : undefined;
      let more = false;
      // Expired guest items are filtered after the read, so a page can come back short. Read on until it is full.
      for (let round = 0; round < 4 && kept.length <= limit; round++) {
        const res = await client.send(
          new QueryCommand({
            TableName: table,
            IndexName: index,
            KeyConditionExpression: 'userId = :u',
            ExpressionAttributeValues: { ':u': userId },
            ScanIndexForward: false,
            Limit: limit + 1,
            ExclusiveStartKey: lastKey,
          }),
          opts(),
        );
        for (const it of res.Items ?? []) if (!expired(it.ttl, nowMs)) kept.push(it);
        lastKey = res.LastEvaluatedKey;
        more = !!lastKey;
        if (!lastKey) break;
      }
      const page = kept.slice(0, limit);
      more = more || kept.length > limit;
      const threads = await Promise.all(page.map((it) => adopt(userId, it, permanent)));
      const last = threads[threads.length - 1];
      return { threads, ...(more && last ? { next: encodeCursor({ u: last.updatedAt, s: last.sessionId }) } : {}) };
    },

    async getPrefs(userId, nowMs = Date.now()) {
      const res = await client.send(new GetCommand({ TableName: table, Key: { userId, sessionId: PREFS_SORT_KEY } }), opts());
      if (!res.Item || expired(res.Item.ttl, nowMs)) return undefined;
      try {
        return { prefs: PrefsBodySchema.parse(JSON.parse(String(res.Item.data))), updatedAt: Number(res.Item.prefsAt) || 0 };
      } catch {
        // An item that no longer fits the schema counts as no prefs. The next save replaces it.
        return undefined;
      }
    },

    async putPrefs(userId, prefs, nowMs = Date.now(), options = {}) {
      await client.send(
        new PutCommand({
          TableName: table,
          // `prefsAt` and not `updatedAt`: the index is keyed on `updatedAt`, and prefs must stay out of the thread list.
          Item: { userId, sessionId: PREFS_SORT_KEY, prefsAt: nowMs, data: JSON.stringify(prefs), ...(options.permanent ? {} : { ttl: ttlFor(nowMs) }) },
        }),
        opts(),
      );
      return { prefs, updatedAt: nowMs };
    },

    async purge(userId, budgetMs = PURGE_BUDGET_MS) {
      const deadline = Date.now() + budgetMs;
      let deleted = 0;
      // Reads the table, not the index, so items the index does not hold (prefs, anything unexpected) go too (SEC-804).
      for (;;) {
        const res = await client.send(
          new QueryCommand({
            TableName: table,
            KeyConditionExpression: 'userId = :u',
            ExpressionAttributeValues: { ':u': userId },
            ProjectionExpression: 'userId, sessionId',
            ConsistentRead: true,
            Limit: 25,
          }),
          opts(),
        );
        const items = res.Items ?? [];
        if (items.length === 0) return { deleted, done: true };
        const out = await client.send(
          new BatchWriteCommand({ RequestItems: { [table]: items.map((i) => ({ DeleteRequest: { Key: { userId, sessionId: i.sessionId } } })) } }),
          opts(),
        );
        // Whatever was left unprocessed is read again by the next query.
        deleted += items.length - (out.UnprocessedItems?.[table]?.length ?? 0);
        if (Date.now() >= deadline) return { deleted, done: false };
      }
    },
  };
}

function parseBody(data: unknown): SessionBody | undefined {
  if (typeof data !== 'string') return undefined;
  try {
    return SessionBodySchema.parse(JSON.parse(data));
  } catch {
    // Old or damaged content. The callers treat it as missing.
    return undefined;
  }
}

// Re-validate on read so a bad item or an old schema never reaches the browser unchecked.
function fromItem(item: Record<string, unknown>): StoredSession | undefined {
  if (typeof item.sessionId !== 'string') return undefined;
  const body = parseBody(item.data);
  return body ? { sessionId: item.sessionId, updatedAt: Number(item.updatedAt) || 0, body } : undefined;
}

// ---- memory ---------------------------------------------------------------------------------------------------

interface MemoryItem {
  body?: SessionBody;
  prefs?: PrefsBody;
  updatedAt: number;
  expiresAt?: number;
}

// Used by the dev server and tests. It follows the same rules as the table, which the property tests rely on.
export function memorySessionStore(): SessionStore {
  const items = new Map<string, Map<string, MemoryItem>>();
  const part = (userId: string) => {
    let p = items.get(userId);
    if (!p) items.set(userId, (p = new Map()));
    return p;
  };
  const live = (it: MemoryItem | undefined, nowMs: number): it is MemoryItem => !!it && !(it.expiresAt !== undefined && it.expiresAt <= nowMs);
  const threads = (userId: string, nowMs: number) =>
    [...part(userId)].filter(([id, it]) => id !== PREFS_SORT_KEY && it.body && live(it, nowMs)) as Array<[string, MemoryItem & { body: SessionBody }]>;

  return {
    async get(userId, sessionId, nowMs = Date.now()) {
      const it = part(userId).get(sessionId);
      return sessionId !== PREFS_SORT_KEY && live(it, nowMs) && it.body ? { sessionId, updatedAt: it.updatedAt, body: it.body } : undefined;
    },

    async put(userId, sessionId, body, nowMs = Date.now(), options = {}) {
      const p = part(userId);
      const existing = live(p.get(sessionId), nowMs);
      if (options.createOnly && existing) throw new StoreError('exists');
      if (!existing && threads(userId, nowMs).length >= MAX_THREADS) throw new StoreError('thread_limit');
      p.set(sessionId, { body, updatedAt: nowMs, ...(options.permanent ? {} : { expiresAt: nowMs + SESSION_TTL_SEC * 1000 }) });
      return { sessionId, updatedAt: nowMs, body };
    },

    async remove(userId, sessionId) {
      return sessionId !== PREFS_SORT_KEY && part(userId).delete(sessionId);
    },

    async list(userId, { limit, cursor, nowMs = Date.now() }) {
      const start = cursor ? decodeCursor(cursor) : undefined;
      if (cursor && !start) throw new StoreError('bad_cursor');
      const sorted = threads(userId, nowMs)
        .map(([sessionId, it]) => ({ sessionId, updatedAt: it.updatedAt, title: titleOf(it.body.topic), messageCount: it.body.turns.length }))
        .sort((a, b) => (after({ u: a.updatedAt, s: a.sessionId }, { u: b.updatedAt, s: b.sessionId }) ? 1 : -1))
        .filter((t) => !start || after({ u: t.updatedAt, s: t.sessionId }, start));
      const page = sorted.slice(0, Math.min(limit, THREAD_LIST_MAX));
      const last = page[page.length - 1];
      return { threads: page, ...(sorted.length > page.length && last ? { next: encodeCursor({ u: last.updatedAt, s: last.sessionId }) } : {}) };
    },

    async getPrefs(userId, nowMs = Date.now()) {
      const it = part(userId).get(PREFS_SORT_KEY);
      return live(it, nowMs) && it.prefs ? { prefs: it.prefs, updatedAt: it.updatedAt } : undefined;
    },

    async putPrefs(userId, prefs, nowMs = Date.now(), options = {}) {
      part(userId).set(PREFS_SORT_KEY, { prefs, updatedAt: nowMs, ...(options.permanent ? {} : { expiresAt: nowMs + SESSION_TTL_SEC * 1000 }) });
      return { prefs, updatedAt: nowMs };
    },

    async purge(userId) {
      const n = part(userId).size;
      items.delete(userId);
      return { deleted: n, done: true };
    },
  };
}
