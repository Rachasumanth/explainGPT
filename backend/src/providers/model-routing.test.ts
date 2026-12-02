import { describe, expect, it } from 'vitest';
import { createCascade } from './cascade';
import { modelFor, parseAgentModels } from './model-routing';
import type { ChatRequest } from './types';

const req: ChatRequest = { system: 's', messages: [{ role: 'user', content: 'hi' }], maxTokens: 50, temperature: 0.2, json: true };
const parseObj = (t: string) => JSON.parse(t) as { ok: boolean };
const ok = () => new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }], usage: {} }), { status: 200 });

describe('model routing', () => {
  it('uses the provider model when no tier is asked for', () => {
    expect(modelFor('groq', undefined, 'openai/gpt-oss-120b', {})).toBe('openai/gpt-oss-120b');
  });

  it('picks the small model for the fast tier and the normal model for the strong tier', () => {
    expect(modelFor('groq', 'fast', 'openai/gpt-oss-120b', {})).toBe('openai/gpt-oss-20b');
    expect(modelFor('groq', 'strong', 'openai/gpt-oss-120b', {})).toBe('openai/gpt-oss-120b');
    expect(modelFor('google', 'fast', 'gemini-2.5-flash', {})).toBe('gemini-3.1-flash-lite');
  });

  it('keeps the provider model where the table has no entry', () => {
    expect(modelFor('mistral', 'fast', 'mistral-small-latest', {})).toBe('mistral-small-latest');
  });

  it('lets AGENT_MODELS override a tier, and ignores a malformed value', () => {
    const o = parseAgentModels('{"fast":{"groq":"x/y"},"strong":{"google":"gemini-2.5-pro"}}');
    expect(modelFor('groq', 'fast', 'm', o)).toBe('x/y');
    expect(modelFor('google', 'strong', 'm', o)).toBe('gemini-2.5-pro');
    expect(parseAgentModels('{nope')).toEqual({});
    expect(parseAgentModels('{"fast":{"groq":42}}')).toEqual({});
    expect(parseAgentModels('{"fast":{"evil":"x"}}')).toEqual({});
  });
});

describe('cascade run options', () => {
  function setup(env: Record<string, string> = {}) {
    const bodies: any[] = [];
    const fetchFn = (async (_u: any, init: any) => {
      bodies.push(JSON.parse(init.body));
      return ok();
    }) as typeof fetch;
    return { bodies, cascade: createCascade({ env: { PROVIDER_ORDER: 'groq', GROQ_API_KEYS: 'k', ...env }, fetch: fetchFn }) };
  }

  it('sends the tier model to the provider', async () => {
    const { cascade, bodies } = setup();
    const out = await cascade.run(req, parseObj, { tier: 'fast' });
    expect(bodies[0].model).toBe('openai/gpt-oss-20b');
    expect(out.value.ok).toBe(true);
    await cascade.run(req, parseObj, { tier: 'strong' });
    expect(bodies[1].model).toBe('openai/gpt-oss-120b');
    await cascade.run(req, parseObj);
    expect(bodies[2].model).toBe('openai/gpt-oss-120b');
  });

  it('reads AGENT_MODELS from env', async () => {
    const { cascade, bodies } = setup({ AGENT_MODELS: '{"fast":{"groq":"custom/small"}}' });
    await cascade.run(req, parseObj, { tier: 'fast' });
    expect(bodies[0].model).toBe('custom/small');
  });

  it('stops when the per call deadline is spent, even if the cascade deadline is longer', async () => {
    let t = 0;
    const slow = (async () => {
      t += 9_000;
      return new Response('{}', { status: 500 });
    }) as typeof fetch;
    const cascade = createCascade({ env: { PROVIDER_ORDER: 'groq,google', GROQ_API_KEYS: 'a', GOOGLE_AI_KEYS: 'b' }, fetch: slow, now: () => t });
    const err = await cascade.run(req, parseObj, { deadlineMs: 8_000 }).catch((e) => e);
    expect(err.name).toBe('AllProvidersFailedError');
    // groq failed, then the 8 s budget was already gone so google was never tried.
    expect(err.fallbackFrom.map((f: any) => f.provider)).toEqual(['groq']);
  });
});
