import { z } from 'zod';
import { SessionBodySchema, type SessionBody } from '../lib/schema';
import { PrefsBodySchema, PrefsResponseSchema, PurgeResponseSchema, ThreadListSchema, type PrefsBody, type ThreadList } from '../../../backend/src/lib/threads-schema';
import type { Auth } from './auth';
import { API_TIMEOUT_MS } from './config';

export type ApiFailureKind = 'timeout' | 'network' | 'rate_limited' | 'auth' | 'invalid_response' | 'http';

export interface ApiFailure {
  kind: ApiFailureKind;
  status?: number;
  /** The backend's error code, like `thread_limit` or `exists`. */
  code?: string;
  message: string;
  retryAfterSec?: number;
}

export type ApiResult<T> = ({ ok: true } & T) | { ok: false; error: ApiFailure };

/** Which identity the caller means to act as. A request that would go out as the other one is not sent. */
export type Expect = 'user' | 'guest';

export interface ThreadsApi {
  list(expect: Expect, opts?: { cursor?: string; limit?: number }): Promise<ApiResult<{ page: ThreadList }>>;
  get(expect: Expect, id: string): Promise<ApiResult<{ session: SessionBody }>>;
  /** `create` keeps an existing thread with this id as it is. */
  put(expect: Expect, id: string, body: SessionBody, opts?: { create?: boolean }): Promise<ApiResult<{ updatedAt: number }>>;
  /** A thread that is already gone counts as deleted. */
  remove(expect: Expect, id: string): Promise<ApiResult<object>>;
  /** One call removes up to what fits in the time budget. Call again while `done` is false. */
  purge(): Promise<ApiResult<{ deleted: number; done: boolean }>>;
  /** `prefs` is undefined when none are saved yet. */
  getPrefs(expect: Expect): Promise<ApiResult<{ prefs?: PrefsBody }>>;
  putPrefs(expect: Expect, prefs: PrefsBody): Promise<ApiResult<object>>;
}

export interface ThreadsApiOptions {
  apiBase: string;
  auth: Auth;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

const StoredSessionSchema = z.object({ sessionId: z.string(), updatedAt: z.number(), body: SessionBodySchema });
const AckSchema = z.object({ updatedAt: z.number().optional() }).passthrough();
const ErrorBody = z.object({ error: z.string().optional(), message: z.string().optional() });

export function createThreadsApi(opts: ThreadsApiOptions): ThreadsApi {
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const timeoutMs = opts.timeoutMs ?? API_TIMEOUT_MS;

  async function call<T>(expect: Expect, method: string, path: string, body: unknown, schema: z.ZodType<T>, treatAsMissing = false): Promise<ApiResult<{ data: T | undefined }>> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      let authed;
      try {
        authed = await opts.auth.forRequest({ method, apiBase: opts.apiBase, path, body: payload });
      } catch (err) {
        return { ok: false, error: { kind: 'auth', message: err instanceof Error ? err.message : 'Could not get credentials.' } };
      }
      // Credentials are decided when the request is built. If the visitor signed out or in meanwhile, the request would
      // act as the other identity, and the thread would be saved under the wrong one.
      const isGuest = /\/guest\/(api|tts)\//.test(authed.url);
      // Local development has no identities: the dev server decides who the caller is.
      if (opts.auth.info().kind !== 'local' && isGuest !== (expect === 'guest')) return { ok: false, error: { kind: 'auth', message: 'The sign-in changed while this was being sent.' } };
      const res = await doFetch(authed.url, {
        method,
        headers: { ...(payload ? { 'content-type': 'application/json' } : {}), ...authed.headers },
        body: payload,
        signal: controller.signal,
        credentials: 'omit',
      });
      let json: unknown;
      try {
        json = await res.json();
      } catch (err) {
        if (controller.signal.aborted) throw err;
        // An empty or non-JSON body. The status code says what happened.
        json = undefined;
      }
      if (!res.ok) {
        if (res.status === 404 && treatAsMissing) return { ok: true, data: undefined };
        const e = ErrorBody.safeParse(json);
        const retry = Number(res.headers.get('retry-after'));
        const base = { status: res.status, code: e.success ? e.data.error : undefined, message: (e.success && e.data.message) || `HTTP ${res.status}` };
        if (res.status === 429) return { ok: false, error: { ...base, kind: 'rate_limited', retryAfterSec: Number.isFinite(retry) && retry > 0 ? retry : undefined } };
        if (res.status === 401 || res.status === 403) return { ok: false, error: { ...base, kind: 'auth' } };
        return { ok: false, error: { ...base, kind: 'http' } };
      }
      const parsed = schema.safeParse(json);
      if (!parsed.success) return { ok: false, error: { kind: 'invalid_response', status: res.status, message: 'The server answer did not match the expected shape.' } };
      return { ok: true, data: parsed.data };
    } catch (err) {
      if (controller.signal.aborted) return { ok: false, error: { kind: 'timeout', message: `No answer within ${Math.round(timeoutMs / 1000)} seconds.` } };
      return { ok: false, error: { kind: 'network', message: err instanceof Error ? err.message : 'Network error.' } };
    } finally {
      clearTimeout(timer);
    }
  }

  const id = (s: string) => encodeURIComponent(s);

  return {
    async list(expect, o = {}) {
      const q = new URLSearchParams();
      if (o.cursor) q.set('cursor', o.cursor);
      if (o.limit) q.set('limit', String(o.limit));
      const r = await call(expect, 'GET', `/api/threads${q.size ? `?${q}` : ''}`, undefined, ThreadListSchema);
      return r.ok ? { ok: true, page: r.data! } : r;
    },
    async get(expect, sid) {
      const r = await call(expect, 'GET', `/api/sessions/${id(sid)}`, undefined, StoredSessionSchema);
      return r.ok ? { ok: true, session: r.data!.body } : r;
    },
    async put(expect, sid, body, o = {}) {
      const r = await call(expect, 'PUT', `/api/sessions/${id(sid)}${o.create ? '?create=1' : ''}`, body, AckSchema);
      return r.ok ? { ok: true, updatedAt: r.data!.updatedAt ?? 0 } : r;
    },
    async remove(expect, sid) {
      const r = await call(expect, 'DELETE', `/api/sessions/${id(sid)}`, undefined, z.unknown(), true);
      return r.ok ? { ok: true } : r;
    },
    async purge() {
      const r = await call('user', 'DELETE', '/api/threads', undefined, PurgeResponseSchema);
      return r.ok ? { ok: true, ...r.data! } : r;
    },
    async getPrefs(expect) {
      const r = await call(expect, 'GET', '/api/prefs', undefined, PrefsResponseSchema, true);
      return r.ok ? { ok: true, prefs: r.data?.prefs } : r;
    },
    async putPrefs(expect, prefs) {
      const r = await call(expect, 'PUT', '/api/prefs', PrefsBodySchema.parse(prefs), z.unknown());
      return r.ok ? { ok: true } : r;
    },
  };
}
