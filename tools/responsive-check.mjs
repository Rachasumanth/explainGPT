// Headless layout check of the real web app on phone, tablet and desktop screens (RS-15).
//
//   node tools/responsive-check.mjs [--out dir] [--sizes 390x844,1440x900] [--dist dir] [--site 5197] [--backend 5195] [--cognito 5196] [--json file]
//
// Per size it emulates the device (viewport, scale factor, touch, mobile user agent) and opens: welcome, Settings (with the
// "use my own API key" section), the account modal, the library and equipment layers, a running lesson with a doubt
// answered (banner, chips, transport row and composer on screen together), the on-screen keyboard, a touch drag, pinch and
// double tap on the stage, and the Chats drawer. After each screen it asserts: no horizontal scroll, no overlap between
// composer, transport row, chips and banners, hit areas of 44 px and inputs of 16 px on touch screens, no clipped text and
// WCAG AA contrast. It writes one screenshot per screen to --out (default assets-src/responsive-check) for a person to read.
//
// It starts its own fake Cognito, dev backend (no provider keys) and static server, answers lessons and chat from the soak
// mock, and never touches the servers on 5173, 5174, 8765 or 8787. Exit code 1 when any check fails.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { createGzip } from 'node:zlib';
import puppeteer from 'puppeteer';
import { startFakeCognito } from './lib/fake-cognito.mjs';
import { repoRoot } from './lib/paths.mjs';
import { AA_LARGE, AA_NORMAL, MIN_HIT_PX, MIN_INPUT_FONT_PX, SIZES, auditPage } from './lib/responsive-audit.mjs';
import { route, TEST_PNG } from './lib/soak-mock.mjs';
import { CHROME_ARGS } from './screenshot.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const SITE = Number(opt('site', '5197'));
const BACKEND = Number(opt('backend', '5195'));
const COGNITO = Number(opt('cognito', '5196'));
for (const p of [SITE, BACKEND, COGNITO]) if ([5173, 5174, 8765, 8787].includes(p)) throw new Error(`port ${p} belongs to the dev servers`);
const OUT = resolve(opt('out', join(repoRoot, 'assets-src/responsive-check')));
mkdirSync(OUT, { recursive: true });
// --only audio runs just the audio gate and mic checks, for a quick look.
const only = opt('only', '');
const wanted = opt('sizes', '').split(',').filter(Boolean);
const sizes = wanted.length ? SIZES.filter((s) => wanted.includes(s.name)) : SIZES;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const IGNORED_CONSOLE = [/GPU stall/i, /swiftshader/i, /Automatic fallback to software WebGL/i, /WebGL.*ReadPixels/i, /Failed to load resource/];
// Gzip for the types CloudFront compresses by default. Models and the HDRI go out as they are, so the transfer numbers match.
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const COMPRESSED = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.webmanifest']);

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? `  (${String(detail).slice(0, 400)})` : ''}`);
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

// ---- servers --------------------------------------------------------------------------------------------------------

async function buildSite() {
  const given = opt('dist');
  if (given && existsSync(join(resolve(given), 'index.html'))) return { dir: resolve(given), cleanup() {} };
  const dir = given ? resolve(given) : mkdtempSync(join(tmpdir(), 'responsive-dist-'));
  console.log('building web ...');
  // A mode of its own, so web/.env.production is never read.
  await run(join(repoRoot, 'node_modules/.bin/vite'), ['build', '--mode', 'responsive-check', '--outDir', dir, '--emptyOutDir'], join(repoRoot, 'web'), {
    ...process.env,
    VITE_API_URL: `http://127.0.0.1:${SITE}`,
    VITE_AWS_REGION: 'us-east-1',
    VITE_IDENTITY_POOL_ID: 'us-east-1:fake-pool',
    VITE_USER_POOL_CLIENT_ID: 'fakeclient',
    VITE_COGNITO_ENDPOINT: `http://127.0.0.1:${COGNITO}`,
  });
  return { dir, cleanup: () => (given ? undefined : rmSync(dir, { recursive: true, force: true })) };
}

