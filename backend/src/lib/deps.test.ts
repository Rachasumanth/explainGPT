import { describe, expect, it } from 'vitest';
import { createDeps } from './deps';
import { memoryCounter } from './rate-limit';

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
