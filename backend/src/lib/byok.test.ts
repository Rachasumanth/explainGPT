import { describe, expect, it } from 'vitest';
import { BYOK_PROVIDERS, BYOK_PROVIDER_IDS, BYOK_CAUSES, BYOK_CAUSE_TEXT, UserLlmSchema, isKeyProblem } from './byok';

const KEY = 'sk-test-0123456789abcdef';

describe('UserLlmSchema', () => {
  it('lists the providers of the spec, each with a key page and a model (BY-1, BY-2)', () => {
    expect([...BYOK_PROVIDER_IDS].sort()).toEqual(['anthropic', 'cloudflare', 'cohere', 'custom', 'deepseek', 'fireworks', 'google', 'groq', 'mistral', 'nvidia', 'openai', 'openrouter', 'together', 'xai']);
    for (const id of BYOK_PROVIDER_IDS) {
      const p = BYOK_PROVIDERS[id];
      if (id === 'custom') continue;
      expect(p.defaultModel, id).not.toBe('');
      expect(p.keyUrl, id).toMatch(/^https:\/\//);
      expect(p.host, id).toMatch(/^[a-z0-9.-]+$/);
      expect(p.path, id).toMatch(/^\//);
    }
    expect(BYOK_PROVIDERS.anthropic.api).toBe('anthropic');
    expect(BYOK_PROVIDERS.google.api).toBe('google');
    expect(BYOK_PROVIDER_IDS.filter((id) => BYOK_PROVIDERS[id].api === 'openai')).toHaveLength(12);
    expect(BYOK_PROVIDERS.cloudflare.needsAccountId).toBe(true);
  });

  it('trims the key and the model and treats empty strings as missing', () => {
    expect(UserLlmSchema.parse({ provider: 'groq', apiKey: `  ${KEY}  `, model: '  ', baseUrl: '', accountId: ' ' })).toEqual({ provider: 'groq', apiKey: KEY });
  });

  it('drops a base URL and an account id that the provider does not use (SEC-703)', () => {
    expect(UserLlmSchema.parse({ provider: 'openai', apiKey: KEY, baseUrl: 'https://evil.example.org', accountId: 'a'.repeat(32) })).toEqual({ provider: 'openai', apiKey: KEY });
  });

  it('requires an https public base URL and a model for a custom endpoint (BY-2)', () => {
    const base = { provider: 'custom', apiKey: KEY, model: 'm' };
    expect(UserLlmSchema.safeParse({ ...base, baseUrl: 'https://llm.example.org/v1' }).success).toBe(true);
    for (const baseUrl of [undefined, 'http://llm.example.org/v1', 'https://127.0.0.1/v1', 'https://llm.example.org:8443/v1']) {
      expect(UserLlmSchema.safeParse({ ...base, baseUrl }).success, String(baseUrl)).toBe(false);
    }
    expect(UserLlmSchema.safeParse({ provider: 'custom', apiKey: KEY, baseUrl: 'https://llm.example.org/v1' }).success).toBe(false);
  });

  it('needs a 32 hex account id for Cloudflare', () => {
    expect(UserLlmSchema.safeParse({ provider: 'cloudflare', apiKey: KEY }).success).toBe(false);
    expect(UserLlmSchema.safeParse({ provider: 'cloudflare', apiKey: KEY, accountId: 'z'.repeat(32) }).success).toBe(false);
    expect(UserLlmSchema.safeParse({ provider: 'cloudflare', apiKey: KEY, accountId: 'AbCdEf0123456789'.repeat(2) }).success).toBe(true);
  });

  it('refuses keys that could break a header, and model names that could change a path', () => {
    for (const apiKey of ['', 'short', `${KEY}\r\nx-evil: 1`, `${KEY} ${KEY}`, `${KEY}\u00e9`, 'x'.repeat(513)]) {
      expect(UserLlmSchema.safeParse({ provider: 'groq', apiKey }).success, JSON.stringify(apiKey)).toBe(false);
    }
    for (const model of ['../x', 'a b', 'a?b=1', 'a#b', 'a\nb', 'm'.repeat(121), '/abs']) {
      expect(UserLlmSchema.safeParse({ provider: 'groq', apiKey: KEY, model }).success, model).toBe(false);
    }
    for (const model of ['openai/gpt-oss-120b', 'google/gemma-4-31b-it:free', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', 'accounts/fireworks/models/llama-v3p3-70b-instruct']) {
      expect(UserLlmSchema.safeParse({ provider: 'groq', apiKey: KEY, model }).success, model).toBe(true);
    }
  });

  it('never repeats the key in an error message', () => {
    for (const bad of [{ provider: 'nope', apiKey: KEY }, { provider: 'groq', apiKey: `${KEY} bad` }, { provider: 'custom', apiKey: KEY, baseUrl: 'http://x.y' }]) {
      const r = UserLlmSchema.safeParse(bad);
      expect(r.success).toBe(false);
      expect(JSON.stringify(r.error?.issues)).not.toContain(KEY);
    }
  });
});

describe('causes', () => {
  it('has a fixed sentence for every cause and marks the ones that repeat', () => {
    for (const c of BYOK_CAUSES) expect(BYOK_CAUSE_TEXT[c].length).toBeGreaterThan(10);
    expect(isKeyProblem('invalid_key')).toBe(true);
    expect(isKeyProblem('timeout')).toBe(false);
    expect(isKeyProblem('provider_error')).toBe(false);
  });
});
