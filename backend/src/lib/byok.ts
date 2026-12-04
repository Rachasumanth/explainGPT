// Bring your own key. Shared by backend and web, so this file imports only zod and the pure URL policy.
// The key travels in the JSON body of the AI routes and lives in memory for that one request (SEC-701).
import { z } from 'zod';
import { checkHttpsUrl, URL_REFUSAL_TEXT } from './url-policy';

export const BYOK_PROVIDER_IDS = [
  'groq', 'google', 'openrouter', 'cohere', 'mistral', 'nvidia', 'cloudflare',
  'openai', 'anthropic', 'together', 'deepseek', 'fireworks', 'xai', 'custom',
] as const;
export type ByokProviderId = (typeof BYOK_PROVIDER_IDS)[number];

export interface ByokProvider {
  id: ByokProviderId;
  label: string;
  /** Wire format. Everything except Anthropic and Google speaks the OpenAI chat format (BY-10). */
  api: 'openai' | 'anthropic' | 'google';
  /** The one host this provider may be called on (SEC-703). Custom has none, it uses the student's base URL. */
  host?: string;
  /** Endpoint path. `{accountId}` is filled for Cloudflare. */
  path?: string;
  defaultModel: string;
  keyUrl: string;
  needsAccountId?: boolean;
}

// Hosts and paths were taken from each provider's API reference. Default models are cheap, widely available ones.
export const BYOK_PROVIDERS: Record<ByokProviderId, ByokProvider> = {
  groq: { id: 'groq', label: 'Groq', api: 'openai', host: 'api.groq.com', path: '/openai/v1/chat/completions', defaultModel: 'openai/gpt-oss-120b', keyUrl: 'https://console.groq.com/keys' },
  google: { id: 'google', label: 'Google AI', api: 'google', host: 'generativelanguage.googleapis.com', path: '/v1beta/models/{model}:generateContent', defaultModel: 'gemini-3.1-flash-lite', keyUrl: 'https://aistudio.google.com/apikey' },
  openrouter: { id: 'openrouter', label: 'OpenRouter', api: 'openai', host: 'openrouter.ai', path: '/api/v1/chat/completions', defaultModel: 'google/gemma-4-31b-it:free', keyUrl: 'https://openrouter.ai/keys' },
  cohere: { id: 'cohere', label: 'Cohere', api: 'openai', host: 'api.cohere.com', path: '/compatibility/v1/chat/completions', defaultModel: 'command-a-03-2025', keyUrl: 'https://dashboard.cohere.com/api-keys' },
  mistral: { id: 'mistral', label: 'Mistral', api: 'openai', host: 'api.mistral.ai', path: '/v1/chat/completions', defaultModel: 'mistral-small-latest', keyUrl: 'https://console.mistral.ai/api-keys' },
  nvidia: { id: 'nvidia', label: 'NVIDIA NIM', api: 'openai', host: 'integrate.api.nvidia.com', path: '/v1/chat/completions', defaultModel: 'meta/llama-3.3-70b-instruct', keyUrl: 'https://build.nvidia.com/settings/api-keys' },
  cloudflare: { id: 'cloudflare', label: 'Cloudflare Workers AI', api: 'openai', host: 'api.cloudflare.com', path: '/client/v4/accounts/{accountId}/ai/v1/chat/completions', defaultModel: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', keyUrl: 'https://dash.cloudflare.com/profile/api-tokens', needsAccountId: true },
  openai: { id: 'openai', label: 'OpenAI', api: 'openai', host: 'api.openai.com', path: '/v1/chat/completions', defaultModel: 'gpt-4o-mini', keyUrl: 'https://platform.openai.com/api-keys' },
  anthropic: { id: 'anthropic', label: 'Anthropic', api: 'anthropic', host: 'api.anthropic.com', path: '/v1/messages', defaultModel: 'claude-haiku-4-5', keyUrl: 'https://console.anthropic.com/settings/keys' },
  together: { id: 'together', label: 'Together AI', api: 'openai', host: 'api.together.xyz', path: '/v1/chat/completions', defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', keyUrl: 'https://api.together.ai/settings/api-keys' },
  deepseek: { id: 'deepseek', label: 'DeepSeek', api: 'openai', host: 'api.deepseek.com', path: '/chat/completions', defaultModel: 'deepseek-chat', keyUrl: 'https://platform.deepseek.com/api_keys' },
  fireworks: { id: 'fireworks', label: 'Fireworks', api: 'openai', host: 'api.fireworks.ai', path: '/inference/v1/chat/completions', defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct', keyUrl: 'https://fireworks.ai/account/api-keys' },
  xai: { id: 'xai', label: 'xAI', api: 'openai', host: 'api.x.ai', path: '/v1/chat/completions', defaultModel: 'grok-3-mini', keyUrl: 'https://console.x.ai' },
  custom: { id: 'custom', label: 'Custom OpenAI-compatible', api: 'openai', defaultModel: '', keyUrl: '' },
};

export const KEY_MIN_CHARS = 8;
export const KEY_MAX_CHARS = 512;
const MODEL_PATTERN = /^[A-Za-z0-9@][A-Za-z0-9._:/@+-]{0,119}$/;
const ACCOUNT_ID_PATTERN = /^[a-f0-9]{32}$/i;

/**
 * A key is sent in an HTTP header, so it has to be one printable token. Whitespace, control characters and anything
 * outside ASCII cannot appear in a real key and would allow header injection (CWE-113).
 */
export const ApiKeySchema = z
  .string()
  .trim()
  .min(KEY_MIN_CHARS, 'The key looks too short.')
  .max(KEY_MAX_CHARS, 'The key looks too long.')
  .regex(/^[\x21-\x7e]+$/, 'The key has characters that are not allowed.');

export const UserLlmSchema = z
  .object({
    provider: z.enum(BYOK_PROVIDER_IDS),
    apiKey: ApiKeySchema,
    model: z.preprocess((v) => (typeof v === 'string' ? v.trim() || undefined : v), z.string().regex(MODEL_PATTERN, 'The model name has characters that are not allowed.').optional()),
    baseUrl: z.preprocess((v) => (typeof v === 'string' ? v.trim() || undefined : v), z.string().max(300).optional()),
    accountId: z.preprocess((v) => (typeof v === 'string' ? v.trim() || undefined : v), z.string().regex(ACCOUNT_ID_PATTERN, 'The account id is 32 hex characters.').optional()),
  })
  .superRefine((u, ctx) => {
    if (u.provider === 'custom') {
      const checked = checkHttpsUrl(u.baseUrl ?? '');
      if (!checked.ok) ctx.addIssue({ code: 'custom', path: ['baseUrl'], message: URL_REFUSAL_TEXT[checked.reason] });
      if (!u.model) ctx.addIssue({ code: 'custom', path: ['model'], message: 'A custom endpoint needs a model name.' });
    }
    if (BYOK_PROVIDERS[u.provider].needsAccountId && !u.accountId) {
      ctx.addIssue({ code: 'custom', path: ['accountId'], message: 'This provider needs your account id.' });
    }
  })
  // SEC-703: a known provider is called on its own fixed host. A base URL that came with it is dropped here, so no
  // later code can see it, and an account id that the provider does not use goes the same way.
  .transform((u) => ({
    provider: u.provider,
    apiKey: u.apiKey,
    ...(u.model ? { model: u.model } : {}),
    ...(u.provider === 'custom' ? { baseUrl: u.baseUrl } : {}),
    ...(BYOK_PROVIDERS[u.provider].needsAccountId ? { accountId: u.accountId } : {}),
  }));
export type UserLlm = z.output<typeof UserLlmSchema>;

/** Fixed categories for what went wrong with the student's key. Provider text never reaches the client (SEC-705). */
export const BYOK_CAUSES = [
  'invalid_key', 'no_access', 'model_not_found', 'rate_limited', 'quota', 'rejected',
  'timeout', 'unreachable', 'provider_error', 'bad_response', 'blocked_url',
] as const;
export type ByokCause = (typeof BYOK_CAUSES)[number];

export const BYOK_CAUSE_TEXT: Record<ByokCause, string> = {
  invalid_key: 'The provider says this key is not valid.',
  no_access: 'This key has no access to the model.',
  model_not_found: 'The provider does not know this model name.',
  rate_limited: 'The provider is rate limiting this key. Try again in a minute.',
  quota: 'The provider says this key is out of credit or quota.',
  rejected: 'The provider rejected the request. Check the key and the model name.',
  timeout: 'The provider took too long to answer.',
  unreachable: 'The provider could not be reached.',
  provider_error: 'The provider had an error on its side.',
  bad_response: 'The provider answered in a way I could not read.',
  blocked_url: 'That address is not allowed. Use the public https address of the provider.',
};

export const ByokTestRequestSchema = z.object({ userLlm: UserLlmSchema });
export const ByokTestResponseSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), provider: z.string(), model: z.string(), latencyMs: z.number().int().nonnegative() }),
  z.object({ ok: z.literal(false), cause: z.enum(BYOK_CAUSES), message: z.string() }),
]);
export type ByokTestResponse = z.output<typeof ByokTestResponseSchema>;

/** Whether this failure repeats for every call with the same key, so a lesson should stop and say so (BY-6). */
export function isKeyProblem(cause: ByokCause): boolean {
  return cause === 'invalid_key' || cause === 'no_access' || cause === 'model_not_found' || cause === 'rate_limited' || cause === 'quota' || cause === 'rejected' || cause === 'blocked_url';
}
