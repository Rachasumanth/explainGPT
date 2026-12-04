import { HttpError, errorResponse, logEvent, normalizedPath, type ApiEvent, type ApiResult } from './lib/http';
import type { Deps } from './lib/deps';
import { chat, doubt, lesson } from './handlers/ai';
import { byokTest } from './handlers/byok';
import { beat, outline } from './handlers/director';
import { health } from './handlers/health';
import { media } from './handlers/media';
import { deleteSession, getPrefs, getSession, listThreads, purgeThreads, putPrefs, putSession } from './handlers/sessions';

export type RouteGroup = 'ai' | 'sessions' | 'media' | 'health';

interface Route {
  group: RouteGroup;
  method: string;
  pattern: RegExp;
  handle: (deps: () => Deps, event: ApiEvent, match: RegExpMatchArray) => Promise<ApiResult>;
}

const routes: Route[] = [
  { group: 'health', method: 'GET', pattern: /^\/health$/, handle: (_d, e) => health(e) },
  { group: 'ai', method: 'POST', pattern: /^\/api\/lesson$/, handle: (d, e) => lesson(d(), e) },
  { group: 'ai', method: 'POST', pattern: /^\/api\/lesson\/outline$/, handle: (d, e) => outline(d(), e) },
  { group: 'ai', method: 'POST', pattern: /^\/api\/lesson\/beat$/, handle: (d, e) => beat(d(), e) },
  { group: 'ai', method: 'POST', pattern: /^\/api\/doubt$/, handle: (d, e) => doubt(d(), e) },
  { group: 'ai', method: 'POST', pattern: /^\/api\/chat$/, handle: (d, e) => chat(d(), e) },
  { group: 'ai', method: 'POST', pattern: /^\/api\/byok\/test$/, handle: (d, e) => byokTest(d(), e) },
  { group: 'media', method: 'GET', pattern: /^\/api\/media$/, handle: (d, e) => media(d(), e) },
  { group: 'sessions', method: 'GET', pattern: /^\/api\/sessions\/([^/]+)$/, handle: (d, e, m) => getSession(d(), e, m[1]) },
  { group: 'sessions', method: 'PUT', pattern: /^\/api\/sessions\/([^/]+)$/, handle: (d, e, m) => putSession(d(), e, m[1]) },
  { group: 'sessions', method: 'DELETE', pattern: /^\/api\/sessions\/([^/]+)$/, handle: (d, e, m) => deleteSession(d(), e, m[1]) },
  { group: 'sessions', method: 'GET', pattern: /^\/api\/threads$/, handle: (d, e) => listThreads(d(), e) },
  { group: 'sessions', method: 'DELETE', pattern: /^\/api\/threads$/, handle: (d, e) => purgeThreads(d(), e) },
  { group: 'sessions', method: 'GET', pattern: /^\/api\/prefs$/, handle: (d, e) => getPrefs(d(), e) },
  { group: 'sessions', method: 'PUT', pattern: /^\/api\/prefs$/, handle: (d, e) => putPrefs(d(), e) },
];

// `deps` is a getter so the health route works in a Lambda that has no tables or secrets.
export async function dispatch(deps: () => Deps, event: ApiEvent, only?: RouteGroup): Promise<ApiResult> {
  const method = event.requestContext.http.method.toUpperCase();
  const path = normalizedPath(event);
  try {
    for (const r of routes) {
      if (only && r.group !== only) continue;
      const match = path.match(r.pattern);
      if (!match) continue;
      if (r.method !== method) continue;
      return await r.handle(deps, event, match);
    }
    return errorResponse(new HttpError(404, 'not_found', 'No such route.'));
  } catch (err) {
    const result = errorResponse(err);
    // The request id is what ties this line to the API Gateway access log (PR-7). No body, no user text.
    if ((result.statusCode ?? 500) >= 500) logEvent('error', { path, status: result.statusCode, name: err instanceof Error ? err.name : 'unknown', requestId: event.requestContext.requestId });
    return result;
  }
}
