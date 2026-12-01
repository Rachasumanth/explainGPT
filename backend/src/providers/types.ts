import type { Usage } from '../lib/schema';

export type ProviderName =
  | 'google' | 'groq' | 'openrouter' | 'cohere' | 'mistral' | 'nvidia' | 'cloudflare';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  system: string;
  messages: ChatMessage[];
  maxTokens: number;
  temperature: number;
  // Ask the provider for JSON mode where it supports it. The prompt still says it too.
  json: boolean;
}

export interface ChatResult {
  text: string;
  model: string;
  usage: Usage;
}

export type FetchFn = typeof fetch;

export interface CallContext {
  fetch: FetchFn;
  signal: AbortSignal;
  apiKey: string;
  model: string;
  // Only Cloudflare needs this.
  accountId?: string;
}

// Thrown by adapters. `status` drives the cooldown policy, `reason` is safe to show to the client.
export class ProviderHttpError extends Error {
  constructor(readonly status: number, readonly reason: string) {
    super(reason);
    this.name = 'ProviderHttpError';
  }
}

export interface ProviderAdapter {
  name: ProviderName;
  envKeys: string;
  defaultModel: string;
  modelEnv: string;
  // Whether the adapter needs extra config besides keys.
  isConfigured?: (env: Record<string, string | undefined>) => boolean;
  call(req: ChatRequest, ctx: CallContext): Promise<ChatResult>;
}
