// `npm run smoke -- https://dxxxx.cloudfront.net` (PR-8). Checks a deployed site the way a browser would use it.
// It runs the web app's own auth and API client (through tsx), so guest signing, the CloudFront routing and the
// response schemas are all exercised. Exit code 1 when a check fails. The voice check only warns: the app has a fallback.
// Options: --env <file> (default web/.env.production), --no-browser, --local (no Cognito, for a local stand-in of the site),
// --api <url> (the API origin when it is not the site's own).
//
// Two layouts. Behind CloudFront the site and the API share one origin. On Amplify Hosting (docs/deploy.md) the site is
// on amplifyapp.com and the browser calls API Gateway across origins, which web/.env.production says through
// VITE_API_URL. Then the smoke test also checks CORS, because the browser enforces it and this script does not.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDotenv, repoRoot } from './lib.mjs';

const CHECK_TIMEOUT_MS = 45_000;

export function cacheMaxAge(value) {
  const m = /(?:^|[,\s])max-age=(\d+)/i.exec(value ?? '');
  return m ? Number(m[1]) : undefined;
}

/** Header rules of PR-5, applied to the HTML document and to one hashed asset. Returns a list of problems. */
export function headerProblems(page, asset, { apiOrigin } = {}) {
  const problems = [];
  const csp = page.get('content-security-policy') ?? '';
  if (!csp) problems.push('no Content-Security-Policy');
  else {
    if (!/frame-ancestors 'none'/.test(csp)) problems.push("CSP lacks frame-ancestors 'none'");
    if (/'unsafe-eval'|script-src[^;]*'unsafe-inline'/.test(csp)) problems.push('CSP allows unsafe script');
    // A cross origin API that the policy does not name is blocked by the browser, whatever the server allows.
    if (apiOrigin && !(/connect-src ([^;]*)/.exec(csp)?.[1] ?? '').split(/\s+/).includes(apiOrigin)) problems.push(`CSP connect-src does not allow ${apiOrigin}`);
  }
  if (!/max-age=\d{7,}/.test(page.get('strict-transport-security') ?? '')) problems.push('HSTS missing or short');
  if ((page.get('x-content-type-options') ?? '').toLowerCase() !== 'nosniff') problems.push('X-Content-Type-Options is not nosniff');
  if (!page.get('referrer-policy')) problems.push('no Referrer-Policy');
  const html = cacheMaxAge(page.get('cache-control'));
  if (html === undefined || html > 60) problems.push(`index.html max-age is ${html ?? 'unset'}, want 60 or less`);
  if (asset) {
    const year = cacheMaxAge(asset.get('cache-control'));
    if (year === undefined || year < 31_536_000) problems.push(`hashed asset max-age is ${year ?? 'unset'}, want a year`);
  }
  return problems;
}

/** What counts against "no console errors": console errors, uncaught exceptions and failed requests of the site itself. */
export function pageProblems({ console: errors, pageErrors, failed }) {
  const out = errors.map((t) => `console error: ${t}`);
  out.push(...pageErrors.map((t) => `uncaught: ${t}`));
  for (const f of failed) {
    // Aborted requests happen when a lesson is replaced or the page closes. They are not failures.
    if (/ERR_ABORTED/.test(f.reason)) continue;
    out.push(`request failed: ${f.url} (${f.reason})`);
  }
  return out.map((m) => m.slice(0, 300));
}

const API_GATEWAY_ORIGIN = /^https:\/\/[a-z0-9]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com\/?$/;

/**
 * Where the API is. `--api` wins. Otherwise the env file's VITE_API_URL counts when it is an API Gateway URL, which is
 * what an Amplify build has. Anything else (the CloudFront build, a local stand-in) keeps the old rule: the site URL.
 */
export function resolveApiBase({ siteUrl, envUrl, api }) {
  const pick = (u) => new URL(u).origin;
  if (api) {
    const origin = pick(api);
    if (!origin.startsWith('https://') && !/^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) throw new Error('--api must be an https URL');
    return origin;
  }
  return envUrl && API_GATEWAY_ORIGIN.test(envUrl.trim()) ? pick(envUrl) : siteUrl;
}

const SIGV4_HEADERS = ['content-type', 'authorization', 'x-amz-date', 'x-amz-security-token'];

/**
 * What a browser needs from API Gateway to call it from `site`. `preflight` and `actual` are `{ status, headers }` for an
 * OPTIONS request and a GET /health, both sent with `Origin: site`. `foreign` is the preflight answer for another origin.
 */
