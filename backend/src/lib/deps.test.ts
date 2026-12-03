import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeps } from './deps';
import { memoryCounter } from './rate-limit';
import { loadProviderEnv } from './env';

vi.mock('./env', () => ({ loadProviderEnv: vi.fn(async (env: unknown) => env) }));

// The ai and media functions have no SESSIONS_TABLE and the sessions function has no secret, so building deps for one
// function must not need the tables of another.
describe('createDeps in production', () => {
  const prod = { NODE_ENV: 'production', RATELIMIT_TABLE: 'rate' };

  it('builds without the tables this function does not use', () => {
    expect(() => createDeps(prod, { counter: memoryCounter() })).not.toThrow();
    expect(() => createDeps({ NODE_ENV: 'production' })).not.toThrow();
  });

  it('refuses at the call when a needed table is not configured, instead of using memory', async () => {
    const deps = createDeps({ NODE_ENV: 'production' });
    await expect(deps.sessions.get('user:a', 'session-0001')).rejects.toThrow('SESSIONS_TABLE is not set');
    await expect(deps.counter.hit('k', 60, 0)).rejects.toThrow('RATELIMIT_TABLE is not set');
  });

  it('still uses memory stand-ins in development', async () => {
    const deps = createDeps({ NODE_ENV: 'development' });
    expect(await deps.counter.hit('k', 60, 0)).toBe(1);
    expect(await deps.counter.hit('k', 60, 0)).toBe(2);
  });
});

describe('cascade in a warm container', () => {
  const load = vi.mocked(loadProviderEnv);
  beforeEach(() => load.mockReset());

  it('is built once while the secret is unchanged, so cooldowns survive between requests', async () => {
    const env = { GROQ_API_KEYS: 'a' };
    load.mockResolvedValue(env);
    const deps = createDeps({ NODE_ENV: 'development' }, { counter: memoryCounter() });
    expect(await deps.cascade()).toBe(await deps.cascade());
  });

  it('is rebuilt with the new keys when the secret changes', async () => {
    load.mockResolvedValueOnce({ GROQ_API_KEYS: 'old' }).mockResolvedValueOnce({ GROQ_API_KEYS: 'new' });
    const deps = createDeps({ NODE_ENV: 'development' }, { counter: memoryCounter() });
    const first = await deps.cascade();
    const second = await deps.cascade();
    expect(second).not.toBe(first);
    expect(first.providers()[0]).toMatchObject({ provider: 'groq', keys: 1 });
    expect(second.providers()[0]).toMatchObject({ provider: 'groq', keys: 1 });
  });

  it('does not keep a failed secret read', async () => {
    load.mockRejectedValueOnce(new Error('could not read provider secret: X')).mockResolvedValueOnce({ GROQ_API_KEYS: 'a' });
    const deps = createDeps({ NODE_ENV: 'development' }, { counter: memoryCounter() });
    await expect(deps.cascade()).rejects.toThrow();
    expect((await deps.cascade()).providers()).toHaveLength(1);
  });
});
