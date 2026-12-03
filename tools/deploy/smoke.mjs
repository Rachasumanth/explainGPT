// `npm run smoke -- https://dxxxx.cloudfront.net` (PR-8). Checks a deployed site the way a browser would use it.
// It runs the web app's own auth and API client (through tsx), so guest signing, the CloudFront routing and the
// response schemas are all exercised. Exit code 1 when a check fails. The voice check only warns: the app has a fallback.
// Options: --env <file> (default web/.env.production), --no-browser, --local (no Cognito, for a local stand-in of the site).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDotenv, repoRoot } from './lib.mjs';

const CHECK_TIMEOUT_MS = 45_000;

export function cacheMaxAge(value) {
  const m = /(?:^|[,\s])max-age=(\d+)/i.exec(value ?? '');
  return m ? Number(m[1]) : undefined;
}

/** Header rules of PR-5, applied to the HTML document and to one hashed asset. Returns a list of problems. */
export function headerProblems(page, asset) {
  const problems = [];
  const csp = page.get('content-security-policy') ?? '';
  if (!csp) problems.push('no Content-Security-Policy');
  else {
    if (!/frame-ancestors 'none'/.test(csp)) problems.push("CSP lacks frame-ancestors 'none'");
    if (/'unsafe-eval'|script-src[^;]*'unsafe-inline'/.test(csp)) problems.push('CSP allows unsafe script');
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
  const opts = { url: undefined, env: join(repoRoot, 'web', '.env.production'), browser: true, local: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--env') opts.env = argv[++i];
    else if (a === '--no-browser') opts.browser = false;
    else if (a === '--local') opts.local = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts.url = a;
  }
  if (!opts.url) throw new Error('usage: npm run smoke -- <site url> [--env file] [--no-browser] [--local]');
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
  const cfg = web.readConfig({ ...(existsSync(opts.env) ? parseDotenv(readFileSync(opts.env, 'utf8')) : {}), VITE_API_URL: opts.url });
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

  console.log(`smoke ${opts.url}`);
  await check('health', 'fail', async () => {
    const res = await fetch(`${opts.url}/health`, { cache: 'no-store' });
    const body = await res.json().catch(() => undefined);
    if (res.status !== 200 || JSON.stringify(body) !== '{"ok":true}') throw new Error(`HTTP ${res.status} ${JSON.stringify(body)?.slice(0, 80)}`);
  });

  await check('headers', 'fail', async () => {
    const page = await fetch(`${opts.url}/`, { cache: 'no-store' });
    const html = await page.text();
    const asset = /\/assets\/[^"']+\.js/.exec(html)?.[0];
    const assetRes = asset ? await fetch(`${opts.url}${asset}`, { method: 'HEAD' }) : undefined;
    const problems = headerProblems(page.headers, assetRes?.headers);
    if (problems.length) throw new Error(problems.join('; '));
  });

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
