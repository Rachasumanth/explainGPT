import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { SessionBodySchema, type SessionBody } from './schema';

// The SDK has no request timeout by default. The sessions function has 10 s in total.
const TABLE_TIMEOUT_MS = 4000;
export const SESSION_TTL_SEC = 30 * 24 * 3600;
export const SESSION_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export interface StoredSession {
  sessionId: string;
  updatedAt: number;
  body: SessionBody;
}

export interface SessionStore {
  get(userId: string, sessionId: string, nowMs?: number): Promise<StoredSession | undefined>;
  put(userId: string, sessionId: string, body: SessionBody, nowMs?: number): Promise<StoredSession>;
}

export function dynamoSessionStore(table: string, client = DynamoDBDocumentClient.from(new DynamoDBClient({}))): SessionStore {
  return {
    async get(userId, sessionId, nowMs = Date.now()) {
      const res = await client.send(new GetCommand({ TableName: table, Key: { userId, sessionId } }), { abortSignal: AbortSignal.timeout(TABLE_TIMEOUT_MS) });
      if (!res.Item) return undefined;
      // DynamoDB deletes expired items some time after `ttl`, up to 48 hours later. Until then they would still be
      // served, so a session older than 30 days could still be restored.
      if (typeof res.Item.ttl === 'number' && res.Item.ttl <= Math.floor(nowMs / 1000)) return undefined;
      return fromItem(res.Item);
    },
    async put(userId, sessionId, body, nowMs = Date.now()) {
      const updatedAt = nowMs;
      await client.send(
        new PutCommand({
          TableName: table,
          Item: { userId, sessionId, updatedAt, ttl: Math.floor(nowMs / 1000) + SESSION_TTL_SEC, data: JSON.stringify(body) },
        }),
        { abortSignal: AbortSignal.timeout(TABLE_TIMEOUT_MS) },
      );
      return { sessionId, updatedAt, body };
    },
  };
}

// Re-validate on read so a bad item or an old schema never reaches the browser unchecked.
function fromItem(item: Record<string, unknown>): StoredSession | undefined {
  if (typeof item.data !== 'string' || typeof item.sessionId !== 'string') return undefined;
  try {
    const body = SessionBodySchema.parse(JSON.parse(item.data));
    return { sessionId: item.sessionId, updatedAt: Number(item.updatedAt) || 0, body };
  } catch {
    return undefined;
  }
}

export function memorySessionStore(): SessionStore {
  const items = new Map<string, StoredSession>();
  return {
    async get(userId, sessionId) {
      return items.get(`${userId}|${sessionId}`);
    },
    async put(userId, sessionId, body, nowMs = Date.now()) {
      const stored = { sessionId, updatedAt: nowMs, body };
      items.set(`${userId}|${sessionId}`, stored);
      return stored;
    },
  };
}
