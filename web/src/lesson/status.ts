import type { AiFailure } from '../ai/client';
import type { ResponseMeta } from '../lib/schema';
import { OFFLINE_LABEL } from './templates';

export interface FallbackStep {
  provider: string;
  reason: string;
}

export type StatusInfo =
  | { kind: 'none' }
  | { kind: 'pending'; what: 'lesson' | 'doubt' | 'chat' }
  | {
      kind: 'ai';
      provider: string;
      model: string;
      latencyMs: number;
      totalTokens?: number;
      /** Providers that failed before this one answered. Empty means no fallback happened. */
      fallbackFrom: FallbackStep[];
    }
  | { kind: 'offline'; label: typeof OFFLINE_LABEL; reason: string; fallbackFrom: FallbackStep[] }
  // A chat reply written into the app for the starter cards, used when /api/chat cannot be reached.
  | { kind: 'local'; label: typeof LOCAL_LABEL | typeof SHOWCASE_LABEL; reason: string };

export const LOCAL_LABEL = 'built-in reply';
export const SHOWCASE_LABEL = 'showcase lesson';

export function statusFromMeta(meta: ResponseMeta): StatusInfo {
  const { usage } = meta;
  const total = usage.totalTokens ?? (usage.inputTokens !== undefined || usage.outputTokens !== undefined ? (usage.inputTokens ?? 0) + (usage.outputTokens ?? 0) : undefined);
  return {
    kind: 'ai',
    provider: meta.provider,
    model: meta.model,
    latencyMs: meta.latencyMs,
    totalTokens: total,
    fallbackFrom: meta.fallbackFrom,
  };
}

const REASONS: Record<AiFailure['kind'], string> = {
  timeout: 'the AI service timed out',
  network: 'the AI service could not be reached',
  rate_limited: 'too many requests, try again shortly',
  all_providers_failed: 'every AI provider failed',
  auth: 'not allowed to call the AI service',
  invalid_response: 'the AI service sent an unusable answer',
  http: 'the AI service returned an error',
};

export function statusFromFailure(error: AiFailure): StatusInfo {
  return { kind: 'offline', label: OFFLINE_LABEL, reason: REASONS[error.kind], fallbackFrom: error.fallbackFrom ?? [] };
}

export function statusFromLocal(error: AiFailure): StatusInfo {
  return { kind: 'local', label: LOCAL_LABEL, reason: REASONS[error.kind] };
}