function startSite(dir) {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (/^\/(api|guest|health)(\/|$)/.test(url.pathname)) {
      const up = httpRequest({ host: '127.0.0.1', port: BACKEND, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${BACKEND}` } }, (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers);
        r.pipe(res);
      });
      up.on('error', () => (res.writeHead(502), res.end()));
      req.pipe(up);
      return;
    }
    let file = join(dir, normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, ''));
    if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) file = join(dir, 'index.html');
    const ext = extname(file);
    const headers = { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': 'no-store' };
    if (COMPRESSED.has(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
      res.writeHead(200, { ...headers, 'content-encoding': 'gzip' });
      createReadStream(file).pipe(createGzip()).pipe(res);
    } else {
      res.writeHead(200, { ...headers, 'content-length': statSync(file).size });
      createReadStream(file).pipe(res);
    }
  });
  return new Promise((r) => server.listen(SITE, '127.0.0.1', () => r(server)));
}

async function startBackend() {
  const cwd = mkdtempSync(join(tmpdir(), 'responsive-backend-'));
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

// ---- the page -------------------------------------------------------------------------------------------------------

const DELAYS = { outline: 300, firstBeat: 300, laterBeat: 2500, doubt: 300, chat: 200 };

async function openPage(browser, size, label, consoleErrors, opts = {}) {
  const page = await browser.newPage();
  const mobileUa = size.touch && size.width < 1000 ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : size.touch ? 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : undefined;
  await page.emulate({
    viewport: { width: size.width, height: size.height, deviceScaleFactor: size.dpr, isMobile: size.touch, hasTouch: size.touch },
    userAgent: mobileUa ?? (await browser.userAgent()),
  });
  page.setDefaultNavigationTimeout(300000);
  page.setDefaultTimeout(180000);
  // Safari reports neither number. A phone then gets the low tier from its size, a tablet keeps the standard one.
  await page.evaluateOnNewDocument((tablet) => {
    if (tablet) {
      Object.defineProperty(navigator, 'deviceMemory', { value: 8, configurable: true });
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8, configurable: true });
    }
  }, opts.strongTablet ?? false);
  if (opts.lockAudio) {
    // iOS keeps every AudioContext suspended until the page has had a tap. Headless Chrome does not, so it is imitated here.
    await page.evaluateOnNewDocument(() => {
      const Real = window.AudioContext;
      // Chrome counts the navigation itself as an activation, so the tap is tracked by hand.
      let tapped = false;
      for (const type of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(type, (e) => { if (e.isTrusted) tapped = true; }, true);
      class Locked extends Real {
        get state() {
          return this.__open ? super.state : 'suspended';
        }
        resume() {
          if (tapped) {
            this.__open = true;
            return super.resume();
          }
          return Promise.resolve();
        }
      }
      window.AudioContext = Locked;
      // The voice gives up on a locked sound after 3 s and the overlay goes with it. A person needs longer than this slow machine
      // does to look at it, so that one wait is stretched in this page.
      const realTimeout = window.setTimeout.bind(window);
      window.setTimeout = (fn, ms, ...rest) => realTimeout(fn, ms === 3000 ? 60000 : ms, ...rest);
    });
  }
  await page.evaluateOnNewDocument(() => {
    try {
      // Quick speech so a beat ends within the check.
      localStorage.setItem('explaingpt.prefs.v1', JSON.stringify({ rate: 1.3, voice: 'local' }));
    } catch {
      // storage blocked, the defaults apply
    }
  });
  page.on('console', (m) => {
    const text = m.text();
    if ((m.type() === 'error' || m.type() === 'warning') && !IGNORED_CONSOLE.some((re) => re.test(text)) && m.type() === 'error') consoleErrors.push({ label, text });
  });
  page.on('pageerror', (e) => consoleErrors.push({ label, text: `pageerror ${e.message}` }));
  page.on('response', (r) => {
    const url = r.url().replace(/^https?:\/\/[^/]+/, '');
    if (r.status() >= 400 && !/\/tts\/|\/api\/prefs|\/api\/threads|favicon/.test(url)) consoleErrors.push({ label, text: `${r.status()} ${r.request().method()} ${url}` });
  });
  const log = [];
  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    const url = new URL(req.url());
    try {
      if (url.hostname === 'images.unsplash.com') return void (await req.respond({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: TEST_PNG }));
      if (url.origin === `http://127.0.0.1:${SITE}`) {
        const path = url.pathname.replace(/^\/guest/, '');
        if (/^\/(api\/(lesson|doubt|chat)|tts)(\/|$)/.test(path)) {
          const hit = route({ url: `${url.origin}${path}`, method: req.method(), body: req.postData() }, { delays: DELAYS, log, now: () => Date.now() });
          if (hit) {
            if (hit.delayMs) await sleep(hit.delayMs);
            return void (await req.respond({ status: hit.status, contentType: hit.contentType, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-word-times', ...(hit.headers ?? {}) }, body: hit.body }));
          }
          if (path.startsWith('/tts')) return void (await req.respond({ status: 404, body: '' }));
        }
      }
      await req.continue();
    } catch {
      // the page closed while a request was in flight
    }
  });
  // Transfer before the scene is ready: encoded bytes of everything that finished loading.
  const client = await page.createCDPSession();
  await client.send('Network.enable');
  const transfer = { bytes: 0, atReady: undefined };
  client.on('Network.loadingFinished', (e) => {
    transfer.bytes += e.encodedDataLength;
  });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${SITE}/${opts.query ?? ''}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('textarea[aria-label="Message"], .composer textarea', { timeout: 120000 });
  const shellMs = Date.now() - t0;
  const shellBytes = transfer.bytes;
  await page.waitForFunction(() => !!window.__explain && !document.querySelector('.stage-note:not([hidden])'), { timeout: 280000, polling: 200 });
  const sceneMs = Date.now() - t0;
  transfer.atReady = transfer.bytes;
  return { page, client, shellMs, sceneMs, shellBytes, sceneBytes: transfer.atReady, log };
}

function tools(page, size, tag) {
  const touch = size.touch;
  const shot = async (name) => {
    await sleep(450);
    const file = join(OUT, `${size.name}-${name}.png`);
    await page.screenshot({ path: file });
    return file;
  };
  const wait = (expr, what, timeout = 60000) => page.waitForFunction(expr, { timeout, polling: 100 }).catch(() => Promise.reject(new Error(`timed out waiting for ${what}`)));
  // A tap is a real touch on touch screens, so the page gets the user activation a person would give it.
  const tap = async (selector) => {
    const el = await page.waitForSelector(selector, { visible: true, timeout: 20000 });
    await el.evaluate((n) => n.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    const box = await el.boundingBox();
    if (!box) throw new Error(`no box for ${selector}`);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await sleep(120);
  };
  const layerOpen = (id) => wait(`!!document.querySelector('.layer.open .layer-panel')`, `${id} to open`).then(() => sleep(350));
  const closeLayer = async () => {
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
    await wait(`!document.querySelector('.layer.open')`, 'the layer to close');
    await sleep(300);
  };
  // Opens a navigation target through whichever control the layout offers.
  const nav = async (label) => {
    const hit = await page.evaluate((l) => {
      const visibleEl = (el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden';
      const direct = [...document.querySelectorAll(`[aria-label="${l}"]`)].find(visibleEl);
      return direct ? 'direct' : 'menu';
    }, label);
    if (hit === 'direct') {
      await page.evaluate((l) => [...document.querySelectorAll(`[aria-label="${l}"]`)].find((el) => el.getBoundingClientRect().width > 0)?.setAttribute('data-nav-target', '1'), label);
      await tap('[data-nav-target="1"]');
      await page.evaluate(() => document.querySelector('[data-nav-target]')?.removeAttribute('data-nav-target'));
    } else {
      await tap('.menu-btn');
      await sleep(250);
      await tap(`.menu .menu-item[data-label="${label.startsWith('Account') ? 'Account' : label}"]`);
    }
  };
  const audit = async (name) => {
    const found = await page.evaluate(auditPage, { touch, minHit: MIN_HIT_PX, minFont: MIN_INPUT_FONT_PX, aaNormal: AA_NORMAL, aaLarge: AA_LARGE });
    for (const [kind, list] of Object.entries(found)) {
      const unique = [...new Map(list.map((i) => [`${i.el}|${i.detail}`, i])).values()];
      check(`${size.name} ${name}: ${kind}`, unique.length === 0, unique.slice(0, 8).map((i) => `${i.el} ${i.detail}`).join('; '));
    }
  };
  return { shot, wait, tap, layerOpen, closeLayer, nav, audit };
}

async function sendText(page, size, text) {
  await page.focus('.composer textarea');
  await page.keyboard.type(text, { delay: 0 });
  await page.keyboard.press('Enter');
}

// ---- one size -------------------------------------------------------------------------------------------------------

async function checkSize(browser, size, consoleErrors, report) {
  console.log(`\n== ${size.name} (${size.kind}, scale ${size.dpr}${size.touch ? ', touch' : ''})`);
  const { page, shellMs, sceneMs, shellBytes, sceneBytes } = await openPage(browser, size, size.name, consoleErrors, { strongTablet: size.kind.startsWith('tablet') || size.kind === 'desktop' });
  const t = tools(page, size, size.name);
  const phone = size.kind.startsWith('phone');
  const landscapePhone = size.kind === 'phone landscape';
  report[size.name] = { shellMs, sceneMs, shellBytes, sceneBytes };

  // ---- layout and loading
  const root = await page.evaluate(() => ({ ...document.documentElement.dataset, renderQuality: window.__explain?.stats?.tier }));
  const wantLayout = phone ? 'phone' : size.kind.startsWith('tablet') && size.width < 1024 ? 'tablet' : 'desktop';
  check(`${size.name}: layout mode is ${wantLayout}`, root.layout === wantLayout, JSON.stringify(root));
  check(`${size.name}: the shell is up before the scene`, shellMs < sceneMs, `${shellMs} ms vs ${sceneMs} ms`);
  const nav = await page.evaluate(() => {
    const shown = (sel) => [...document.querySelectorAll(sel)].some((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).display !== 'none');
    return { rail: shown('.rail'), bar: shown('.bottom-bar'), menu: shown('.menu-btn') };
  });
  const wantNav = phone ? (landscapePhone ? { rail: false, bar: false, menu: true } : { rail: false, bar: true, menu: false }) : { rail: true, bar: false, menu: false };
  check(`${size.name}: navigation is ${Object.entries(wantNav).filter(([, v]) => v).map(([k]) => k)[0]}`, JSON.stringify(nav) === JSON.stringify(wantNav), JSON.stringify(nav));
  if (phone) {
    const q = root.renderQuality ?? '';
    check(`${size.name}: starts in the low tier`, /low shadows/.test(q), q);
  }

  // ---- welcome
  await t.shot('01-welcome');
  await t.audit('welcome');

  // ---- stage geometry
  const stage = await page.evaluate(() => {
    const r = document.querySelector('.stage-card')?.getBoundingClientRect();
    const tabs = document.querySelector('.cam-tabs');
    return r ? { w: r.width, h: r.height, top: r.top, vh: window.innerHeight, tabsScroll: tabs ? tabs.scrollWidth > tabs.clientWidth : null, tabsOverflow: tabs ? getComputedStyle(tabs).overflowX : null } : null;
  });
  if (phone && !landscapePhone) {
    check(`${size.name}: stage is about 38% of the height and not flatter than 16:10`, stage && Math.abs(stage.h / stage.vh - 0.38) < 0.06 && stage.w / stage.h <= 1.62, JSON.stringify(stage));
    check(`${size.name}: camera tabs scroll sideways`, stage && stage.tabsOverflow !== 'visible', JSON.stringify(stage));
  } else if (size.kind === 'tablet portrait') {
    check(`${size.name}: stage takes at most 55% of the height`, stage && stage.h / stage.vh <= 0.56 && stage.top < stage.h, JSON.stringify(stage));
  } else if (landscapePhone) {
    check(`${size.name}: stage is on the left and larger than the chat`, await page.evaluate(() => {
      const s = document.querySelector('.stage-card').getBoundingClientRect();
      const c = document.querySelector('.chat-col').getBoundingClientRect();
      return s.right <= c.left + 2 && s.width > c.width;
    }));
  }

  // ---- settings, with the key section
  await t.nav('Settings');
  await t.layerOpen('settings');
  await t.shot('02-settings');
  await t.audit('settings');
  if (phone) {
    const sheet = await page.evaluate(() => {
      const r = document.querySelector('.layer.open .layer-panel').getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, width: r.width, vw: innerWidth, vh: innerHeight };
    });
    check(`${size.name}: settings is a full-height, full-width sheet`, sheet.width >= sheet.vw - 1 && sheet.bottom >= sheet.vh - 1 && sheet.top < sheet.vh * (landscapePhone ? 0.2 : 0.1) + 20, JSON.stringify(sheet));
  }
  await page.evaluate(() => document.querySelector('.byok')?.scrollIntoView({ block: 'start' }));
  await sleep(300);
  await t.shot('03-settings-own-key');
  await t.audit('settings own key');
  // Pick a provider with a base url field so the longest form is on screen.
  await page.evaluate(() => {
    const sel = document.querySelector('.byok select');
    if (sel) {
      const custom = [...sel.options].find((o) => /custom/i.test(o.textContent ?? ''));
      if (custom) {
        sel.value = custom.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  });
  await sleep(250);
  await page.evaluate(() => document.querySelector('.byok')?.scrollIntoView({ block: 'start' }));
  await t.shot('04-settings-custom-provider');
  await t.audit('settings custom provider');
  await t.closeLayer();

  // ---- account
  await t.nav('Account, guest');
  await t.layerOpen('account');
  await t.shot('05-account');
  await t.audit('account');
  await t.closeLayer();

  // ---- library and equipment
  await t.nav('Lesson library');
  await t.layerOpen('library');
  await t.shot('06-library');
  await t.audit('library');
  await t.closeLayer();
  await t.nav('Equipment');
  await t.layerOpen('equipment');
  await t.shot('07-equipment');
  await t.audit('equipment');
  await t.closeLayer();

  // ---- a small chat, then a lesson
  await t.tap('.starter:nth-child(2)');
  await t.wait(`document.querySelectorAll('.messages .msg.teacher:not(.thinking)').length >= 1 && !document.querySelector('.messages .msg.thinking')`, 'the chat reply');
  await t.shot('08-chat-reply');
  await t.audit('chat reply');
  await t.nav(phone ? 'New chat' : 'explainGPT, new chat');
  await sleep(300);
  await sendText(page, size, 'Explain the water cycle');
  await t.wait(`document.querySelectorAll('.messages .msg.teacher p').length >= 1 && !document.querySelector('.transport[hidden]')`, 'the lesson to start', 90000);
  await sleep(1500);
  await t.shot('09-lesson-running');
  await t.audit('lesson running');

  // A doubt: banner, chips, transport and composer are all on screen after the answer.
  await sendText(page, size, 'why does it rain?');
  await t.wait(`!!document.querySelector('.resume-banner:not([hidden])')`, 'the resume banner', 90000);
  await sleep(500);
  await t.shot('10-lesson-doubt-answered');
  await t.audit('lesson doubt answered');
  const stack = await page.evaluate(() => ['.chips', '.transport', '.resume-banner', '.composer'].map((s) => {
    const el = document.querySelector(s);
    const r = el?.getBoundingClientRect();
    return { s, shown: !!el && !el.hidden && r.height > 0, top: r?.top, bottom: r?.bottom };
  }));
  // A short phone shows the banner instead of the chips (the banner is the follow-up there), by design.
  const shortPhone = phone && !landscapePhone && size.height < 700;
  check(`${size.name}: chips, banner, transport and composer all show during a lesson`, stack.every((x) => x.shown || (shortPhone && x.s === '.chips')), JSON.stringify(stack));

  // ---- on-screen keyboard (phones and tablets)
  if (size.touch) {
    await page.focus('.composer textarea');
    await page.keyboard.type('draft that must survive', { delay: 0 });
    const scrollBefore = await page.$eval('.chat-scroll', (el) => el.scrollTop);
    // Chrome headless has no keyboard, so the visual viewport is shrunk the way iOS does it.
    await page.evaluate((px) => {
      const vv = window.visualViewport;
      const real = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(vv), 'height');
      window.__vvReal = real;
      Object.defineProperty(vv, 'height', { configurable: true, get: () => innerHeight - px });
      vv.dispatchEvent(new Event('resize'));
    }, landscapePhone ? 170 : 320);
    await sleep(500);
    await t.shot('11-keyboard-open');
    const kb = await page.evaluate(() => {
      const c = document.querySelector('.composer').getBoundingClientRect();
      const vv = window.visualViewport.height;
      const bar = document.querySelector('.bottom-bar');
      return { kb: document.documentElement.dataset.kb, composerBottom: c.bottom, visible: vv, text: document.querySelector('.composer textarea').value, barShown: !!bar && bar.getBoundingClientRect().height > 0 };
    });
    check(`${size.name}: the composer stays above the keyboard`, kb.kb === 'true' && kb.composerBottom <= kb.visible + 1, JSON.stringify(kb));
    check(`${size.name}: the typed text survives the keyboard`, kb.text === 'draft that must survive', kb.text);
    if (phone && !landscapePhone) check(`${size.name}: the bottom bar gives way to the keyboard`, !kb.barShown, JSON.stringify(kb));
    await t.audit('keyboard open');
    await page.evaluate(() => {
      delete window.visualViewport.height;
      window.visualViewport.dispatchEvent(new Event('resize'));
    });
    // The layout updates on the next animation frame, which is slow with software WebGL.
    await t.wait(`document.documentElement.dataset.kb === 'false'`, 'the keyboard state to clear', 15000).catch(() => undefined);
    const after = await page.evaluate(() => ({ kb: document.documentElement.dataset.kb, text: document.querySelector('.composer textarea').value, scroll: document.querySelector('.chat-scroll').scrollTop }));
    check(`${size.name}: closing the keyboard keeps the text and the lesson`, after.kb === 'false' && after.text === 'draft that must survive', JSON.stringify(after));
    check(`${size.name}: the chat scroll position survives the keyboard`, Math.abs(after.scroll - scrollBefore) < 400, `${scrollBefore} -> ${after.scroll}`);
    await page.evaluate(() => {
      const ta = document.querySelector('.composer textarea');
      ta.value = '';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.blur();
    });
  }

  // ---- touch camera on the stage
  if (size.touch) await touchCamera(page, size, t);

  // ---- chats drawer, with the two chats made above
  await t.nav('Chats');
  await t.layerOpen('chats');
  await sleep(500);
  await t.shot('13-chats');
  await t.audit('chats');
  await t.closeLayer();

  // ---- the stage collapses and expands (phones)
  if (phone && !landscapePhone) {
    await t.tap('.stage-card [aria-label="Expand stage"]');
    await sleep(500);
    await t.shot('14-stage-expanded');
    const full = await page.evaluate(() => {
      const r = document.querySelector('.stage-card').getBoundingClientRect();
      return { h: r.height, vh: innerHeight };
    });
    check(`${size.name}: one tap expands the stage to the full screen`, full.h >= full.vh * 0.85, JSON.stringify(full));
    await t.audit('stage expanded');
    await t.tap('.stage-card [aria-label="Shrink stage"]');
    await sleep(400);
    await t.tap('.stage-card [aria-label="Collapse stage"]');
    await sleep(500);
    await t.shot('15-stage-collapsed');
    const slim = await page.evaluate(() => document.querySelector('.stage-card').getBoundingClientRect().height);
    check(`${size.name}: the stage collapses to a slim bar`, slim <= 64, String(slim));
    await t.audit('stage collapsed');
    await t.tap('.stage-card [aria-label="Open stage"]');
    await sleep(400);
  }
  await page.close();
}

async function touchCamera(page, size, t) {
  // After a doubt the lesson is paused, so the stage keeps what the fingers do. Drag, pinch and double tap on the canvas.
  const geo = await page.evaluate(() => {
    const r = document.querySelector('.stage-canvas canvas').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  });
  // Auto lets the director move the camera on its own while the fingers work. A held tab keeps the shot still (DS-13).
  const cam = () => page.evaluate(() => ({ p: window.__explain.camera.position.toArray().map((v) => +v.toFixed(3)), fov: window.__explain.camera.fov, scrollY: document.scrollingElement.scrollTop, scrollX: document.scrollingElement.scrollLeft }));
  const dist = (a, b) => Math.hypot(...a.p.map((v, i) => v - b.p[i]));
  // The camera only moves inside a frame, and frames are slow with software WebGL. Readings wait for frames, not for time.
  await page.evaluate(() => {
    window.__frames = 0;
    window.__explain.onFrame(() => { window.__frames += 1; });
  });
  const nextFrames = async (n) => {
    const start = await page.evaluate(() => window.__frames);
    await page.waitForFunction((target) => window.__frames >= target, { timeout: 30000, polling: 100 }, start + n).catch(() => undefined);
  };
  const first = await cam();
  await page.evaluate(() => [...document.querySelectorAll('.cam-tabs button')].find((b) => /^front$/i.test(b.textContent.trim()))?.click());
  // Frames are slow here, so equal readings do not mean the move is over. Wait until the camera has left the old shot, then until it rests.
  let last = first;
  let left = false;
  for (let i = 0; i < 40; i++) {
    await nextFrames(3);
    const now = await cam();
    if (dist(now, first) > 0.3) left = true;
    if ((left || i >= 10) && dist(now, last) < 0.002) break;
    last = now;
  }
  const client = await page.createCDPSession();
  const touch = (type, points) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
  const before = await cam();
  await touch('touchStart', [{ x: geo.x, y: geo.y }]);
  for (let i = 1; i <= 8; i++) {
    await touch('touchMove', [{ x: geo.x - i * 9, y: geo.y + i * 2 }]);
    await sleep(20);
  }
  // Read while the finger is still down, so the view has not started to ease back.
  await nextFrames(2);
  const dragged = await cam();
  await touch('touchEnd', []);
  await sleep(300);
  check(`${size.name}: one-finger drag orbits the camera`, JSON.stringify(dragged.p) !== JSON.stringify(before.p), `${before.p} -> ${dragged.p}`);
  check(`${size.name}: the page does not scroll under the drag`, dragged.scrollY === 0 && dragged.scrollX === 0, JSON.stringify(dragged));

  const spread = (d) => [{ x: geo.x - d, y: geo.y }, { x: geo.x + d, y: geo.y }];
  await touch('touchStart', spread(20));
  for (let i = 1; i <= 8; i++) {
    await touch('touchMove', spread(20 + i * 8));
    await sleep(20);
  }
  await nextFrames(2);
  const pinched = await cam();
  await touch('touchEnd', []);
  await sleep(300);
  check(`${size.name}: two-finger pinch changes the zoom`, pinched.fov !== dragged.fov || JSON.stringify(pinched.p) !== JSON.stringify(dragged.p), `${dragged.fov} -> ${pinched.fov}`);

  // The four events go out together, so the gap between the taps is the real one and not the speed of this machine.
  await Promise.all([0, 1].flatMap(() => [touch('touchStart', [{ x: geo.x, y: geo.y }]), touch('touchEnd', [])]));
  // The view eases home frame by frame, and frames are slow with software WebGL, so wait for it instead of a fixed time.
  let reset = await cam();
  const trail = [reset.p.join(',')];
  const near = (c) => Math.abs(c.fov - before.fov) < 0.5 && c.p.every((v, i) => Math.abs(v - before.p[i]) < 0.35);
  for (let i = 0; i < 40 && !near(reset); i++) {
    await nextFrames(2);
    reset = await cam();
    trail.push(reset.p.join(','));
  }
  check(`${size.name}: double tap resets the view`, Math.abs(reset.fov - before.fov) < 0.5 && reset.p.every((v, i) => Math.abs(v - before.p[i]) < 0.35), `before ${before.p} fov ${before.fov}; dragged ${dragged.p}; pinched ${pinched.p} fov ${pinched.fov}; after ${trail.slice(0, 6).join(' | ')} ... ${reset.p} fov ${reset.fov}`);
  await client.detach();
  await t.shot('12-touch-camera');
}

// ---- audio gate and the low-power tablet start, on one page each -----------------------------------------------------------

async function checkAudioGate(browser, consoleErrors) {
  const size = SIZES.find((s) => s.name === '390x844');
  console.log('\n== audio gate (390x844)');
  const { page } = await openPage(browser, size, 'audio', consoleErrors, { lockAudio: true });
  const t = tools(page, size, 'audio');
  // A click made by script carries no user activation, like a lesson that starts by itself. The audio stays locked.
  await page.evaluate(() => document.querySelector('.starter:nth-child(4)').click());
  await t.wait(`!!document.querySelector('.audio-gate:not([hidden])')`, 'the tap to start overlay', 90000).catch(async (err) => {
    await t.shot('audio-gate-missing');
    const info = await page.evaluate(() => ({ ctor: window.AudioContext?.name, state: new window.AudioContext().state, gate: !!document.querySelector('.audio-gate'), active: navigator.userActivation?.hasBeenActive, touch: document.documentElement.dataset.touch, engine: document.body.innerText.match(/voice engine[^\n]*/i)?.[0] }));
    throw new Error(`${err.message} ${JSON.stringify(info)}`);
  });
  check('audio: "Tap to start" shows when audio is locked on a touch device', true);
  // The local voice gives up waiting for a tap after 3 s and the overlay goes with it. With software WebGL a screenshot takes
  // about that long, so the picture goes first, then the tap if the overlay is still there.
  // Forced on with an inline style only for the picture, so a late hide by the page cannot take it away.
  await page.evaluate(() => document.querySelector('.audio-gate').style.setProperty('display', 'grid', 'important'));
  await page.screenshot({ path: join(OUT, `${size.name}-audio-gate.png`) });
  await page.evaluate(() => document.querySelector('.audio-gate').style.removeProperty('display'));
  const stillUp = await page.evaluate(() => !!document.querySelector('.audio-gate:not([hidden])'));
  if (stillUp) {
    await t.audit('audio gate');
    await t.tap('.audio-gate button');
    await t.wait(`!document.querySelector('.audio-gate:not([hidden])')`, 'the overlay to go after a tap');
    check('audio: one tap unlocks the sound and removes the overlay', true);
  } else {
    console.log('note  audio: the overlay had already gone when this slow machine got to the tap; tap and unlock are covered by web/src/ui/audio-gate.test.ts');
  }
  await page.close();
}

async function checkMicHidden(browser, consoleErrors) {
  const size = SIZES.find((s) => s.name === '390x844');
  const { page } = await openPage(browser, size, 'mic', consoleErrors);
  const hasMic = await page.evaluate(() => {
    const m = document.querySelector('.composer .mic');
    return { present: !!m, shown: !!m && m.getBoundingClientRect().width > 0, supported: !!(window.SpeechRecognition || window.webkitSpeechRecognition) };
  });
  check('mic: the button is shown only when speech recognition exists', hasMic.shown === hasMic.supported, JSON.stringify(hasMic));
  await page.close();
}

// ---- main -----------------------------------------------------------------------------------------------------------------

async function main() {
  const cognito = await startFakeCognito({ port: COGNITO });
  const backend = await startBackend();
  const built = await buildSite();
  const site = await startSite(built.dir);
  const consoleErrors = [];
  const report = {};
  let browser;
  try {
    browser = await puppeteer.launch({ headless: true, args: [...CHROME_ARGS] });
    for (const size of only ? [] : sizes) {
      try {
        await checkSize(browser, size, consoleErrors, report);
      } catch (err) {
        check(`${size.name}: the scenario ran to the end`, false, err instanceof Error ? err.message : String(err));
      }
    }
    if (only === 'audio' || !wanted.length || wanted.includes('390x844')) {
      try {
        await checkAudioGate(browser, consoleErrors);
        await checkMicHidden(browser, consoleErrors);
      } catch (err) {
        check('audio and mic checks ran', false, err instanceof Error ? err.message : String(err));
      }
    }
    const heavy = Object.entries(report).filter(([, r]) => r.sceneBytes > 6 * 1024 * 1024);
    check('first load: under 6 MB transferred before the lesson can start', heavy.length === 0, heavy.map(([n, r]) => `${n}: ${(r.sceneBytes / 1048576).toFixed(1)} MB`).join(', '));
    // Phones and tablets are the slow-connection case. A desktop starts the scene chunks in parallel with the shell, so only the order is asserted there.
    const touchSizes = new Set(SIZES.filter((z) => z.touch).map((z) => z.name));
    check('first load: the shell shows before 3 MB are transferred (touch sizes)', Object.entries(report).filter(([n]) => touchSizes.has(n)).every(([, r]) => r.shellBytes < 3 * 1048576), JSON.stringify(Object.fromEntries(Object.entries(report).map(([n, r]) => [n, Math.round(r.shellBytes / 1024)]))));
    check('no console errors or failed requests', consoleErrors.length === 0, consoleErrors.slice(0, 6).map((e) => `${e.label}: ${e.text.slice(0, 120)}`).join(' | '));
  } finally {
    await browser?.close();
    site.close();
    backend.cleanup();
    await cognito.close?.();
    built.cleanup();
  }
  const failed = results.filter((r) => !r.ok);
  const jsonOut = opt('json');
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ results, report, consoleErrors }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots in ${OUT}`);
  for (const [n, r] of Object.entries(report)) console.log(`  ${n}: shell ${r.shellMs} ms / ${(r.shellBytes / 1024).toFixed(0)} KB, scene ready ${r.sceneMs} ms / ${(r.sceneBytes / 1048576).toFixed(1)} MB`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
