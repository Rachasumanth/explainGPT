import { z, type ZodType } from 'zod';
import {
  ChatResponseSchema,
  DoubtResponseSchema,
  LessonResponseSchema,
  SessionBodySchema,
  type ChatBody,
  type ChatReply,
  type DoubtAnswer,
  type DoubtRequest,
  type Lesson,
  type ResponseMeta,
  type SessionBody,
} from '../lib/schema';
import type { Auth } from './auth';
import { API_TIMEOUT_MS } from './config';

export type FailureKind =
  | 'timeout'
  | 'network'
  | 'rate_limited'
  | 'all_providers_failed'
  | 'auth'
  | 'invalid_response'
  | 'http';

export interface AiFailure {
  kind: FailureKind;
  message: string;
  status?: number;
  retryAfterSec?: number;
  fallbackFrom?: Array<{ provider: string; reason: string }>;
}

export type Result<T> = ({ ok: true } & T) | { ok: false; error: AiFailure };

export interface AiClientOptions {
  apiBase: string;
  auth: Auth;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface AiClient {
  lesson(topic: string, level?: string): Promise<Result<{ lesson: Lesson; meta: ResponseMeta }>>;
  doubt(req: DoubtRequest): Promise<Result<{ answer: DoubtAnswer; meta: ResponseMeta }>>;
  chat(req: ChatBody): Promise<Result<{ reply: ChatReply; meta: ResponseMeta }>>;
  putSession(id: string, body: SessionBody): Promise<Result<{ updatedAt?: number }>>;
  getSession(id: string): Promise<Result<{ session: SessionBody }>>;
}

function fail(error: AiFailure): { ok: false; error: AiFailure } {
  return { ok: false, error };
}

const SaveAck = z.object({ sessionId: z.string().optional(), updatedAt: z.number().optional() });
const ErrorBody = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  fallbackFrom: z.array(z.object({ provider: z.string(), reason: z.string() })).optional(),
});

// Rejects as soon as the signal fires, for work that does not take a signal itself.
function withAbort<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error('aborted'));
    if (signal.aborted) return onAbort();
    signal.addEventListener('abort', onAbort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

async function readResponse<T>(res: Response, schema: ZodType<T>): Promise<Result<{ data: T }>> {
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    json = undefined;
  }
  if (!res.ok) {
    const body = ErrorBody.safeParse(json);
    const err = body.success ? body.data : {};
    const retry = Number(res.headers.get('retry-after'));
    const base = { status: res.status, message: err.message ?? `HTTP ${res.status}` };
    if (res.status === 429) return fail({ ...base, kind: 'rate_limited', retryAfterSec: Number.isFinite(retry) && retry > 0 ? retry : undefined });
    if (res.status === 401 || res.status === 403) return fail({ ...base, kind: 'auth' });
    if (err.error === 'all_providers_failed') return fail({ ...base, kind: 'all_providers_failed', fallbackFrom: err.fallbackFrom });
    return fail({ ...base, kind: 'http' });
  }
  // Same schema the backend used, run again because this is the trust boundary of the browser.
  const parsed = schema.safeParse(json);
  if (!parsed.success) return fail({ kind: 'invalid_response', status: res.status, message: 'The server answer did not match the expected shape.' });
  return { ok: true, data: parsed.data };
}

export function createAiClient(opts: AiClientOptions): AiClient {
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const timeoutMs = opts.timeoutMs ?? API_TIMEOUT_MS;

  async function call<T>(method: string, path: string, body: unknown, schema: ZodType<T>): Promise<Result<{ data: T }>> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const controller = new AbortController();
    // One clock for the whole call, credential lookup included, so a stuck sign-in cannot hang the lesson.
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      let authed;
      try {
        authed = await withAbort(opts.auth.forRequest({ method, apiBase: opts.apiBase, path, body: payload }), controller.signal);
      } catch (err) {
        if (controller.signal.aborted) return fail({ kind: 'timeout', message: 'Timed out getting credentials.' });
        return fail({ kind: 'auth', message: err instanceof Error ? err.message : 'Could not get credentials.' });
      }
      const res = await doFetch(authed.url, {
        method,
        headers: { ...(payload ? { 'content-type': 'application/json' } : {}), ...authed.headers },
        body: payload,
        signal: controller.signal,
        credentials: 'omit',
      });
      return await readResponse(res, schema);
    } catch (err) {
      if (controller.signal.aborted) return fail({ kind: 'timeout', message: `No answer within ${Math.round(timeoutMs / 1000)} seconds.` });
      return fail({ kind: 'network', message: err instanceof Error ? err.message : 'Network error.' });
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async lesson(topic, level) {
      const r = await call('POST', '/api/lesson', { topic, ...(level ? { level } : {}) }, LessonResponseSchema);
      return r.ok ? { ok: true, lesson: r.data.lesson, meta: r.data.meta } : r;
    },
    async doubt(req) {
      const r = await call('POST', '/api/doubt', req, DoubtResponseSchema);
      return r.ok ? { ok: true, answer: r.data.answer, meta: r.data.meta } : r;
    },
    async chat(req) {
      const r = await call('POST', '/api/chat', req, ChatResponseSchema);
      return r.ok ? { ok: true, reply: r.data.reply, meta: r.data.meta } : r;
    },
    async putSession(id, body) {
      const r = await call('PUT', `/api/sessions/${encodeURIComponent(id)}`, body, SaveAck);
      return r.ok ? { ok: true, updatedAt: r.data.updatedAt } : r;
    },
    async getSession(id) {
      const r = await call('GET', `/api/sessions/${encodeURIComponent(id)}`, undefined, SessionBodySchema);
      return r.ok ? { ok: true, session: r.data } : r;
    },
  };
}
