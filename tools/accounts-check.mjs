// Headless check of the account and storage flows in the real web app: sign up with a mailed code, silent sign-in after a
// reload, chats restored from the server, rename and delete, guest chats moving to the account, offline saves with a retry,
// token refresh, sign out, password reset, settings on a second device and account deletion.
//
//   node tools/accounts-check.mjs [--out dir] [--dist dir (build cache)] [--site 5198] [--backend 8790] [--cognito 8791]
//
// It starts its own fake Cognito (tools/lib/fake-cognito.mjs), its own dev backend with in-memory tables and no provider
// keys, and its own static server. It never touches the servers on 5173, 5174, 8765 or 8787. Screenshots go to --out
// (default assets-src/accounts-check). Exit code 1 when any check fails.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import puppeteer from 'puppeteer';
import { startFakeCognito } from './lib/fake-cognito.mjs';
import { repoRoot } from './lib/paths.mjs';
import { CHROME_ARGS } from './screenshot.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const SITE = Number(opt('site', '5198'));
const BACKEND = Number(opt('backend', '8790'));
const COGNITO = Number(opt('cognito', '8791'));
for (const p of [SITE, BACKEND, COGNITO]) if ([5173, 5174, 8765, 8787].includes(p)) throw new Error(`port ${p} belongs to the dev servers`);
const OUT = resolve(opt('out', join(repoRoot, 'assets-src/accounts-check')));
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const IGNORED_CONSOLE = [/GPU stall/i, /swiftshader/i, /Automatic fallback to software WebGL/i, /WebGL.*ReadPixels/i];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const results = [];
// Pages in use, so a failure can leave a screenshot and the open layer's markup behind.
const livePages = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? `  (${detail})` : ''}`);
}

function run(cmd, cmdArgs, cwd, env = process.env) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, cmdArgs, { cwd, stdio: ['ignore', 'pipe', 'pipe'], env });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('exit', (code) => (code === 0 ? res(out) : rej(new Error(`${cmd} failed:\n${out.slice(-2000)}`))));
  });
}

// ---- servers ------------------------------------------------------------------------------------------------------

async function buildSite() {
  // `--dist dir` keeps the build there and reuses it on the next run. Delete it after the web code changes.
  const given = opt('dist');
  if (given && existsSync(join(resolve(given), 'index.html'))) return { dir: resolve(given), cleanup() {} };
  const dir = given ? resolve(given) : mkdtempSync(join(tmpdir(), 'accounts-dist-'));
  console.log('building web ...');
  // A mode of its own, so web/.env.production (the real deployment's values) is never read.
  await run(
    join(repoRoot, 'node_modules/.bin/vite'),
    ['build', '--mode', 'accounts-check', '--outDir', dir, '--emptyOutDir', '--minify', 'false'],
    join(repoRoot, 'web'),
    {
      ...process.env,
      VITE_API_URL: `http://127.0.0.1:${SITE}`,
      VITE_AWS_REGION: 'us-east-1',
      VITE_IDENTITY_POOL_ID: 'us-east-1:fake-pool',
      VITE_USER_POOL_CLIENT_ID: 'fakeclient',
      VITE_COGNITO_ENDPOINT: `http://127.0.0.1:${COGNITO}`,
    },
  );
  return { dir, cleanup: () => (given ? undefined : rmSync(dir, { recursive: true, force: true })) };
}

function startSite(dir) {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (/^\/(api|guest|health)(\/|$)/.test(url.pathname)) {
      // Same origin for the page, so the proxy stands in for CloudFront.
      const up = httpRequest({ host: '127.0.0.1', port: BACKEND, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${BACKEND}` } }, (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers);
        r.pipe(res);
      });
      up.on('error', () => (res.writeHead(502), res.end()));
      req.pipe(up);
      return;
    }
    if (url.pathname.startsWith('/tts')) return void (res.writeHead(404), res.end());
    let file = join(dir, normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, ''));
    if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) file = join(dir, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(SITE, '127.0.0.1', () => r(server)));
}

async function startBackend() {
  const cwd = mkdtempSync(join(tmpdir(), 'accounts-backend-'));
  // Started outside the repo, so no .env.local is found and no provider key is loaded: chat calls fail and the starters
  // answer from their built-in replies, which is all this check needs.
  const child = spawn(join(repoRoot, 'node_modules/.bin/tsx'), [join(repoRoot, 'backend/src/dev-server.ts')], {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, HOME: cwd, NODE_ENV: 'development', PORT: String(BACKEND), DEV_TRUST_UNSIGNED_JWT: '1', RATE_USER_PER_MIN: '600', RATE_GUEST_PER_MIN: '600', RATE_IP_PER_MIN: '5000' },
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${BACKEND}/health`)).ok) return { child, cleanup: () => (child.kill(), rmSync(cwd, { recursive: true, force: true })) };
    } catch {
      // not listening yet
    }
    await sleep(250);
  }
  child.kill();
  throw new Error(`backend did not start:\n${log.slice(-1500)}`);
}

