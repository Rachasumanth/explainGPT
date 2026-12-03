import { beforeEach, describe, expect, it } from 'vitest';
import { SECRET_REFRESH_MS, loadProviderEnv, resetEnvCache } from './env';

function secretsClient(values: (string | Error)[]) {
  let n = 0;
  return {
    reads: () => n,
    options: [] as any[],
    send: async function (this: any, _cmd: unknown, opts?: any) {
      this.options.push(opts);
      const v = values[Math.min(n++, values.length - 1)]!;
      if (v instanceof Error) throw v;
      return { SecretString: v };
    },
  } as any;
}
const base = { PROVIDERS_SECRET_ID: 'arn:secret', OTHER: 'x' };
const secret = (keys: string) => JSON.stringify({ GROQ_API_KEYS: keys, NOT_ALLOWED: 'ignored' });

describe('loadProviderEnv', () => {
  beforeEach(() => resetEnvCache());

  it('returns the base env when no secret is configured', async () => {
    const env = { OTHER: 'x' };
    expect(await loadProviderEnv(env)).toBe(env);
  });

  it('reads the secret once inside the refresh window and takes only listed names', async () => {
    const client = secretsClient([secret('a')]);
    let t = 0;
    const first = await loadProviderEnv(base, client, () => t);
    t += SECRET_REFRESH_MS - 1;
    expect(await loadProviderEnv(base, client, () => t)).toBe(first);
    expect(client.reads()).toBe(1);
    expect(first).toMatchObject({ GROQ_API_KEYS: 'a', OTHER: 'x' });
    expect(first).not.toHaveProperty('NOT_ALLOWED');
  });

  it('picks up new keys in a warm container after the refresh window', async () => {
    const client = secretsClient([secret('old'), secret('new')]);
    let t = 0;
    expect((await loadProviderEnv(base, client, () => t)).GROQ_API_KEYS).toBe('old');
    t += SECRET_REFRESH_MS;
    expect((await loadProviderEnv(base, client, () => t)).GROQ_API_KEYS).toBe('new');
  });

  it('returns the same object when a refresh finds nothing new', async () => {
    const client = secretsClient([secret('a')]);
    let t = 0;
    const first = await loadProviderEnv(base, client, () => t);
    t += SECRET_REFRESH_MS;
    expect(await loadProviderEnv(base, client, () => t)).toBe(first);
    expect(client.reads()).toBe(2);
  });

  it('keeps the last good copy when a refresh fails, and tries again soon', async () => {
    const client = secretsClient([secret('a'), new Error('throttled'), secret('b')]);
    let t = 0;
    await loadProviderEnv(base, client, () => t);
    t += SECRET_REFRESH_MS;
    expect((await loadProviderEnv(base, client, () => t)).GROQ_API_KEYS).toBe('a');
    t += 31_000;
    expect((await loadProviderEnv(base, client, () => t)).GROQ_API_KEYS).toBe('b');
  });

  it('puts a time limit on the secret read', async () => {
    const client = secretsClient([secret('a')]);
    await loadProviderEnv(base, client);
    expect(client.options[0].abortSignal).toBeInstanceOf(AbortSignal);
  });

  it('shares one read between callers that arrive together', async () => {
    const client = secretsClient([secret('a')]);
    await Promise.all([loadProviderEnv(base, client), loadProviderEnv(base, client), loadProviderEnv(base, client)]);
    expect(client.reads()).toBe(1);
  });

  it('does not cache a failed first read, and does not put the cause in the message', async () => {
    const client = secretsClient([Object.assign(new Error('arn:secret AccessDenied key=sk-123'), { name: 'AccessDenied' }), secret('a')]);
    await expect(loadProviderEnv(base, client)).rejects.toThrow('could not read provider secret: AccessDenied');
    await expect(loadProviderEnv(base, client)).resolves.toMatchObject({ GROQ_API_KEYS: 'a' });
  });
});
