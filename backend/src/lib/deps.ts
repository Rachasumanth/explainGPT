import { createCascade, type Cascade } from '../providers/cascade';
import { loadProviderEnv, type Env } from './env';
import { createMediaService, dynamoMediaCache, memoryMediaCache, type MediaService } from './media';
import { parseKeyList } from '../providers/key-pool';
import type { CatalogPort } from '../director/catalog';
import { dynamoCounter, memoryCounter, type Counter } from './rate-limit';
import { dynamoSessionStore, memorySessionStore, type SessionStore } from './session-store';

export interface Deps {
  cascade(): Promise<Cascade>;
  counter: Counter;
  sessions: SessionStore;
  media: MediaService;
  // Optional until catalog v2 lands. The handlers fall back to the empty stand-in in director/catalog.ts.
  catalog?: CatalogPort;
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

  const doFetch = overrides.fetch ?? fetch;
  const now = overrides.now ?? Date.now;
  // A missing cache table only costs upstream calls, so unlike the counter it may fall back to memory anywhere.
  const mediaCache = env.MEDIA_CACHE_TABLE ? dynamoMediaCache(env.MEDIA_CACHE_TABLE, now) : memoryMediaCache(now);

  return {
    env,
    counter,
    sessions,
    media:
      overrides.media ??
      createMediaService({
        // Keys can live in Secrets Manager, so they are read on first use like the provider keys.
        keys: async () => parseKeyList((await loadProviderEnv(env)).UNSPLASH_ACCESS_KEYS),
        fetch: doFetch,
        cache: mediaCache,
        now,
      }),
    catalog: overrides.catalog,
    fetch: doFetch,
    now,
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
