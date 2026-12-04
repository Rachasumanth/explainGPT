import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { findEnvFile, loadEnvFile } from './lib/dotenv';

// Local development only. The Lambda handlers have no auth bypass, so this file builds the
// authorizer context that API Gateway would otherwise provide.
process.env.NODE_ENV ??= 'development';
if (process.env.NODE_ENV !== 'development') {
  console.error('dev-server only runs with NODE_ENV=development.');
  process.exit(1);
}

const envFile = findEnvFile(process.cwd());
if (envFile) loadEnvFile(envFile);

// Imports that read process.env at call time are loaded after the file is applied.
const { createDeps } = await import('./lib/deps');
const { loadProviderEnv } = await import('./lib/env');
const { createCascade } = await import('./providers/cascade');
const { dispatch } = await import('./routes');
const { MAX_BODY_BYTES } = await import('./lib/http');
type ApiEvent = import('./lib/http').ApiEvent;

const { createCatalogPort, loadCatalogFile } = await import('./director/catalog');
const { existsSync, statSync } = await import('node:fs');
const { resolve } = await import('node:path');

const PORT = Number(process.env.PORT ?? 8787);
// For checks against a stand-in identity service (tools/lib/fake-cognito.mjs): the caller is whoever the token or the
// signature names, as API Gateway would have verified it. The server only starts in development, on loopback.
const TRUST_UNSIGNED = process.env.DEV_TRUST_UNSIGNED_JWT === '1';
const ALLOWED_ORIGINS = new Set(['http://localhost:5173']);

// Catalog v2 entries (parts and actions) for the director. Until the deployed bundle has them, only the dev server looks.
// The file is re-read when it changes, so objects generated while the server runs reach the director without a restart.
function devCatalog() {
  const dir = resolve(import.meta.dirname, '../../web/public/models/equipment');
  const file = ['catalog.json', 'catalog.v2.json'].map((name) => resolve(dir, name)).find((f) => existsSync(f));
  if (!file) {
    console.log('catalog for the director: none with parts and actions, object beats are board only');
    return undefined;
  }
  let mtime = -1;
  let port = createCatalogPort([]);
  const current = () => {
    const m = statSync(file).mtimeMs;
    if (m !== mtime) {
      mtime = m;
      try {
        const entries = loadCatalogFile(file);
        port = createCatalogPort(entries);
        console.log(`catalog for the director: ${entries.length} entries from ${file.split('/').pop()}`);
      } catch (err) {
        console.log(`catalog for the director: could not read ${file.split('/').pop()}, keeping the previous one (${err instanceof Error ? err.name : 'error'})`);
      }
    }
    return port;
  };
  current();
  return {
    candidates: (query: string) => current().candidates(query),
    entry: (id: string) => current().entry(id),
  } satisfies ReturnType<typeof createCatalogPort>;
}

const deps = createDeps(process.env, { catalog: devCatalog() });

function corsHeaders(origin: string | undefined): Record<string, string> {
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': 'content-type,authorization',
    'access-control-max-age': '600',
    vary: 'origin',
  };
}

async function readBody(req: IncomingMessage): Promise<{ body?: string; tooLarge: boolean }> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) return { tooLarge: true };
    chunks.push(chunk as Buffer);
  }
  return { body: size ? Buffer.concat(chunks).toString('utf8') : undefined, tooLarge: false };
}

function subFromToken(header: string | undefined): string | undefined {
  try {
    const payload = JSON.parse(Buffer.from((header ?? '').replace(/^Bearer /i, '').split('.')[1] ?? '', 'base64url').toString('utf8')) as { sub?: unknown };
    return typeof payload.sub === 'string' ? payload.sub : undefined;
  } catch {
    // Not a token. The request is treated as the default dev user.
    return undefined;
  }
}

function toEvent(req: IncomingMessage, url: URL, body: string | undefined): ApiEvent {
  const auth = typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
  const guest = req.headers['x-dev-guest'] === '1' || (TRUST_UNSIGNED && url.pathname.startsWith('/guest/'));
  const guestId = (TRUST_UNSIGNED && /Credential=([^/,\s]+)\//.exec(auth ?? '')?.[1]) || 'local:dev-guest';
  const authorizer = guest
    ? { iam: { cognitoIdentity: { identityId: guestId } } }
    : { jwt: { claims: { sub: (TRUST_UNSIGNED && subFromToken(auth)) || 'dev-user' }, scopes: [] } };
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers[k] = v;
  // API Gateway serves guests under /guest, and the handlers check that the identity matches the path.
  const path = guest && !url.pathname.startsWith('/guest/') ? `/guest${url.pathname}` : url.pathname;
  return {
    version: '2.0',
    routeKey: `${req.method} ${path}`,
    rawPath: path,
    rawQueryString: url.search.slice(1),
    headers,
    queryStringParameters: Object.fromEntries(url.searchParams),
    body,
    isBase64Encoded: false,
    requestContext: {
      http: { method: req.method ?? 'GET', path, sourceIp: req.socket.remoteAddress ?? '127.0.0.1', protocol: 'HTTP/1.1', userAgent: headers['user-agent'] ?? '' },
      authorizer,
    },
  } as unknown as ApiEvent;
}

function send(res: ServerResponse, status: number, headers: Record<string, string>, body?: string) {
  res.writeHead(status, headers);
  res.end(body);
}

const server = createServer(async (req, res) => {
  const cors = corsHeaders(req.headers.origin);
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (req.method === 'OPTIONS') return send(res, Object.keys(cors).length ? 204 : 403, cors);

    const { body, tooLarge } = await readBody(req);
    if (tooLarge) {
      return send(res, 413, { ...cors, 'content-type': 'application/json' }, JSON.stringify({ error: 'body_too_large', message: 'Request body is over 64 KB.' }));
    }
    const result = await dispatch(() => deps, toEvent(req, url, body));
    send(res, result.statusCode ?? 200, { ...(result.headers as Record<string, string>), ...cors }, result.body);
  } catch {
    send(res, 500, { ...cors, 'content-type': 'application/json' }, JSON.stringify({ error: 'internal_error' }));
  }
});

// Show what is configured by name and count only.
const full = await loadProviderEnv(process.env);
const providers = createCascade({ env: full }).providers();
console.log(`env file: ${envFile ?? 'none found'}`);
console.log(providers.length ? 'providers in order:' : 'no providers configured, lessons will return 502');
for (const p of providers) console.log(`  ${p.provider.padEnd(11)} ${p.model}  (${p.keys} key${p.keys === 1 ? '' : 's'})`);

server.listen(PORT, '127.0.0.1', () => console.log(`dev server on http://localhost:${PORT} (CORS: ${[...ALLOWED_ORIGINS].join(', ')})`));
