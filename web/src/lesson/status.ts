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
      /** Milliseconds from the student's request to the first word of the first beat (DS-17). */
      firstWordMs?: number;
      /** The answer came from the student's own key (BY-7). */
      byok?: boolean;
    }
  | { kind: 'offline'; label: typeof OFFLINE_LABEL; reason: string; fallbackFrom: FallbackStep[]; firstWordMs?: number }
  // A chat reply written into the app for the starter cards, used when /api/chat cannot be reached.
  | { kind: 'local'; label: typeof LOCAL_LABEL | typeof SHOWCASE_LABEL | typeof SAVED_LABEL; reason: string; firstWordMs?: number };

export const LOCAL_LABEL = 'built-in reply';
export const SHOWCASE_LABEL = 'showcase lesson';
export const SAVED_LABEL = 'saved lesson';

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
    ...(meta.byok ? { byok: true } : {}),
  };
}

/**
 * One status for a directed lesson, which makes several calls. `path` are the calls the student waited for (the outline
 * and the first beat), they give the latency. `all` are every call so far, they give the providers and the tokens.
 */
export function statusFromMetas(path: readonly ResponseMeta[], all: readonly ResponseMeta[]): StatusInfo {
  const last = path[path.length - 1] ?? all[all.length - 1];
  if (!last) return { kind: 'none' };
  const providers = [...new Set(all.map((m) => m.provider))];
  const tokens = all.map((m) => statusFromMeta(m)).map((s) => (s.kind === 'ai' ? s.totalTokens : undefined));
  const known = tokens.filter((t): t is number => t !== undefined);
  return {
    kind: 'ai',
    provider: providers.join('+'),
    model: last.model,
    latencyMs: path.reduce((n, m) => n + m.latencyMs, 0),
    totalTokens: known.length ? known.reduce((a, b) => a + b, 0) : undefined,
    fallbackFrom: all.flatMap((m) => m.fallbackFrom),
    ...(all.some((m) => m.byok) ? { byok: true } : {}),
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
  user_key: 'your own API key did not work',
};

export function statusFromFailure(error: AiFailure): StatusInfo {
  return { kind: 'offline', label: OFFLINE_LABEL, reason: REASONS[error.kind], fallbackFrom: error.fallbackFrom ?? [] };
}

export function statusFromLocal(error: AiFailure): StatusInfo {
  return { kind: 'local', label: LOCAL_LABEL, reason: REASONS[error.kind] };
}
