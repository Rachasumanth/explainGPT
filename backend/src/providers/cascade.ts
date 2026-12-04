import { BYOK_CAUSE_TEXT } from '../lib/byok';
import { KeyPool, COOLDOWN_AUTH_MS, COOLDOWN_NETWORK_MS, COOLDOWN_TRANSIENT_MS, parseKeyList } from './key-pool';
import { ADAPTERS, DEFAULT_ORDER } from './adapters';
import { modelFor, parseAgentModels, type ModelTier } from './model-routing';
import {
  ProviderHttpError,
  type ChatMessage,
  type ChatRequest,
  type FetchFn,
  type ProviderAdapter,
  type ProviderName,
} from './types';
import { safeSlice, type ResponseMeta, type Usage } from '../lib/schema';
import { classifyUserFailure, UserKeyFailedError } from './user-failure';

export const ATTEMPT_TIMEOUT_MS = 12_000;
// API Gateway cuts HTTP APIs off at 30 s, so the whole cascade has to answer or give up before that.
export const DEFAULT_DEADLINE_MS = 26_000;
const MAX_KEYS_PER_PROVIDER = 2;
// Cap on what one provider answer may be. A 4096 token answer is about 16k characters, so this is generous.
// Longer text goes to repair code that is linear but not free, and is not a lesson anyway.
export const MAX_OUTPUT_CHARS = 100_000;
// A model that was removed answers 404 for every key. Only that model is skipped, not the provider's other tier.
const COOLDOWN_MODEL_MS = 10 * 60_000;
// A timeout counts against the provider only if the attempt had most of its normal time. When the call budget
// left 800 ms, a timeout says nothing about the provider and must not park it for everyone.
const FAIR_ATTEMPT_SHARE = 0.75;
// What the answer was, not how the provider is doing: a new request can go to the same provider.
const CONTENT_REASONS = new Set(['empty response', 'bad response body', 'invalid output', 'output too large']);

const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
const wellFormed = (s: string) => s.replace(LONE_SURROGATE, '\ufffd');

// A text cut in the middle of an emoji, or a student typing half of one, leaves a lone surrogate. JSON.stringify
// writes it as \ud83d, and several providers answer 400 or 422 to that. Every provider then fails on the same
// request, so one odd character turned into "all providers failed".
export function wellFormedRequest(req: ChatRequest): ChatRequest {
  return { ...req, system: wellFormed(req.system), messages: req.messages.map((m) => ({ ...m, content: wellFormed(m.content) })) };
}

// The model name comes from the provider's answer and goes to the client and the logs.
function cleanModelName(name: string, fallback: string): string {
  const clean = safeSlice(name.replace(/[^\x20-\x7e]/g, ''), 120).trim();
  return clean || fallback;
}

export interface CascadeConfig {
  env: Record<string, string | undefined>;
  fetch?: FetchFn;
  now?: () => number;
  attemptTimeoutMs?: number;
  deadlineMs?: number;
}

// Per call settings for agents. Without them a call uses the provider's normal model and the cascade defaults.
export interface RunOptions {
  tier?: ModelTier;
  // Budget for the whole call, across providers. Capped by the cascade deadline.
  deadlineMs?: number;
  attemptTimeoutMs?: number;
  // The student's own key (BYOK). Only this provider is tried, with one model for every call, and a failure is reported
  // as a UserKeyFailedError. The shared keys are never used for such a call (BY-5, BY-6).
  force?: ForcedTarget;
}

export interface ForcedTarget {
  provider: string;
  model: string;
  apiKey: string;
  accountId?: string;
  call: ProviderAdapter['call'];
}

export interface CascadeResult<T> {
  value: T;
  meta: ResponseMeta;
}

export class AllProvidersFailedError extends Error {
  constructor(readonly fallbackFrom: ResponseMeta['fallbackFrom']) {
    super('all providers failed');
    this.name = 'AllProvidersFailedError';
  }
}

interface Entry {
  adapter: { name: string; call: ProviderAdapter['call'] };
  pool: KeyPool;
  model: string;
  // model id -> time until which it is skipped
  deadModels: Map<string, number>;
}

export interface Cascade {
  providers(): { provider: ProviderName; model: string; keys: number; available: number }[];
  run<T>(req: ChatRequest, parse: (text: string) => T, options?: RunOptions): Promise<CascadeResult<T>>;
}

