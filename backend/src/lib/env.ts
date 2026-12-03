import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { logEvent } from './http';

// Only these names may come from the secret, so a bad secret cannot override unrelated config.
const SECRET_KEYS = new Set([
  'GOOGLE_AI_KEYS', 'GROQ_API_KEYS', 'OPENROUTER_API_KEYS', 'COHERE_API_KEYS', 'MISTRAL_API_KEYS',
  'NVIDIA_NIM_API_KEYS', 'CLOUDFLARE_API_TOKENS', 'CLOUDFLARE_ACCOUNT_ID', 'PROVIDER_ORDER',
  'GOOGLE_AI_MODEL', 'GROQ_MODEL', 'OPENROUTER_MODEL', 'COHERE_MODEL', 'MISTRAL_MODEL',
  'NVIDIA_NIM_MODEL', 'CLOUDFLARE_MODEL', 'AGENT_MODELS', 'UNSPLASH_ACCESS_KEYS',
]);

export type Env = Record<string, string | undefined>;

export function parseSecretJson(raw: string): Env {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('secret must be a JSON object');
  const out: Env = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (SECRET_KEYS.has(k) && typeof v === 'string') out[k] = v;
  }
  return out;
}

// A container can live for hours. Reading the secret once at cold start meant keys written by `deploy:secrets`, or
// a first read that happened before they were there, never reached a warm container.
export const SECRET_REFRESH_MS = 5 * 60_000;
// After a failed refresh the last good copy keeps serving and the next try comes sooner.
const SECRET_RETRY_MS = 30_000;
export const SECRET_TIMEOUT_MS = 5000;

interface Loaded {
  env: Env;
  fingerprint: string;
  at: number;
}

let loaded: Loaded | undefined;
let inflight: Promise<Env> | undefined;

// Returns the same object while the content is unchanged, so callers can tell "new keys" from "same keys" by identity.
export function loadProviderEnv(base: Env = process.env, client?: Pick<SecretsManagerClient, 'send'>, now: () => number = Date.now): Promise<Env> {
  const secretId = base.PROVIDERS_SECRET_ID;
  if (!secretId) return Promise.resolve(base);
  if (loaded && now() - loaded.at < SECRET_REFRESH_MS) return Promise.resolve(loaded.env);

  inflight ??= (async () => {
    const sm = client ?? new SecretsManagerClient({});
    // The AWS SDK has no request timeout by default. A stuck socket here would hold every request until the Lambda
    // timeout, past API Gateway's 30 s.
    const res = await sm.send(new GetSecretValueCommand({ SecretId: secretId }), { abortSignal: AbortSignal.timeout(SECRET_TIMEOUT_MS) });
    return { ...base, ...parseSecretJson(res.SecretString ?? '{}') };
  })()
    .then(
      (env) => {
        const fingerprint = JSON.stringify(Object.entries(env).sort(([a], [b]) => (a < b ? -1 : 1)));
        loaded = loaded?.fingerprint === fingerprint ? { ...loaded, at: now() } : { env, fingerprint, at: now() };
        return loaded.env;
      },
      (err: unknown) => {
        // The SDK error message names the secret, which is fine, but never the value.
        const name = err instanceof Error ? err.name : 'error';
        if (!loaded) throw new Error(`could not read provider secret: ${name}`);
        logEvent('secret_refresh_failed', { name });
        loaded = { ...loaded, at: now() - SECRET_REFRESH_MS + SECRET_RETRY_MS };
        return loaded.env;
      },
    )
    .finally(() => {
      inflight = undefined;
    });
  return inflight;
}

export function resetEnvCache(): void {
  loaded = undefined;
  inflight = undefined;
}
