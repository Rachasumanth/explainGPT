// One agent call = one cascade call with its own model tier and an 8 s budget (DS-8, DS-10).
import { logEvent } from '../lib/http';
import type { Cascade } from '../providers/cascade';
import { UserKeyFailedError } from '../providers/user-failure';
import type { ModelTier } from '../providers/model-routing';
import type { ChatRequest } from '../providers/types';
import type { AgentMeta, AgentName, DirectorMeta } from './api';

// Planner and finder are small decisions, and a doubt is a student waiting. Beat directors write the lines.
export const AGENT_TIERS: Record<AgentName, ModelTier> = { planner: 'fast', finder: 'fast', beat: 'strong', doubt: 'fast' };
export const AGENT_DEADLINE_MS = 8000;
// Shorter than the budget so a slow first provider leaves time for the next one. A fast-tier answer
// normally lands in about a second, so a stalled one gives up at 3 s and the next provider still has 5 s.
export const AGENT_ATTEMPT_MS: Record<ModelTier, number> = { fast: 3000, strong: 6000 };

export interface AgentResult<T> {
  value: T;
  meta: AgentMeta;
}

export async function runAgent<T>(
  cascade: Cascade,
  agent: AgentName,
  req: ChatRequest,
  parse: (text: string) => T,
  budgetMs: number,
): Promise<AgentResult<T>> {
  const out = await cascade.run(req, parse, {
    tier: AGENT_TIERS[agent],
    deadlineMs: Math.max(1, Math.min(AGENT_DEADLINE_MS, budgetMs)),
    attemptTimeoutMs: AGENT_ATTEMPT_MS[AGENT_TIERS[agent]],
  });
  const meta: AgentMeta = {
    agent,
    source: 'model',
    provider: out.meta.provider,
    model: out.meta.model,
    latencyMs: out.meta.totalMs,
    tokens: out.meta.usage.totalTokens,
    fallbackFrom: out.meta.fallbackFrom,
    ...(out.meta.byok ? { byok: true } : {}),
  };
  logAgent(meta);
  return { value: out.value, meta };
}

export function rulesMeta(agent: AgentName, fallbackFrom: AgentMeta['fallbackFrom'], latencyMs: number): AgentMeta {
  const meta: AgentMeta = { agent, source: 'rules', provider: 'rules', model: 'rules', latencyMs, fallbackFrom };
  logAgent(meta);
  return meta;
}

export function skippedMeta(agent: AgentName): AgentMeta {
  return { agent, source: 'skipped', provider: 'none', model: 'none', latencyMs: 0, fallbackFrom: [] };
}

// Names, numbers and provider ids only. Never prompts or student text (SEC-008, SEC-106).
function logAgent(m: AgentMeta): void {
  logEvent('director_agent', { agent: m.agent, source: m.source, provider: m.provider, model: m.model, latencyMs: m.latencyMs, tokens: m.tokens, fallbacks: m.fallbackFrom.length, reasons: m.fallbackFrom.map((f) => `${f.provider}:${f.reason}`).join(",") });
}

export function failureList(err: unknown): AgentMeta['fallbackFrom'] {
  const list = (err as { fallbackFrom?: unknown })?.fallbackFrom;
  if (Array.isArray(list)) return list.filter((f): f is { provider: string; reason: string } => typeof f?.provider === 'string' && typeof f?.reason === 'string');
  return [{ provider: 'agent', reason: err instanceof Error ? err.name : 'error' }];
}

/** `main` is the agent that wrote the words. Usage adds up every agent that ran. */
export function buildMeta(agents: AgentMeta[], main: AgentMeta, totalMs: number): DirectorMeta {
  const tokens = agents.reduce((n, a) => n + (a.tokens ?? 0), 0);
  return {
    provider: main.provider,
    model: main.model,
    latencyMs: main.latencyMs,
    totalMs: Math.max(0, Math.round(totalMs)),
    usage: tokens ? { totalTokens: tokens } : {},
    fallbackFrom: agents.flatMap((a) => a.fallbackFrom),
    agents,
    usedRules: agents.some((a) => a.source === 'rules'),
    ...(agents.some((a) => a.byok) ? { byok: true } : {}),
  };
}

/**
 * BY-6: when the student's key was refused, rules must not hide it. A lesson that quietly plays rule based beats
 * looks like it worked, and the student never learns the key is the problem. Slow or unreachable answers still fall back (DS-8).
 */
export function rethrowKeyProblem(err: unknown): void {
  if (err instanceof UserKeyFailedError && err.repeats) throw err;
}
