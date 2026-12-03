import { describe, expect, it } from 'vitest';
import { SESSION_TTL_SEC, dynamoSessionStore } from './session-store';

const body = { topic: 'gravity', turns: [] };

function fakeTable() {
  const items = new Map<string, any>();
  const calls: any[] = [];
  const client = {
    send: async (cmd: any, opts?: any) => {
      calls.push(opts);
      const input = cmd.input;
      if (input.Item) {
        items.set(`${input.Item.userId}|${input.Item.sessionId}`, input.Item);
        return {};
      }
      return { Item: items.get(`${input.Key.userId}|${input.Key.sessionId}`) };
    },
  } as any;
  return { client, items, calls };
}

describe('dynamo session store', () => {
  it('writes a ttl 30 days out on every put (REQ-5)', async () => {
    const { client, items } = fakeTable();
    await dynamoSessionStore('t', client).put('user:a', 'session-0001', body, 1_700_000_000_000);
    expect(items.get('user:a|session-0001').ttl).toBe(1_700_000_000 + SESSION_TTL_SEC);
  });

  it('does not serve a session whose ttl has passed but which DynamoDB has not removed yet', async () => {
    const { client } = fakeTable();
    const store = dynamoSessionStore('t', client);
    const t0 = 1_700_000_000_000;
    await store.put('user:a', 'session-0001', body, t0);
    expect(await store.get('user:a', 'session-0001', t0 + (SESSION_TTL_SEC - 10) * 1000)).toMatchObject({ body });
    expect(await store.get('user:a', 'session-0001', t0 + (SESSION_TTL_SEC + 1) * 1000)).toBeUndefined();
  });

  it('answers the same for a missing session and one that belongs to someone else (SEM-005)', async () => {
    const { client } = fakeTable();
    const store = dynamoSessionStore('t', client);
    await store.put('user:a', 'session-0001', body);
    expect(await store.get('user:b', 'session-0001')).toBeUndefined();
    expect(await store.get('user:a', 'session-9999')).toBeUndefined();
  });

  it('puts a time limit on every table call', async () => {
    const { client, calls } = fakeTable();
    const store = dynamoSessionStore('t', client);
    await store.put('user:a', 'session-0001', body);
    await store.get('user:a', 'session-0001');
    expect(calls).toHaveLength(2);
    for (const opts of calls) expect(opts.abortSignal).toBeInstanceOf(AbortSignal);
  });

  it('treats an item that no longer fits the schema as missing', async () => {
    const { client, items } = fakeTable();
    items.set('user:a|session-0001', { userId: 'user:a', sessionId: 'session-0001', data: '{"nope":1}', ttl: 9_999_999_999 });
    expect(await dynamoSessionStore('t', client).get('user:a', 'session-0001')).toBeUndefined();
  });
});