// ---- direct calls, as another device would make them -------------------------------------------------------------------

const cognito = (target, body) =>
  fetch(`http://127.0.0.1:${COGNITO}/`, { method: 'POST', headers: { 'x-amz-target': `AWSCognitoIdentityProviderService.${target}`, 'content-type': 'application/x-amz-json-1.1' }, body: JSON.stringify(body) }).then((r) => r.json());
const idTokenFor = async (email, password) => (await cognito('InitiateAuth', { AuthFlow: 'USER_PASSWORD_AUTH', ClientId: 'fakeclient', AuthParameters: { USERNAME: email, PASSWORD: password } })).AuthenticationResult?.IdToken;
const api = (path, token, init = {}) => fetch(`http://127.0.0.1:${BACKEND}${path}`, { ...init, headers: { authorization: token, 'content-type': 'application/json', ...init.headers } });
const serverThreads = async (token) => (await (await api('/api/threads', token)).json()).threads ?? [];
const guestThreads = async (identityId) => (await (await fetch(`http://127.0.0.1:${BACKEND}/guest/api/threads`, { headers: { authorization: `AWS4-HMAC-SHA256 Credential=${identityId}/20250101/us-east-1/execute-api/aws4_request` } })).json()).threads ?? [];
const lastMail = async (to) => (await (await fetch(`http://127.0.0.1:${COGNITO}/__mail?to=${encodeURIComponent(to)}`)).json()).at(-1);
const calls = async () => (await fetch(`http://127.0.0.1:${COGNITO}/__calls`)).json();

async function until(fn, what, timeout = 20000) {
  const end = Date.now() + timeout;
  for (;;) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {
      // not yet
    }
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(150);
  }
}

// ---- the page --------------------------------------------------------------------------------------------------------

