import { describe, expect, it } from 'vitest';
import { dynamoCounter } from './rate-limit';

// The real counter, with the DynamoDB client replaced, to check what it does with an answer that has no count.
function counterWith(attributes: unknown) {
  const sent: any[] = [];
  const client = { send: async (cmd: any) => (sent.push(cmd.input), { Attributes: attributes }) } as any;
  return { counter: dynamoCounter('rate', client), sent };
}

describe('dynamoCounter', () => {
  it('returns the count DynamoDB reports and sets a ttl after the window', async () => {
    const { counter, sent } = counterWith({ count: 4 });
    expect(await counter.hit('lesson#id#user:a', 60, 120_000)).toBe(4);
    expect(sent[0].Key.pk).toBe('lesson#id#user:a#2');
    expect(sent[0].ExpressionAttributeValues[':ttl']).toBe(240);
  });

  it('throws instead of counting one when the update returns no count', async () => {
    await expect(counterWith(undefined).counter.hit('k', 60, 0)).rejects.toThrow();
    await expect(counterWith({}).counter.hit('k', 60, 0)).rejects.toThrow();
    await expect(counterWith({ count: 'x' }).counter.hit('k', 60, 0)).rejects.toThrow();
  });
});