export function parseOrder(raw: string | undefined): ProviderName[] {
  const names = (raw ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const valid = names.filter((n): n is ProviderName => n in ADAPTERS);
  const unique = [...new Set(valid)];
  return unique.length ? unique : DEFAULT_ORDER;
}

export function createCascade(config: CascadeConfig): Cascade {
  const { env } = config;
  const doFetch: FetchFn = config.fetch ?? fetch;
  const now = config.now ?? Date.now;
  const attemptTimeout = config.attemptTimeoutMs ?? ATTEMPT_TIMEOUT_MS;
  const deadlineMs = config.deadlineMs ?? DEFAULT_DEADLINE_MS;

  const agentModels = parseAgentModels(env.AGENT_MODELS);
  const entries: Entry[] = [];
  for (const name of parseOrder(env.PROVIDER_ORDER)) {
    const adapter = ADAPTERS[name];
    const keys = parseKeyList(env[adapter.envKeys]);
    if (!keys.length) continue;
    if (adapter.isConfigured && !adapter.isConfigured(env)) continue;
    entries.push({ adapter, pool: new KeyPool(keys, now), model: env[adapter.modelEnv]?.trim() || adapter.defaultModel, deadModels: new Map() });
  }

  // One attempt against one key: abort at the timeout and map any failure to a status.
  async function attempt(entry: Entry, apiKey: string, req: ChatRequest, remainingMs: number, model: string, timeoutMs: number, accountId: string | undefined) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(1, Math.min(timeoutMs, remainingMs)));
    try {
      const call = Promise.resolve(
        entry.adapter.call(wellFormedRequest(req), { fetch: doFetch, signal: controller.signal, apiKey, model, accountId }),
      );
      // The abort signal ends the fetch, but an adapter that does not pass it on would hold the request until the
      // Lambda timeout. Racing the signal makes the deadline hold either way. The losing call must not reject unhandled.
      call.catch(() => undefined);
      const aborted = new Promise<never>((_, reject) => controller.signal.addEventListener('abort', () => reject(new ProviderHttpError(0, 'timeout')), { once: true }));
      const result = await Promise.race([call, aborted]);
      if (result.text.length > MAX_OUTPUT_CHARS) throw new ProviderHttpError(502, 'output too large');
      return { ...result, model: cleanModelName(result.model, model) };
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      if (controller.signal.aborted) throw new ProviderHttpError(0, 'timeout');
      throw new ProviderHttpError(0, 'network error');
    } finally {
      clearTimeout(timer);
    }
  }

  function addUsage(a: Usage, b: Usage): Usage {
    const sum = (x?: number, y?: number) => (x === undefined && y === undefined ? undefined : (x ?? 0) + (y ?? 0));
    return {
      inputTokens: sum(a.inputTokens, b.inputTokens),
      outputTokens: sum(a.outputTokens, b.outputTokens),
      totalTokens: sum(a.totalTokens, b.totalTokens),
    };
  }

  function repairMessages(req: ChatRequest, badOutput: string, error: string): ChatMessage[] {
    return [
      ...req.messages,
      { role: 'assistant', content: badOutput.slice(0, 6000) },
      {
        role: 'user',
        content: `That output could not be used: ${error.slice(0, 600)}\nReturn the corrected JSON object only, with no other text.`,
      },
    ];
  }

  return {
    providers: () =>
      entries.map((e) => ({ provider: e.adapter.name as ProviderName, model: e.model, keys: e.pool.size, available: e.pool.available() })),

    async run<T>(req: ChatRequest, parse: (text: string) => T, options: RunOptions = {}): Promise<CascadeResult<T>> {
      const started = now();
      const budgetMs = Math.min(deadlineMs, options.deadlineMs ?? deadlineMs);
      const timeoutMs = options.attemptTimeoutMs ?? attemptTimeout;
      const failures: ResponseMeta['fallbackFrom'] = [];
      const force = options.force;
      // A forced call never sees the shared account id, even when the student's provider has none.
      const accountId = force ? force.accountId : env.CLOUDFLARE_ACCOUNT_ID?.trim();
      // The key goes into a pool that lives for this call only. It is never kept on the cascade.
      const targets: Entry[] = force
        ? [{ adapter: { name: force.provider, call: force.call }, pool: new KeyPool([force.apiKey], now), model: force.model, deadModels: new Map() }]
        : entries;
      let lastError: ProviderHttpError | undefined;
      // With the student's key the reason is one of the fixed category texts, not the provider's status line.
      const fail = (provider: string, reason: string) => failures.push({ provider, reason: force && lastError ? BYOK_CAUSE_TEXT[classifyUserFailure(lastError)] : reason });
      const giveUp = () => (force ? new UserKeyFailedError(classifyUserFailure(lastError ?? new ProviderHttpError(0, 'timeout')), force.provider, failures) : new AllProvidersFailedError(failures));

      for (const entry of targets) {
        const name = entry.adapter.name;
        const tried = new Set<number>();
        // One model for every agent when it is the student's key. The tier table only knows the shared providers.
        const model = force ? entry.model : modelFor(name as ProviderName, options.tier, entry.model, agentModels);
        if ((entry.deadModels.get(model) ?? 0) > now()) {
          fail(name, 'model unavailable');
          continue;
        }

        for (let k = 0; k < MAX_KEYS_PER_PROVIDER; k++) {
          const remaining = budgetMs - (now() - started);
          if (remaining <= 250) throw giveUp();

          const picked = entry.pool.next(tried);
          if (!picked) {
            if (k === 0) fail(name, 'cooling down');
            break;
          }
          tried.add(picked.index);

          const t0 = now();
          let given = Math.min(timeoutMs, remaining);
          try {
            let result = await attempt(entry, picked.key.value, req, remaining, model, timeoutMs, accountId);
            let usage = result.usage;
            let value: T;
            try {
              value = parse(result.text);
            } catch (parseErr) {
              // One retry on the same provider with the parse error attached, as the design asks.
              const left = budgetMs - (now() - started);
              if (left <= 1000) throw new ProviderHttpError(0, 'invalid output');
              given = Math.min(timeoutMs, left);
              const retry = await attempt(entry, picked.key.value, { ...req, messages: repairMessages(req, result.text, (parseErr as Error).message) }, left, model, timeoutMs, accountId);
              usage = addUsage(usage, retry.usage);
              result = retry;
              try {
                value = parse(retry.text);
              } catch {
                throw new ProviderHttpError(0, 'invalid output');
              }
            }
            return {
              value,
              meta: {
                provider: name,
                model: result.model,
                latencyMs: Math.max(0, now() - t0),
                totalMs: Math.max(0, now() - started),
                usage,
                fallbackFrom: failures,
                ...(force ? { byok: true } : {}),
              },
            };
          } catch (err) {
            const e = err instanceof ProviderHttpError ? err : new ProviderHttpError(0, 'unexpected error');
            lastError = e;
            fail(name, e.reason);
            // 402 means the account is out of credit. Without a cooldown every request would spend a round trip on it.
            if (e.status === 401 || e.status === 402 || e.status === 403) {
              entry.pool.cool(picked.index, COOLDOWN_AUTH_MS);
              continue; // another key on the same provider may still work
            }
            if (e.status === 429) {
              entry.pool.cool(picked.index, COOLDOWN_TRANSIENT_MS);
              continue;
            }
            if (e.status === 404) {
              // The model is gone, not the provider. The other tier's model on the same keys may still work.
              entry.deadModels.set(model, now() + COOLDOWN_MODEL_MS);
              break;
            }
            if (CONTENT_REASONS.has(e.reason)) break; // the answer was bad, the provider is fine. Leave the keys alone.
            if (e.status >= 500 || e.status === 0) {
              // Provider-wide trouble, so move to the next provider instead of spending another 12 s on a
              // sibling key, and cool every key: the next call would only repeat the same wait on key 2.
              // A timeout only counts when the attempt had its normal time (see FAIR_ATTEMPT_SHARE).
              if (e.reason === 'network error') entry.pool.coolAll(COOLDOWN_NETWORK_MS);
              else if (e.reason !== 'timeout' || given >= timeoutMs * FAIR_ATTEMPT_SHARE) entry.pool.coolAll(COOLDOWN_TRANSIENT_MS);
              break;
            }
            break; // other 4xx: the request itself is the likely cause, try the next provider
          }
        }
      }
      throw giveUp();
    },
  };
}
