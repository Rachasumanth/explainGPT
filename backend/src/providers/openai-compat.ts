import { pickNumber, pickString, postJson } from './http';
import { ProviderHttpError, type CallContext, type ChatRequest, type ChatResult } from './types';

interface OpenAiShape {
  choices?: { message?: { content?: unknown } }[];
  model?: unknown;
  usage?: { prompt_tokens?: unknown; completion_tokens?: unknown; total_tokens?: unknown };
}

export interface OpenAiOptions {
  url: string;
  // Some free routes reject response_format, so it is opt-in per provider.
  jsonMode: boolean;
  extraHeaders?: Record<string, string>;
  extraBody?: Record<string, unknown>;
  // Newer OpenAI models answer 400 to max_tokens and to a temperature other than the default.
  newTokenParam?: boolean;
}

export async function openAiChat(req: ChatRequest, ctx: CallContext, opts: OpenAiOptions): Promise<ChatResult> {
  const body = {
    model: ctx.model,
    messages: [{ role: 'system', content: req.system }, ...req.messages],
    ...(opts.newTokenParam ? { max_completion_tokens: req.maxTokens } : { max_tokens: req.maxTokens, temperature: req.temperature }),
    stream: false,
    ...(req.json && opts.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    ...opts.extraBody,
  };
  const data = (await postJson(
    opts.url,
    { authorization: `Bearer ${ctx.apiKey}`, ...opts.extraHeaders },
    body,
    ctx,
  )) as OpenAiShape;

  const text = pickString(data.choices?.[0]?.message?.content);
  if (!text.trim()) throw new ProviderHttpError(502, 'empty response');
  const input = pickNumber(data.usage?.prompt_tokens);
  const output = pickNumber(data.usage?.completion_tokens);
  return {
    text,
    model: pickString(data.model) || ctx.model,
    usage: {
      inputTokens: input,
      outputTokens: output,
      totalTokens: pickNumber(data.usage?.total_tokens) ?? (input !== undefined && output !== undefined ? input + output : undefined),
    },
  };
}