function pageTools(page, label) {
  const shot = async (name) => {
    await sleep(350);
    await page.screenshot({ path: join(OUT, `${label}-${name}.png`) });
  };
  const wait = (expr, what, timeout = 120000) => page.waitForFunction(expr, { timeout, polling: 100 }).catch(() => Promise.reject(new Error(`timed out waiting for ${what}`)));
  const fill = (sel, value) =>
    page.$eval(sel, (el, v) => {
      el.focus();
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  const layerText = () => page.evaluate(() => document.querySelector('.layer-panel')?.textContent ?? '');
  const msg = () => page.evaluate(() => document.querySelector('.layer-panel .account-msg')?.textContent ?? '');
  const avatarLabel = () => page.$eval('.avatar', (el) => el.getAttribute('aria-label'));
  const openAccount = async () => {
    await page.click('.avatar');
    await wait(`!!document.querySelector('.layer-panel')`, 'account modal');
    await sleep(300);
  };
  const closeLayer = async () => {
    await page.keyboard.press('Escape');
    await wait(`!document.querySelector('.layer-panel.open')`, 'layer to close');
  };
  const send = async (text) => {
    await page.focus('textarea[aria-label="Message"]');
    await page.keyboard.type(text, { delay: 0 });
    await page.keyboard.press('Enter');
  };
  const messages = () => page.evaluate(() => [...document.querySelectorAll('.messages .msg')].map((m) => m.textContent ?? ''));
  const link = (name) => page.evaluate((n) => [...document.querySelectorAll('.layer-panel .link-btn')].find((b) => b.textContent === n)?.click(), name);
  const press = (name) => page.evaluate((n) => [...document.querySelectorAll('.layer-panel button')].find((b) => b.textContent === n)?.click(), name);
  // Clicks inside the page, so a list that is rebuilt a moment earlier cannot detach the element between lookup and click.
  const tap = (sel) => page.evaluate((q) => document.querySelector(q)?.click(), sel);
  const submit = () => tap('.layer-panel button[type=submit]');
  const rows = () => page.evaluate(() => [...document.querySelectorAll('.layer-panel .row')].map((r) => ({ title: r.querySelector('.row-title')?.textContent, sub: r.querySelector('.row-sub')?.textContent, mark: r.querySelector('.row-mark')?.textContent ?? null })));
  const signInThroughModal = async (email, password) => {
    await openAccount();
    await fill('.layer-panel input[type=email]', email);
    await fill('.layer-panel input[type=password]', password);
    await submit();
  };
  return { shot, wait, tap, fill, layerText, msg, avatarLabel, openAccount, closeLayer, send, messages, link, press, submit, rows, signInThroughModal };
}

async function loadApp(browserOrCtx, url, label, consoleErrors) {
  const page = await browserOrCtx.newPage();
  livePages.push({ page, label });
  await page.setViewport({ width: 1280, height: 800 });
  // The scene is slow to load on a busy machine, and every reload loads it again.
  page.setDefaultNavigationTimeout(240000);
  page.setDefaultTimeout(120000);
  page.on('console', (m) => {
    const text = m.text();
    // A failed request is reported once, with its address, by the response listener below.
    if (m.type() === 'error' && !/^Failed to load resource/.test(text) && !IGNORED_CONSOLE.some((re) => re.test(text))) consoleErrors.push({ label, text, at: Date.now() });
  });
  page.on('response', (r) => {
    const url = r.url().replace(/^https?:\/\/[^/]+/, '');
    // The fake Cognito answers 400 on purpose: wrong password, wrong code, repeated address.
    if (r.status() < 400 || r.url().startsWith(`http://127.0.0.1:${COGNITO}/`) || url.includes('/tts/') || (url.endsWith('/api/chat') && r.status() === 502) || (url.endsWith('/api/prefs') && r.status() === 404 && r.request().method() === 'GET')) return;
    consoleErrors.push({ label, text: `${r.status()} ${r.request().method()} ${url}`, at: Date.now() });
  });
  page.on('pageerror', (e) => consoleErrors.push({ label, text: `pageerror ${e.message}`, at: Date.now() }));
  if (args.includes('--verbose')) {
    page.on('console', (m) => console.log(`[${label} console.${m.type()}] ${m.text().slice(0, 300)}`));
    page.on('response', (r) => r.url().includes(`:${SITE}/`) && /\/(api|guest)\//.test(r.url()) && console.log(`[${label}] ${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`));
    page.on('requestfailed', (r) => console.log(`[${label}] FAILED ${r.method()} ${r.url().slice(0, 120)} ${r.failure()?.errorText}`));
    page.on('error', (e) => console.log(`[${label}] PAGE CRASH ${e.message}`));
  }
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const t = pageTools(page, label);
  await t.wait(`!!document.querySelector('textarea[aria-label="Message"]')`, 'the chat composer', 180000);
  return { page, t };
}

// ---- the scenario -----------------------------------------------------------------------------------------------------

async function main() {
  const cognitoServer = await startFakeCognito({ port: COGNITO });
  const backend = await startBackend();
  const built = await buildSite();
  const site = await startSite(built.dir);
  const base = `http://127.0.0.1:${SITE}`;
  const consoleErrors = [];
  let browser;
  try {
    // The page is built against the fake: same origin API, Cognito endpoint on loopback.
    browser = await puppeteer.launch({ headless: true, args: [...CHROME_ARGS, '--autoplay-policy=no-user-gesture-required'] });
    const email = 'student@example.com';
    const password = 'first-passw0rd-long';
    const newPassword = 'second-passw0rd-long';

    // ---- guest ----------------------------------------------------------------------------------------------------
    const { page, t } = await loadApp(browser, base, 'a', consoleErrors);
    check('a guest starts with avatar G', (await t.avatarLabel()) === 'Account, guest');
    await t.send('Say hi & tell a fun joke');
    await t.wait(`document.querySelectorAll('.messages .msg.teacher:not(.thinking)').length >= 1 && !document.querySelector('.messages .msg.thinking')`, 'the starter reply');
    const identityId = await page.evaluate(() => localStorage.getItem('explaingpt.identityId'));
    const guestList = await until(async () => {
      const l = await guestThreads(identityId);
      return l.length ? l : undefined;
    }, 'the guest chat on the server', 15000).catch(() => []);
    check('a guest chat reaches the server under the guest identity after the debounce', guestList.length === 1, JSON.stringify(guestList));
    check('the guest chat has a title from the first message', /hi/i.test(guestList[0]?.title ?? ''), guestList[0]?.title);

    // ---- sign in screens, errors ---------------------------------------------------------------------------------------
    await t.openAccount();
    await t.shot('01-account-signin');
    await t.fill('.layer-panel input[type=email]', 'nobody@example.com');
    await t.fill('.layer-panel input[type=password]', 'whatever-passw0rd');
    await t.submit();
    await t.wait(`document.querySelector('.layer-panel .account-msg')?.textContent`, 'a sign-in error');
    const unknownMsg = await t.msg();
    check('an unknown email shows the plain bad credentials message', unknownMsg === 'Email or password is incorrect.', unknownMsg);

    await t.link('Create account');
    await sleep(200);
    await t.fill('.layer-panel input[type=email]', email);
    await t.fill('.layer-panel input[type=password]', 'short1');
    await t.submit();
    await t.wait(`document.querySelector('.layer-panel .account-msg')?.textContent`, 'the weak password message');
    check('a weak password is refused in the form with the rule', /10 or more characters/.test(await t.msg()));
    await t.shot('02-signup-weak-password');

    await t.fill('.layer-panel input[type=password]', password);
    await t.submit();
    await t.wait(`!!document.querySelector('.layer-panel input[autocomplete=one-time-code]')`, 'the code form');
    check('sign-up asks for the emailed code', true);
    check('the resend button waits 30 seconds', await page.$eval('[data-resend]', (b) => b.disabled && /\(\d+s\)/.test(b.textContent ?? '')));
    await t.shot('03-confirm-code');

    await t.fill('.layer-panel input[autocomplete=one-time-code]', '000000');
    await t.submit();
    await t.wait(`document.querySelector('.layer-panel .account-msg.error')`, 'the wrong code message');
    check('a wrong code says so and stays on the form', /not right/.test(await t.msg()), await t.msg());

    const mail = await lastMail(email);
    check('the code was mailed to the address', !!mail && mail.kind === 'confirm');
    await t.fill('.layer-panel input[autocomplete=one-time-code]', mail.code);
    await t.submit();
    await t.wait(`!document.querySelector('.layer-panel.open')`, 'the modal to close after confirming');
    await t.wait(`document.querySelector('.avatar')?.getAttribute('aria-label') === 'Account, ${email}'`, 'the signed-in avatar');
    check('confirming signs the new account in', true);

    // ---- guest chats move to the account ------------------------------------------------------------------------------------
    const token = await idTokenFor(email, password);
    const moved = await until(async () => {
      const l = await serverThreads(token);
      return l.length ? l : undefined;
    }, 'the guest chat under the account', 20000).catch(() => []);
    check('the guest chat was uploaded to the account', moved.length === 1 && moved[0].sessionId === guestList[0]?.sessionId, JSON.stringify(moved));
    const leftover = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('.guest') && (k.includes('thread') || k.includes('outbox'))));
    check('the guest copies on this device are cleared', leftover.length === 0, leftover.join(','));
    check('only the refresh token is kept on the device', await page.evaluate(() => {
      const all = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
      return localStorage.getItem('explaingpt.refresh')?.includes('rt-') && !/\.fake/.test(all);
    }));

    await page.click('[aria-label="Chats"]');
    await t.wait(`document.querySelectorAll('.layer-panel .row').length >= 1`, 'a chat in the drawer');
    await t.shot('04-chats-after-signin');
    await t.closeLayer();

    // ---- reload: silent sign-in -----------------------------------------------------------------------------------------------
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 240000 });
    await t.wait(`!!document.querySelector('textarea[aria-label="Message"]')`, 'the app after reload', 180000);
    await t.wait(`document.querySelector('.avatar')?.getAttribute('aria-label') === 'Account, ${email}'`, 'the avatar after reload');
    check('a reload keeps the visitor signed in from the refresh token', true);
    const refreshCalls = (await calls()).filter((c) => c.flow === 'REFRESH_TOKEN_AUTH').length;
    check('the reload got a fresh access token from the refresh token', refreshCalls >= 1, String(refreshCalls));

    // ---- restore from the server alone -------------------------------------------------------------------------------------------
    await page.evaluate(() => {
      for (const k of Object.keys(localStorage)) if (k.startsWith('explaingpt.thread')) localStorage.removeItem(k);
    });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 240000 });
    await t.wait(`!!document.querySelector('textarea[aria-label="Message"]')`, 'the app after clearing local chats', 180000);
    await page.click('[aria-label="Chats"]');
    await t.wait(`document.querySelectorAll('.layer-panel .row').length === 1`, 'the chat list from the server');
    check('the chat list comes from the server when the device has no copy', true);
    await t.shot('05-chats-from-server');
    await t.tap('.layer-panel .row-main');
    await t.wait(`document.querySelectorAll('.messages .msg').length >= 2`, 'the restored messages');
    const restored = await t.messages();
    check('opening it restores the messages', restored.some((m) => /hi/i.test(m)) && restored.length >= 2, JSON.stringify(restored.map((m) => m.slice(0, 40))));
    await t.shot('06-restored-chat');

    // ---- rename and delete ---------------------------------------------------------------------------------------------------------
    await page.click('[aria-label="Chats"]');
    await t.wait(`document.querySelectorAll('.layer-panel .row').length === 1`, 'the drawer');
    await t.tap('.layer-panel button[aria-label^="Rename"]');
    await sleep(200);
    await page.evaluate(() => {
      const input = document.querySelector('.layer-panel .row input');
      input.value = 'Renamed on this device';
    });
    await page.keyboard.press('Enter');
    await until(async () => (await serverThreads(token))[0]?.title === 'Renamed on this device', 'the new title on the server');
    check('a rename reaches the server', true);
    await t.shot('07-renamed');
    await t.closeLayer();

    // A second chat, to delete the first while another stays.
    await page.click('[aria-label="explainGPT, new chat"]');
    await t.send('hello Ms. Nova');
    await t.wait(`document.querySelectorAll('.messages .msg.teacher:not(.thinking)').length >= 1 && !document.querySelector('.messages .msg.thinking')`, 'the second reply');
    await until(async () => (await serverThreads(token)).length === 2, 'the second chat on the server', 15000);
    check('a second chat is saved to the account', true);

    await page.click('[aria-label="Chats"]');
    await t.wait(`document.querySelectorAll('.layer-panel .row').length === 2`, 'two chats');
    await t.tap('.layer-panel button[aria-label="Delete Renamed on this device"]');
    await sleep(150);
    await t.tap('.layer-panel button[aria-label="Confirm delete Renamed on this device"]');
    await until(async () => (await serverThreads(token)).length === 1, 'the delete on the server');
    check('a delete reaches the server and the list', (await t.rows()).length === 1);
    await t.closeLayer();

    // ---- offline: saves wait and retry ----------------------------------------------------------------------------------------------
    const errorsBeforeOffline = consoleErrors.length;
    await page.setOfflineMode(true);
    await t.send('are you there offline');
    await t.wait(`document.querySelectorAll('.messages .msg.student').length >= 2`, 'the offline message');
    await t.wait(`!!document.querySelector('.save-mark:not([hidden])')`, 'the not saved yet mark', 20000);
    check('offline, the chat shows "not saved yet"', true);
    await t.shot('08-offline-not-saved');
    await page.click('[aria-label="Chats"]');
    await sleep(500);
    const offlineRows = await t.rows();
    check('offline, the drawer still lists the chat and marks it', offlineRows.some((r) => r.mark === 'not saved yet'), JSON.stringify(offlineRows));
    await t.shot('09-offline-drawer');
    await t.closeLayer();
    await page.setOfflineMode(false);
    await t.wait(`!document.querySelector('.save-mark:not([hidden])')`, 'the mark to go after the retry', 90000);
    check('back online, the retry saves it and the mark goes', true);
    const afterRetry = await serverThreads(token);
    check('the offline message is on the server', afterRetry.length === 1 && afterRetry[0].messageCount >= 3, JSON.stringify(afterRetry));
    // The failed requests while offline are expected in the console, nothing else.
    consoleErrors.splice(errorsBeforeOffline, consoleErrors.length, ...consoleErrors.slice(errorsBeforeOffline).filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|Failed to fetch|NetworkError/i.test(e.text)));

    // ---- silent refresh while the page stays open ---------------------------------------------------------------------------------------
    await fetch(`http://127.0.0.1:${COGNITO}/__config`, { method: 'POST', body: JSON.stringify({ ttlSec: 70 }) });
    await t.openAccount();
    await t.press('Sign out');
    await t.wait(`document.querySelector('.avatar')?.getAttribute('aria-label') === 'Account, guest'`, 'sign-out');
    const signedOut = {
      avatar: await t.avatarLabel(),
      refreshKey: await page.evaluate(() => localStorage.getItem('explaingpt.refresh')),
      accountKeys: await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(`u:`))),
      messages: (await t.messages()).length,
    };
    check('signing out returns to guest', signedOut.avatar === 'Account, guest');
    check('signing out removes the refresh token and the account\'s local chats', signedOut.refreshKey === null && signedOut.accountKeys.length === 0, JSON.stringify(signedOut));
    check('signing out leaves nothing of the account on screen', signedOut.messages === 0, String(signedOut.messages));
    check('signing out revokes the refresh token', (await calls()).some((c) => c.target === 'RevokeToken'));
    await t.shot('10-signed-out');

    const before = (await calls()).filter((c) => c.flow === 'REFRESH_TOKEN_AUTH').length;
    await t.signInThroughModal(email, password);
    await t.wait(`document.querySelector('.avatar')?.getAttribute('aria-label') === 'Account, ${email}'`, 'sign-in with the short lived token');
    await sleep(20_000);
    const during = (await calls()).filter((c) => c.flow === 'REFRESH_TOKEN_AUTH').length;
    check('the access token is refreshed before it expires, with no action by the student', during > before, `${before} -> ${during}`);
    check('the visitor is still signed in after the refresh', (await t.avatarLabel()) === `Account, ${email}`);
    await fetch(`http://127.0.0.1:${COGNITO}/__config`, { method: 'POST', body: JSON.stringify({ ttlSec: 3600 }) });
    // A save after the refresh still works.
    await page.click('[aria-label="explainGPT, new chat"]');
    await t.send('hello again');
    await t.wait(`document.querySelectorAll('.messages .msg.teacher:not(.thinking)').length >= 1 && !document.querySelector('.messages .msg.thinking')`, 'a reply after the refresh');
    await until(async () => (await serverThreads(token)).length === 2, 'a save after the refresh', 15000);
    check('saving works after the token was refreshed', true);

    // ---- forgot password --------------------------------------------------------------------------------------------------------------------
    await t.openAccount();
    await t.press('Sign out');
    await t.wait(`document.querySelector('.avatar')?.getAttribute('aria-label') === 'Account, guest'`, 'sign-out before reset');
    await t.openAccount();
    await t.fill('.layer-panel input[type=email]', email);
    await t.link('Forgot password');
    await sleep(250);
    await t.shot('11-forgot');
    await t.submit();
    await t.wait(`!!document.querySelector('.layer-panel input[type=password]')`, 'the reset form');
    check('forgot password says the same thing for any address', (await t.msg()).startsWith(`If ${email} has an account`), await t.msg());
    const reset = await until(async () => (await lastMail(email))?.kind === 'reset' && (await lastMail(email)), 'the reset code mail');
    await t.fill('.layer-panel input[autocomplete=one-time-code]', reset.code);
    await t.fill('.layer-panel input[type=password]', newPassword);
    await t.shot('12-reset');
    await t.submit();
    await t.wait(`/Password changed/.test(document.querySelector('.layer-panel .account-msg')?.textContent ?? '')`, 'the password changed message');
    check('the new password is accepted with the mailed code', true);
    await t.shot('13-reset-done');
    await t.fill('.layer-panel input[type=password]', password);
    await t.submit();
    await t.wait(`/incorrect/.test(document.querySelector('.layer-panel .account-msg')?.textContent ?? '')`, 'the old password to fail');
    check('the old password no longer works', true);
    await t.fill('.layer-panel input[type=password]', newPassword);
    await t.submit();
    await t.wait(`document.querySelector('.avatar')?.getAttribute('aria-label') === 'Account, ${email}'`, 'sign-in with the new password');
    check('signing in with the new password works', true);
    const token2 = await idTokenFor(email, newPassword);

    // ---- settings follow the account to a second device ---------------------------------------------------------------------------------------
    await page.click('[aria-label="Settings"]');
    await t.wait(`!!document.querySelector('.layer-panel [aria-label="Captions"]')`, 'settings');
    await t.tap('.layer-panel [aria-label="Captions"]');
    await page.$eval('.layer-panel input[aria-label="Speaking rate"]', (el) => {
      el.value = '0.8';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await until(async () => {
      const r = await api('/api/prefs', token2);
      const body = r.ok ? await r.json() : undefined;
      return body?.prefs?.captions === false && body.prefs.rate === 0.8;
    }, 'the settings on the server', 15000);
    check('changed settings are saved to the account', true);
    await t.closeLayer();

    // A device that has never seen the account: sign out, wipe what the browser keeps, load the page again. Two scenes at
    // once are too slow for headless Chrome here, and this reaches the same state.
    await t.openAccount();
    await t.press('Sign out');
    await t.wait(`document.querySelector('.avatar')?.getAttribute('aria-label') === 'Account, guest'`, 'sign-out before the second device');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 240000 });
    await t.wait(`!!document.querySelector('textarea[aria-label="Message"]')`, 'the app on the clean device', 240000);
    check('the clean device starts with the default settings', await page.evaluate(() => !localStorage.getItem('explaingpt.prefs.v1')?.includes('"captions":false')));
    await t.signInThroughModal(email, newPassword);
    await t.wait(`document.querySelector('.avatar')?.getAttribute('aria-label') === 'Account, ${email}'`, 'sign-in on the clean device');
    await t.tap('[aria-label="Chats"]');
    await t.wait(`document.querySelectorAll('.layer-panel .row').length === 2`, 'the account chats on the clean device');
    check('a clean device lists the same chats from the server', true);
    await t.shot('14-clean-device-chats');
    await t.closeLayer();
    await t.tap('[aria-label="Settings"]');
    await t.wait(`document.querySelector('.layer-panel [aria-label="Captions"]')?.getAttribute('aria-checked') === 'false'`, 'captions to be off from the account', 60000);
    check('a clean device gets the saved settings', (await page.$eval('.layer-panel input[aria-label="Speaking rate"]', (el) => el.value)) === '0.8');
    await t.shot('15-clean-device-settings');
    await t.closeLayer();

    // ---- delete the account -------------------------------------------------------------------------------------------------------------------------
    await t.openAccount();
    await t.link('Delete my account');
    await sleep(250);
    check('delete is off until the email is typed', await page.$eval('.layer-panel .pill-btn.danger', (b) => b.disabled));
    await t.shot('16-delete-confirm');
    await page.type('.layer-panel input[aria-label="Type your email to confirm"]', email.toUpperCase());
    await t.shot('17-delete-typed');
    await t.tap('.layer-panel .pill-btn.danger');
    await t.wait(`document.querySelector('.avatar')?.getAttribute('aria-label') === 'Account, guest'`, 'guest after deletion', 40000);
    check('deleting the account returns to guest', true);
    check('the account is gone from Cognito', (await (await fetch(`http://127.0.0.1:${COGNITO}/__deleted`)).json()).includes(email));
    const gone = await serverThreads(token2);
    check('every chat of the account is gone from the backend', gone.length === 0, JSON.stringify(gone));
    check('the settings of the account are gone from the backend', (await api('/api/prefs', token2)).status === 404);
    check('the device holds no chats of the account', await page.evaluate(() => !Object.keys(localStorage).some((k) => k.includes('u:') || k === 'explaingpt.refresh')));
    await t.shot('18-after-delete');

    const real = consoleErrors.filter((e) => !IGNORED_CONSOLE.some((re) => re.test(e.text)));
    check('no console errors or page errors', real.length === 0, real.map((e) => `${e.label}: ${e.text}`).join(' | ').slice(0, 600));
  } catch (err) {
    // What the pages showed when the step failed.
    for (const { page, label } of livePages) {
      try {
        await page.screenshot({ path: join(OUT, `FAILED-${label}.png`) });
        console.log(`[${label}] layer: ${(await page.evaluate(() => document.querySelector('.layer')?.outerHTML ?? 'none')).slice(0, 1800)}`);
        console.log(`[${label}] active: ${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200))}`);
      } catch {
        // The page is gone. The message below is all there is.
      }
    }
    throw err;
  } finally {
    await browser?.close();
    site.close();
    backend.cleanup();
    await cognitoServer.close();
    built.cleanup();
  }
}

main()
  .catch((err) => {
    check('the run finished', false, err instanceof Error ? err.message : String(err));
  })
  .finally(() => {
    const failed = results.filter((r) => !r.ok);
    console.log(`\n${results.length - failed.length} of ${results.length} checks passed. Screenshots in ${OUT}`);
    process.exit(failed.length ? 1 : 0);
  });