export function corsProblems({ site, preflight, actual, foreign }) {
  const problems = [];
  const list = (h, name) => (h.get(name) ?? '').toLowerCase().split(/\s*,\s*/).filter(Boolean);
  if (preflight.status !== 200 && preflight.status !== 204) problems.push(`preflight answered HTTP ${preflight.status}`);
  if (preflight.headers.get('access-control-allow-origin') !== site) problems.push(`preflight does not allow the site origin (${preflight.headers.get('access-control-allow-origin') ?? 'no header'})`);
  const allowedHeaders = list(preflight.headers, 'access-control-allow-headers');
  for (const h of SIGV4_HEADERS) if (!allowedHeaders.includes(h) && !allowedHeaders.includes('*')) problems.push(`preflight does not allow the ${h} header`);
  if (!list(preflight.headers, 'access-control-allow-methods').some((m) => m === 'post' || m === '*')) problems.push('preflight does not allow POST');
  if (actual.headers.get('access-control-allow-origin') !== site) problems.push('a normal response carries no Access-Control-Allow-Origin for the site');
  const exposed = list(actual.headers, 'access-control-expose-headers');
  for (const h of ['x-word-times', 'x-audio-ms']) if (!exposed.includes(h)) problems.push(`${h} is not exposed, so the browser cannot read the voice timing`);
  // The origin list must be exact. Reflecting any origin would be an open door.
  const other = foreign.headers.get('access-control-allow-origin');
  if (other && other !== 'null' && other !== site) problems.push(`another origin was allowed too (${other})`);
  if (other === '*') problems.push('any origin is allowed');
  return problems;
}

function withTimeout(promise, label) {
  let timer;
  const timeout = new Promise((_, reject) => (timer = setTimeout(() => reject(new Error(`${label} took more than ${CHECK_TIMEOUT_MS / 1000} s`)), CHECK_TIMEOUT_MS)));
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function loadWebModules() {
  // The web sources are TypeScript. Run this script through tsx (the npm script does).
  const web = join(repoRoot, 'web', 'src', 'ai');
  const [{ createCognitoAuth, createLocalAuth }, { createAiClient }, { createAuthedFetch }, { readConfig }] = await Promise.all([
    import(join(web, 'auth.ts')), import(join(web, 'client.ts')), import(join(web, 'authed-fetch.ts')), import(join(web, 'config.ts')),
  ]);
  return { createCognitoAuth, createLocalAuth, createAiClient, createAuthedFetch, readConfig };
}

function parseArgs(argv) {
  const opts = { url: undefined, env: join(repoRoot, 'web', '.env.production'), browser: true, local: false, api: undefined };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--env') opts.env = argv[++i];
    else if (a === '--api') opts.api = argv[++i];
    else if (a === '--no-browser') opts.browser = false;
    else if (a === '--local') opts.local = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts.url = a;
  }
  if (!opts.url) throw new Error('usage: npm run smoke -- <site url> [--env file] [--api url] [--no-browser] [--local]');
  const url = new URL(opts.url);
  if (url.protocol !== 'https:' && !(opts.local && url.hostname === '127.0.0.1')) throw new Error('the site URL must be https');
  opts.url = url.origin;
  return opts;
}

async function pageLoad(url) {
  const { default: puppeteer } = await import('puppeteer');
  const { CHROME_ARGS } = await import('../screenshot.mjs');
  const browser = await puppeteer.launch({ headless: true, args: CHROME_ARGS });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    const seen = { console: [], pageErrors: [], failed: [] };
    // A voice that is down is reported by the voice check, as a warning, because the app then speaks with the browser voice.
    page.on('console', (m) => m.type() === 'error' && !m.location()?.url?.includes('/tts/') && seen.console.push(m.text()));
    page.on('pageerror', (e) => seen.pageErrors.push(e.message));
    page.on('requestfailed', (r) => !r.url().includes('/tts/') && seen.failed.push({ url: r.url().slice(0, 120), reason: r.failure()?.errorText ?? 'unknown' }));
    page.on('response', (r) => r.status() >= 400 && !r.url().includes('/tts/') && seen.failed.push({ url: r.url().slice(0, 120), reason: `HTTP ${r.status()}` }));
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 90_000 });
    // The scene builds after the models load, and the app signs in as a guest and checks the voice in the background.
    await new Promise((r) => setTimeout(r, 6000));
    const ui = await page.evaluate(() => ({ canvas: !!document.querySelector('canvas'), children: document.getElementById('app')?.children.length ?? 0 }));
    const problems = pageProblems(seen);
    if (!ui.canvas || !ui.children) problems.push('the page loaded but shows no stage');
    if (problems.length) throw new Error(problems.slice(0, 6).join('; '));
    return `no console errors, stage drawn`;
  } finally {
    await browser.close();
  }
}

