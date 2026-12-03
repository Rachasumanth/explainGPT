import type { Auth } from './auth';

/**
 * A `fetch` for paths on our own API that are not JSON calls through the AI client, like the voice at `/tts/*`.
 * Each request goes through `auth.forRequest`, so it gets the same token or guest signature as every other route.
 */
export function createAuthedFetch(auth: Auth, apiBase: string, base: typeof fetch = (...a) => fetch(...a)): typeof fetch {
  return async (input, init = {}) => {
    const path = typeof input === 'string' ? input : input instanceof URL ? input.pathname + input.search : input.url;
    if (!path.startsWith('/')) throw new Error('authed fetch takes a path on the API');
    const body = init.body;
    if (body !== undefined && body !== null && typeof body !== 'string') throw new Error('authed fetch signs string bodies only');
    const authed = await auth.forRequest({ method: init.method ?? 'GET', apiBase, path, body: body ?? undefined });
    const headers = { ...Object.fromEntries(new Headers(init.headers).entries()), ...authed.headers };
    return base(authed.url, { ...init, headers });
  };
}
