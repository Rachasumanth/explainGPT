import { createCascade, type Cascade } from '../providers/cascade';
import { createGuardedFetch } from '../providers/ssrf-guard';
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
  // The only transport for requests that carry the student's own key. It resolves, checks and pins the address (BY-5).
  userFetch: (host: string) => typeof fetch;
  now: () => number;
}

// Wired from environment variables. The cloud setup sets table names and the secret id,
// local development leaves them out and gets in-memory stand-ins.
export function createDeps(env: Env = process.env, overrides: Partial<Deps> = {}): Deps {
  const dev = env.NODE_ENV === 'development';
  let built: { env: Env; cascade: Cascade } | undefined;

  // Each Lambda only gets the tables it uses (the ai function has no SESSIONS_TABLE, sessions has no secret), so a
  // table is resolved on first use. Resolving all of them up front made every ai and media request fail with 500.
  const counter: Counter =
    overrides.counter ??
    lazy<Counter>(() => (env.RATELIMIT_TABLE ? dynamoCounter(env.RATELIMIT_TABLE) : requireDev(dev, 'RATELIMIT_TABLE', memoryCounter)), ['hit']);
  const sessions: SessionStore =
    overrides.sessions ??
    lazy<SessionStore>(() => (env.SESSIONS_TABLE ? dynamoSessionStore(env.SESSIONS_TABLE, undefined, env.SESSIONS_INDEX || undefined) : requireDev(dev, 'SESSIONS_TABLE', memorySessionStore)), ['get', 'put', 'remove', 'list', 'getPrefs', 'putPrefs', 'purge']);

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
    userFetch: overrides.userFetch ?? ((host) => createGuardedFetch({ allowedHosts: [host] })),
    now,
    cascade:
      overrides.cascade ??
      (async () => {
        const full = await loadProviderEnv(env);
        // loadProviderEnv hands back the same object until the secret changes, so a warm container keeps its
        // cooldown state while the keys are the same and starts clean when they are not.
        if (built?.env !== full) built = { env: full, cascade: createCascade({ env: full, fetch: overrides.fetch }) };
        return built.cascade;
      }),
  };
}

// Builds the real thing on the first call. A missing table still fails closed, at the call that needs it.
function lazy<T extends object>(make: () => T, methods: (keyof T)[]): T {
  let real: T | undefined;
  const get = () => (real ??= make());
  const out: Partial<Record<keyof T, unknown>> = {};
  for (const m of methods) out[m] = async (...args: unknown[]) => (get()[m] as (...a: unknown[]) => unknown)(...args);
  return out as T;
}

function requireDev<T>(dev: boolean, name: string, make: () => T): T {
  // A deployed Lambda without its table is a configuration bug. Better to crash than to rate limit in memory.
  if (!dev) throw new Error(`${name} is not set`);
  return make();
}