export async function runSmoke(argv) {
  const opts = parseArgs(argv);
  const web = await loadWebModules();
  const env = existsSync(opts.env) ? parseDotenv(readFileSync(opts.env, 'utf8')) : {};
  const apiBase = resolveApiBase({ siteUrl: opts.url, envUrl: env.VITE_API_URL, api: opts.api });
  const crossOrigin = apiBase !== opts.url;
  // Guests sign for the host in the URL when the API is called directly. A host left over from a CloudFront build would break that.
  if (crossOrigin) delete env.VITE_API_SIGN_HOST;
  const cfg = web.readConfig({ ...env, VITE_API_URL: apiBase });
  if (!cfg.cognito && !opts.local) throw new Error(`${opts.env} has no Cognito settings. Run npm run deploy first, or pass --env.`);
  const auth = cfg.cognito ? web.createCognitoAuth(cfg.cognito) : web.createLocalAuth();
  const ai = web.createAiClient({ apiBase: cfg.apiBase, auth, timeoutMs: CHECK_TIMEOUT_MS });
  const authedFetch = web.createAuthedFetch(auth, cfg.apiBase);
  const topic = 'How does a rainbow form?';
  const shared = {};
  const results = [];

  const check = async (name, level, fn) => {
    const started = Date.now();
    try {
      const note = await withTimeout(fn(), name);
      results.push({ name, level, ok: true, note: note ?? '', ms: Date.now() - started });
    } catch (e) {
      results.push({ name, level, ok: false, note: e instanceof Error ? e.message : String(e), ms: Date.now() - started });
    }
    const r = results.at(-1);
    console.log(`${r.ok ? 'ok  ' : r.level === 'warn' ? 'warn' : 'FAIL'} ${name.padEnd(8)} ${String(r.ms).padStart(6)} ms  ${r.note}`);
  };

  console.log(`smoke ${opts.url}${crossOrigin ? `, API ${apiBase} (cross origin)` : ''}`);
  await check('health', 'fail', async () => {
    const res = await fetch(`${apiBase}/health`, { cache: 'no-store' });
    const body = await res.json().catch(() => undefined);
    if (res.status !== 200 || JSON.stringify(body) !== '{"ok":true}') throw new Error(`HTTP ${res.status} ${JSON.stringify(body)?.slice(0, 80)}`);
  });

  await check('headers', 'fail', async () => {
    const page = await fetch(`${opts.url}/`, { cache: 'no-store' });
    const html = await page.text();
    const asset = /\/assets\/[^"']+\.js/.exec(html)?.[0];
    const assetRes = asset ? await fetch(`${opts.url}${asset}`, { method: 'HEAD' }) : undefined;
    const problems = headerProblems(page.headers, assetRes?.headers, crossOrigin ? { apiOrigin: apiBase } : {});
    if (problems.length) throw new Error(problems.join('; '));
  });

  if (crossOrigin) {
    await check('cors', 'fail', async () => {
      const preflightFor = (origin) =>
        fetch(`${apiBase}/guest/api/lesson/outline`, {
          method: 'OPTIONS',
          headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': SIGV4_HEADERS.join(',') },
        });
      const [preflight, foreign, actual] = await Promise.all([
        preflightFor(opts.url),
        preflightFor('https://not-the-site.example'),
        fetch(`${apiBase}/health`, { headers: { origin: opts.url }, cache: 'no-store' }),
      ]);
      const problems = corsProblems({ site: opts.url, preflight, actual, foreign });
      if (problems.length) throw new Error(problems.join('; '));
      return 'site origin allowed, others refused';
    });
  }

  await check('outline', 'fail', async () => {
    const r = await ai.outline(topic);
    if (!r.ok) throw new Error(`${r.error?.kind ?? 'error'}: ${r.error?.message ?? ''}`);
    shared.outline = r.outline;
    return `${r.outline.beats.length} beats via ${r.meta.provider}${r.meta.usedRules ? ' (rules)' : ''}`;
  });

  await check('beat', 'fail', async () => {
    if (!shared.outline) throw new Error('needs the outline');
    const r = await ai.beat({ topic, outline: shared.outline, index: 0 });
    if (!r.ok) throw new Error(`${r.error?.kind ?? 'error'}: ${r.error?.message ?? ''}`);
    return `${r.direction.lines.length} lines via ${r.meta.provider}`;
  });

  await check('media', 'fail', async () => {
    const req = await auth.forRequest({ method: 'GET', apiBase: cfg.apiBase, path: '/api/media?q=volcano' });
    const res = await fetch(req.url, { headers: req.headers });
    const body = await res.json().catch(() => undefined);
    if (res.status !== 200 || !body || !('image' in body)) throw new Error(`HTTP ${res.status}`);
    return body.image ? 'image found' : 'no image for the query (the keys may not be stored yet)';
  });

  await check('voice', 'warn', async () => {
    const health = await authedFetch('/tts/health');
    const info = await health.json().catch(() => undefined);
    if (health.status !== 200 || !info?.ok) throw new Error(`/tts/health HTTP ${health.status}`);
    const res = await authedFetch('/tts/synthesize', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Hello from the smoke test.', emotion: 'warm' }) });
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (res.status !== 200) throw new Error(`/tts/synthesize HTTP ${res.status}`);
    if (new TextDecoder().decode(bytes.slice(0, 4)) !== 'RIFF') throw new Error('the answer is not a WAV file');
    return `${info.voiceName ?? 'voice'}, ${bytes.length} bytes, ${res.headers.get('x-audio-ms')} ms of audio`;
  });

  if (opts.browser) await check('page', 'fail', () => pageLoad(opts.url));

  const failed = results.filter((r) => !r.ok && r.level === 'fail');
  console.log(failed.length ? `\n${failed.length} check(s) failed` : '\nsmoke passed');
  return failed.length ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runSmoke(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(e.message);
      process.exit(2);
    },
  );
}
