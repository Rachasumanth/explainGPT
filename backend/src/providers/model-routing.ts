import { z } from 'zod';
import type { ProviderName } from './types';

// Small agents (planner, object finder, doubts) are latency bound, beat directors are quality bound.
// A provider that is not listed for a tier uses its normal model for both.
export type ModelTier = 'fast' | 'strong';

// The Gemini 2.5 models answer 404 "no longer available to new users" on current keys, so google uses the 3.x ids.
const DEFAULT_TABLE: Record<ModelTier, Partial<Record<ProviderName, string>>> = {
  fast: { groq: 'openai/gpt-oss-20b', google: 'gemini-3.1-flash-lite' },
  strong: { groq: 'openai/gpt-oss-120b', google: 'gemini-3-flash-preview' },
};

const PROVIDERS = ['google', 'groq', 'openrouter', 'cohere', 'mistral', 'nvidia', 'cloudflare'] as const;
const TierOverride = z.partialRecord(z.enum(PROVIDERS), z.string().trim().min(1).max(120));
const AgentModelsSchema = z.object({ fast: TierOverride.optional(), strong: TierOverride.optional() });

// AGENT_MODELS is optional JSON such as {"fast":{"groq":"openai/gpt-oss-20b"},"strong":{"google":"gemini-2.5-pro"}}.
// A bad value is ignored, because a typo in config must not take lessons down.
export function parseAgentModels(raw: string | undefined): z.output<typeof AgentModelsSchema> {
  if (!raw?.trim()) return {};
  try {
    const parsed = AgentModelsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export function modelFor(provider: ProviderName, tier: ModelTier | undefined, providerModel: string, overrides: z.output<typeof AgentModelsSchema>): string {
  if (!tier) return providerModel;
  return overrides[tier]?.[provider] ?? DEFAULT_TABLE[tier][provider] ?? providerModel;
}
