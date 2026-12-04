import { describe, expect, it, vi } from 'vitest';
import { createCascade, type ForcedTarget } from './cascade';
import { UserKeyFailedError } from './user-failure';
import { ProviderHttpError, type ChatRequest } from './types';

const req: ChatRequest = { system: 's', messages: [{ role: 'user', content: 'q' }], maxTokens: 50, temperature: 0, json: true };
const ok = (text: string) => ({ text, model: 'm', usage: {} });

function target(call: ForcedTarget['call'], over: Partial<ForcedTarget> = {}): ForcedTarget {
  return { provider: 'groq', model: 'user-model', apiKey: 'k-0123456789', call, ...over };
}

// The shared providers are configured, so a test that falls through to them would show it.
const sharedEnv = { GROQ_API_KEYS: 'shared-key-1', GOOGLE_AI_KEYS: 'shared-key-2' };

describe('cascade with a forced provider (BY-5, BY-6)', () => {
  it('calls only the forced provider, with its key and one model whatever the tier', async () => {
    const shared = vi.fn(async () => ok('shared'));
    const call = vi.fn<ForcedTarget['call']>(async () => ok('{"a":1}'));
    const cascade = createCascade({ env: sharedEnv, fetch: shared as any });
    const out = await cascade.run(req, (t) => JSON.parse(t), { tier: 'strong', force: target(call) });
    expect(out.value).toEqual({ a: 1 });
    expect(out.meta).toMatchObject({ provider: 'groq', model: 'm', byok: true, fallbackFrom: [] });
    expect(call.mock.calls[0]![1]).toMatchObject({ apiKey: 'k-0123456789', model: 'user-model' });
    expect(shared).not.toHaveBeenCalled();
  });

  it('does not fall back to the shared providers when the key is refused, and says why', async () => {
    const cascade = createCascade({ env: sharedEnv });
    const err = await cascade.run(req, (t) => t, { force: target(async () => { throw new ProviderHttpError(401, 'http 401'); }) }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(UserKeyFailedError);
    expect(err).toMatchObject({ category: 'invalid_key', provider: 'groq', repeats: true });
    expect((err as UserKeyFailedError).fallbackFrom).toEqual([{ provider: 'groq', reason: 'The provider says this key is not valid.' }]);
  });

  it('keeps nothing between calls: a bad key does not cool down the next key', async () => {
    const cascade = createCascade({ env: {} });
    await cascade.run(req, (t) => t, { force: target(async () => { throw new ProviderHttpError(429, 'http 429'); }) }).catch(() => undefined);
    const out = await cascade.run(req, (t) => t, { force: target(async () => ok('fine'), { apiKey: 'k-other-key-1' }) });
    expect(out.value).toBe('fine');
  });

  it('retries once with the parse error on the same provider, then reports a bad response', async () => {
    const call = vi.fn<ForcedTarget['call']>(async () => ok('not json'));
    const cascade = createCascade({ env: {} });
    const err = await cascade.run(req, (t) => JSON.parse(t), { force: target(call) }).catch((e: unknown) => e);
    expect(call).toHaveBeenCalledTimes(2);
    expect(err).toMatchObject({ category: 'bad_response', repeats: false });
  });

  it('reports a timeout as a cause that does not repeat', async () => {
    const cascade = createCascade({ env: {}, attemptTimeoutMs: 20, deadlineMs: 400 });
    const err = await cascade.run(req, (t) => t, { force: target(() => new Promise(() => undefined)) }).catch((e: unknown) => e);
    expect(err).toMatchObject({ category: 'timeout', repeats: false });
  });

  it('passes the account id to the adapter and not the shared one', async () => {
    const call = vi.fn<ForcedTarget['call']>(async () => ok('x'));
    await createCascade({ env: { CLOUDFLARE_ACCOUNT_ID: 'b'.repeat(32) } }).run(req, (t) => t, { force: target(call, { accountId: 'a'.repeat(32) }) });
    expect(call.mock.calls[0]![1].accountId).toBe('a'.repeat(32));
    call.mockClear();
    await createCascade({ env: { CLOUDFLARE_ACCOUNT_ID: 'b'.repeat(32) } }).run(req, (t) => t, { force: target(call) });
    expect(call.mock.calls[0]![1].accountId).toBeUndefined();
  });
});
