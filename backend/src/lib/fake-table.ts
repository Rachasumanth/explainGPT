// A DynamoDB stand-in for the session store tests. It understands only the commands and expressions the store
// sends, and refuses anything else, so a change to a query shows up here instead of passing silently.
type Item = Record<string, any>;

function conditionFailure(): Error {
  const e = new Error('The conditional request failed');
  e.name = 'ConditionalCheckFailedException';
  return e;
}

export interface FakeTable {
  client: { send(cmd: any, opts?: any): Promise<any> };
  items: Map<string, Item>;
  sent: string[];
}

export const INDEX_ATTRS = ['userId', 'sessionId', 'updatedAt', 'title', 'messageCount', 'ttl'];

export function fakeTable(opts: { pageBytes?: number; unprocessedOnce?: boolean } = {}): FakeTable {
  const items = new Map<string, Item>();
  const sent: string[] = [];
  let unprocessedDone = false;
  const key = (u: string, s: string) => `${u}\u0000${s}`;

  async function send(cmd: any): Promise<any> {
    const name = cmd.constructor.name as string;
    const i = cmd.input;
    sent.push(name);
    switch (name) {
      case 'GetCommand':
        return { Item: items.get(key(i.Key.userId, i.Key.sessionId)) };
      case 'PutCommand': {
        const k = key(i.Item.userId, i.Item.sessionId);
        if (i.ConditionExpression === 'attribute_exists(sessionId)' && !items.has(k)) throw conditionFailure();
        if (i.ConditionExpression === 'attribute_not_exists(sessionId)' && items.has(k)) throw conditionFailure();
        if (i.ConditionExpression && !/^attribute_(not_)?exists\(sessionId\)$/.test(i.ConditionExpression)) throw new Error(`unsupported condition ${i.ConditionExpression}`);
        items.set(k, structuredClone(i.Item));
        return {};
      }
      case 'DeleteCommand': {
        const k = key(i.Key.userId, i.Key.sessionId);
        if (i.ConditionExpression === 'attribute_exists(sessionId)' && !items.has(k)) throw conditionFailure();
        items.delete(k);
        return {};
      }
      case 'UpdateCommand': {
        const k = key(i.Key.userId, i.Key.sessionId);
        const cur = items.get(k);
        if (i.ConditionExpression !== 'updatedAt = :u') throw new Error(`unsupported condition ${i.ConditionExpression}`);
        if (!cur || cur.updatedAt !== i.ExpressionAttributeValues[':u']) throw conditionFailure();
        const names = i.ExpressionAttributeNames ?? {};
        const [setPart, removePart] = String(i.UpdateExpression).replace(/^SET /, '').split(' REMOVE ');
        for (const assign of setPart!.split(', ')) {
          const [lhs, rhs] = assign.split(' = ') as [string, string];
          cur[names[lhs] ?? lhs] = i.ExpressionAttributeValues[rhs];
        }
        if (removePart) delete cur[names[removePart] ?? removePart];
        return {};
      }
      case 'QueryCommand': {
        if (i.KeyConditionExpression !== 'userId = :u') throw new Error('unsupported key condition');
        const user = i.ExpressionAttributeValues[':u'];
        let rows = [...items.values()].filter((it) => it.userId === user);
        if (i.IndexName) {
          rows = rows.filter((it) => typeof it.updatedAt === 'number');
          rows.sort((a, b) => b.updatedAt - a.updatedAt || (a.sessionId < b.sessionId ? 1 : -1));
        } else {
          rows.sort((a, b) => (a.sessionId < b.sessionId ? -1 : 1));
        }
        if (i.ExclusiveStartKey) {
          if (i.ExclusiveStartKey.userId !== user) throw new Error('start key from another partition');
          const at = rows.findIndex((r) => r.sessionId === i.ExclusiveStartKey.sessionId);
          // DynamoDB accepts a start key whose item is gone, and continues after its position.
          rows = at >= 0 ? rows.slice(at + 1) : rows;
        }
        const limit = i.Limit ?? opts.pageBytes ?? 1000;
        const evaluated = rows.slice(0, limit);
        const reachedLimit = evaluated.length === limit;
        let out = evaluated;
        if (i.FilterExpression) {
          if (i.FilterExpression !== 'attribute_not_exists(#ttl) OR #ttl > :now') throw new Error('unsupported filter');
          out = out.filter((it) => it.ttl === undefined || it.ttl > i.ExpressionAttributeValues[':now']);
        }
        const last = evaluated[evaluated.length - 1];
        const res: Item = {};
        if (i.Select === 'COUNT') res.Count = out.length;
        else if (i.IndexName) res.Items = out.map((it) => Object.fromEntries(INDEX_ATTRS.filter((a) => a in it).map((a) => [a, it[a]])));
        else res.Items = out.map((it) => ({ userId: it.userId, sessionId: it.sessionId }));
        if (reachedLimit && last) res.LastEvaluatedKey = i.IndexName ? { userId: last.userId, sessionId: last.sessionId, updatedAt: last.updatedAt } : { userId: last.userId, sessionId: last.sessionId };
        return res;
      }
      case 'BatchWriteCommand': {
        const reqs = Object.values(i.RequestItems)[0] as any[];
        const table = Object.keys(i.RequestItems)[0]!;
        if (reqs.length > 25) throw new Error('batch over 25');
        let skipped: any[] = [];
        if (opts.unprocessedOnce && !unprocessedDone && reqs.length > 1) {
          unprocessedDone = true;
          skipped = reqs.slice(-1);
        }
        for (const r of reqs.filter((x) => !skipped.includes(x))) items.delete(key(r.DeleteRequest.Key.userId, r.DeleteRequest.Key.sessionId));
        return skipped.length ? { UnprocessedItems: { [table]: skipped } } : {};
      }
      default:
        throw new Error(`unsupported command ${name}`);
    }
  }
  return { client: { send }, items, sent };
}
