import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';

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

let cached: Promise<Env> | undefined;

// Read once per container at cold start. A failed read is not cached so the next request retries.
export function loadProviderEnv(base: Env = process.env, client?: Pick<SecretsManagerClient, 'send'>): Promise<Env> {
  const secretId = base.PROVIDERS_SECRET_ID;
  if (!secretId) return Promise.resolve(base);
  cached ??= (async () => {
    const sm = client ?? new SecretsManagerClient({});
    const res = await sm.send(new GetSecretValueCommand({ SecretId: secretId }));
    return { ...base, ...parseSecretJson(res.SecretString ?? '{}') };
  })().catch((err) => {
    cached = undefined;
    // The SDK error message names the secret, which is fine, but never the value.
    throw new Error(`could not read provider secret: ${(err as Error).name}`);
  });
  return cached;
}

export function resetEnvCache(): void {
  cached = undefined;
}
