import { createCascade, type Cascade } from '../providers/cascade';
import { loadProviderEnv, type Env } from './env';
import { dynamoCounter, memoryCounter, type Counter } from './rate-limit';
import { dynamoSessionStore, memorySessionStore, type SessionStore } from './session-store';

export interface Deps {
  cascade(): Promise<Cascade>;
  counter: Counter;
  sessions: SessionStore;
  env: Env;
  fetch: typeof fetch;
  now: () => number;
}

// Wired from environment variables. The cloud setup sets table names and the secret id,
// local development leaves them out and gets in-memory stand-ins.
export function createDeps(env: Env = process.env, overrides: Partial<Deps> = {}): Deps {
  const dev = env.NODE_ENV === 'development';
  let cascade: Promise<Cascade> | undefined;

  const counter =
    overrides.counter ??
    (env.RATELIMIT_TABLE ? dynamoCounter(env.RATELIMIT_TABLE) : requireDev(dev, 'RATELIMIT_TABLE', memoryCounter));
  const sessions =
    overrides.sessions ??
    (env.SESSIONS_TABLE ? dynamoSessionStore(env.SESSIONS_TABLE) : requireDev(dev, 'SESSIONS_TABLE', memorySessionStore));

  return {
    env,
    counter,
    sessions,
    fetch: overrides.fetch ?? fetch,
    now: overrides.now ?? Date.now,
    cascade:
      overrides.cascade ??
      (() => {
        cascade ??= loadProviderEnv(env).then((full) => createCascade({ env: full, fetch: overrides.fetch })).catch((err) => {
          cascade = undefined;
          throw err;
        });
        return cascade;
      }),
  };
}

function requireDev<T>(dev: boolean, name: string, make: () => T): T {
  // A deployed Lambda without its table is a configuration bug. Better to crash than to rate limit in memory.
  if (!dev) throw new Error(`${name} is not set`);
  return make();
}
