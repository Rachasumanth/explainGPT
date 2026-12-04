// A one-off provider built from the student's key (BY-5, BY-10). Nothing here is cached or kept between requests.
import { BYOK_PROVIDERS, type UserLlm } from '../lib/byok';
import { checkHttpsUrl } from '../lib/url-policy';
import { geminiGenerate } from './adapters';
import { createCascade, type Cascade, type ForcedTarget } from './cascade';
import { pickNumber, pickString, postJson } from './http';
import { openAiChat } from './openai-compat';
import { ProviderHttpError, type CallContext, type ChatRequest, type ChatResult, type FetchFn } from './types';

export interface UserTarget {
  target: ForcedTarget;
  /** The one host the guarded fetch may call for this request. */
  host: string;
}

const ANTHROPIC_VERSION = '2023-06-01';

async function anthropicChat(req: ChatRequest, ctx: CallContext): Promise<ChatResult> {
  interface Shape {
    content?: { type?: unknown; text?: unknown }[];
    model?: unknown;
    usage?: { input_tokens?: unknown; output_tokens?: unknown };
  }
  const data = (await postJson('https://api.anthropic.com/v1/messages', { 'x-api-key': ctx.apiKey, 'anthropic-version': ANTHROPIC_VERSION }, {
    model: ctx.model,
    system: req.system,
    messages: req.messages,
    max_tokens: req.maxTokens,
    temperature: req.temperature,
  }, ctx)) as Shape;
  const text = (data.content ?? []).filter((c) => c.type === 'text').map((c) => pickString(c.text)).join('');
  if (!text.trim()) throw new ProviderHttpError(502, 'empty response');
  const input = pickNumber(data.usage?.input_tokens);
  const output = pickNumber(data.usage?.output_tokens);
  return {
    text,
    model: pickString(data.model) || ctx.model,
    usage: { inputTokens: input, outputTokens: output, totalTokens: input !== undefined && output !== undefined ? input + output : undefined },
  };
}

// Providers that accept response_format json_object. Others get the prompt's own instruction only.
const JSON_MODE = new Set(['groq', 'mistral', 'openai', 'together', 'deepseek', 'fireworks', 'xai']);
// Reasoning models from OpenAI take max_completion_tokens and a fixed temperature.
const OPENAI_REASONING = /^(o\d|gpt-5)/i;

export function resolveUserLlm(user: UserLlm): UserTarget {
  const info = BYOK_PROVIDERS[user.provider];
  const model = user.model ?? info.defaultModel;
  const base = { provider: user.provider, model, apiKey: user.apiKey, accountId: user.accountId };

  if (info.api === 'anthropic') return { host: info.host!, target: { ...base, call: anthropicChat } };
  if (info.api === 'google') return { host: info.host!, target: { ...base, call: (req, ctx) => geminiGenerate(req, ctx, { thinkingOff: /flash/i.test(ctx.model) }) } };

  let url: string;
  let host: string;
  if (user.provider === 'custom') {
    // The schema already checked this, and it is checked again because this is the address the backend will call.
    const checked = checkHttpsUrl(user.baseUrl ?? '');
    if (!checked.ok) throw new ProviderHttpError(0, 'address not allowed');
    host = checked.host;
    const path = checked.path.replace(/\/+$/, '');
    url = `https://${host}${path.endsWith('/chat/completions') ? path : `${path}/chat/completions`}`;
  } else {
    // SEC-703: the host comes from the table. A base URL sent along with a known provider was dropped by the schema.
    host = info.host!;
    url = `https://${host}${info.path!.replace('{accountId}', user.accountId ?? '')}`;
  }
  const reasoning = user.provider === 'openai' && OPENAI_REASONING.test(model);
  return {
    host,
    target: {
      ...base,
      call: (req, ctx) =>
        openAiChat(req, ctx, {
          url,
          jsonMode: JSON_MODE.has(user.provider),
          newTokenParam: reasoning,
          extraHeaders: user.provider === 'openrouter' ? { 'x-title': 'explainGPT' } : undefined,
          extraBody: user.provider === 'groq' && model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : undefined,
        }),
    },
  };
}

export interface UserCascadeOptions {
  /** Builds the fetch that resolves, checks and pins the address. Tests pass a fake one. */
  guardedFetch: (host: string) => FetchFn;
  now?: () => number;
}

/** A cascade with one provider and no memory of the key after the request that built it. */
export function createUserCascade(user: UserLlm, opts: UserCascadeOptions): Cascade {
  const { target, host } = resolveUserLlm(user);
  const inner = createCascade({ env: {}, fetch: opts.guardedFetch(host), now: opts.now });
  return {
    providers: () => [],
    run: (req, parse, options) => inner.run(req, parse, { ...options, force: target }),
  };
}
