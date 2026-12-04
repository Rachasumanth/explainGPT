import { pickNumber, pickString, postJson } from './http';
import { openAiChat } from './openai-compat';
import { ProviderHttpError, type CallContext, type ChatRequest, type ChatResult, type ProviderAdapter, type ProviderName } from './types';

// Model ids checked against each provider's model list endpoint. Override with the *_MODEL env vars,
// because free-tier lineups change often.
// Shared with the student's own Google key. `thinkingOff` is false for models that cannot switch thinking off.
export async function geminiGenerate(req: ChatRequest, ctx: CallContext, opts: { thinkingOff: boolean }): Promise<ChatResult> {
  interface GeminiShape {
    candidates?: { content?: { parts?: { text?: unknown; thought?: unknown }[] } }[];
    usageMetadata?: { promptTokenCount?: unknown; candidatesTokenCount?: unknown; totalTokenCount?: unknown };
    modelVersion?: unknown;
  }
  // The key goes in a header so it never shows up in a URL, which error messages and proxies tend to log.
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ctx.model)}:generateContent`;
  const data = (await postJson(url, { 'x-goog-api-key': ctx.apiKey }, {
    systemInstruction: { parts: [{ text: req.system }] },
    contents: req.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    generationConfig: {
      temperature: req.temperature,
      maxOutputTokens: req.maxTokens,
      ...(req.json ? { responseMimeType: 'application/json' } : {}),
      // Thinking tokens eat the output budget and add seconds. A lesson plan does not need them.
      ...(opts.thinkingOff ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
    },
  }, ctx)) as GeminiShape;

  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const text = parts.filter((p) => p.thought !== true).map((p) => pickString(p.text)).join('');
  if (!text.trim()) throw new ProviderHttpError(502, 'empty response');
  const u = data.usageMetadata;
  return {
    text,
    model: pickString(data.modelVersion) || ctx.model,
    usage: {
      inputTokens: pickNumber(u?.promptTokenCount),
      outputTokens: pickNumber(u?.candidatesTokenCount),
      totalTokens: pickNumber(u?.totalTokenCount),
    },
  };
}

const google: ProviderAdapter = {
  name: 'google',
  envKeys: 'GOOGLE_AI_KEYS',
  modelEnv: 'GOOGLE_AI_MODEL',
  defaultModel: 'gemini-3.5-flash-lite',
  call: (req, ctx) => geminiGenerate(req, ctx, { thinkingOff: true }),
};

const groq: ProviderAdapter = {
  name: 'groq',
  envKeys: 'GROQ_API_KEYS',
  modelEnv: 'GROQ_MODEL',
  defaultModel: 'openai/gpt-oss-120b',
  call: (req, ctx) =>
    openAiChat(req, ctx, {
      url: 'https://api.groq.com/openai/v1/chat/completions',
      jsonMode: true,
      // gpt-oss is a reasoning model. Low effort keeps latency inside the 12 s budget.
      extraBody: ctx.model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : undefined,
    }),
};

const openrouter: ProviderAdapter = {
  name: 'openrouter',
  envKeys: 'OPENROUTER_API_KEYS',
  modelEnv: 'OPENROUTER_MODEL',
  defaultModel: 'google/gemma-4-31b-it:free',
  call: (req, ctx) =>
    openAiChat(req, ctx, {
      url: 'https://openrouter.ai/api/v1/chat/completions',
      jsonMode: false,
      extraHeaders: { 'x-title': 'explainGPT' },
    }),
};

const mistral: ProviderAdapter = {
  name: 'mistral',
  envKeys: 'MISTRAL_API_KEYS',
  modelEnv: 'MISTRAL_MODEL',
  defaultModel: 'mistral-small-latest',
  call: (req, ctx) => openAiChat(req, ctx, { url: 'https://api.mistral.ai/v1/chat/completions', jsonMode: true }),
};

const nvidia: ProviderAdapter = {
  name: 'nvidia',
  envKeys: 'NVIDIA_NIM_API_KEYS',
  modelEnv: 'NVIDIA_NIM_MODEL',
  defaultModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
  call: (req, ctx) => openAiChat(req, ctx, { url: 'https://integrate.api.nvidia.com/v1/chat/completions', jsonMode: false }),
};

const cohere: ProviderAdapter = {
  name: 'cohere',
  envKeys: 'COHERE_API_KEYS',
  modelEnv: 'COHERE_MODEL',
  defaultModel: 'command-a-03-2025',
  async call(req, ctx) {
    interface CohereShape {
      message?: { content?: { type?: unknown; text?: unknown }[] };
      usage?: { tokens?: { input_tokens?: unknown; output_tokens?: unknown } };
    }
    const data = (await postJson('https://api.cohere.com/v2/chat', { authorization: `Bearer ${ctx.apiKey}` }, {
      model: ctx.model,
      messages: [{ role: 'system', content: req.system }, ...req.messages],
      max_tokens: req.maxTokens,
      temperature: req.temperature,
      stream: false,
      ...(req.json ? { response_format: { type: 'json_object' } } : {}),
    }, ctx)) as CohereShape;

    const text = (data.message?.content ?? []).filter((c) => c.type === 'text').map((c) => pickString(c.text)).join('');
    if (!text.trim()) throw new ProviderHttpError(502, 'empty response');
    const input = pickNumber(data.usage?.tokens?.input_tokens);
    const output = pickNumber(data.usage?.tokens?.output_tokens);
    return {
      text,
      model: ctx.model,
      usage: { inputTokens: input, outputTokens: output, totalTokens: input !== undefined && output !== undefined ? input + output : undefined },
    };
  },
};

const cloudflare: ProviderAdapter = {
  name: 'cloudflare',
  envKeys: 'CLOUDFLARE_API_TOKENS',
  modelEnv: 'CLOUDFLARE_MODEL',
  defaultModel: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  // Without an account id the URL cannot be built, so the provider counts as not configured.
  isConfigured: (env) => /^[a-f0-9]{32}$/i.test((env.CLOUDFLARE_ACCOUNT_ID ?? '').trim()),
  call(req, ctx) {
    if (!ctx.accountId) throw new ProviderHttpError(500, 'missing account id');
    // OpenAI-compatible endpoint, so the same parser works. The account id is validated as hex
    // in isConfigured, which keeps it from altering the URL path.
    return openAiChat(req, ctx, {
      url: `https://api.cloudflare.com/client/v4/accounts/${ctx.accountId}/ai/v1/chat/completions`,
      jsonMode: false,
    });
  },
};

export const ADAPTERS: Record<ProviderName, ProviderAdapter> = { google, groq, openrouter, mistral, nvidia, cohere, cloudflare };

// Fastest and most reliable for 1.5k-token JSON first. Checked 2026-12-02: mistral answers 402 and nvidia times out on these
// free keys, so they go last. Override with PROVIDER_ORDER.
export const DEFAULT_ORDER: ProviderName[] = ['groq', 'google', 'cohere', 'openrouter', 'nvidia', 'mistral', 'cloudflare'];
