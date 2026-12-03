// Records one app scene: opens the page in capture mode, plays a list of steps and writes every frame to an encoder.
// The page clock moves only when this file asks it to (`window.__capture.step`), one call per output frame, so the
// footage is smooth and the same on every run however slowly the headless renderer draws.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer';
import { answerFor } from '../fixtures/lessons.mjs';
import { startEncoder } from './encoder.mjs';

export const CHROME_ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const FPS = 30;
const FRAME_MS = 1000 / FPS;

/** Steps that can be run before the browser exists, for the checks in the test suite. */
export function frameCount(sec, fps = FPS) {
  return Math.max(0, Math.round(sec * fps));
}

async function routeRequests(page, log) {
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = new URL(req.url());
    const json = (status, body) => req.respond({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (url.pathname === '/health') return json(200, { ok: true });
    if (url.pathname.startsWith('/tts')) return req.respond({ status: 503, body: '' });
    if (url.pathname.startsWith('/api/')) {
      let body;
      try { body = req.postData() ? JSON.parse(req.postData()) : undefined; } catch { body = undefined; }
      const answer = req.method() === 'POST' ? answerFor(url.pathname, body) : undefined;
      if (answer) return json(200, answer);
      if (req.method() === 'PUT') return json(200, { updatedAt: 0 });
      log(`no fixture for ${req.method()} ${url.pathname}`);
      return json(404, { error: 'not_found' });
    }
    return req.continue();
  });
}

export async function openCapturePage(browser, { url, width, height, scale, log, fixtures = true }) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale });
  // Vite's hot reload would reload the page in the middle of a take when someone saves a file.
  await page.evaluateOnNewDocument(() => { window.WebSocket = class { addEventListener() {} removeEventListener() {} send() {} close() {} }; });
  page.on('pageerror', (e) => log(`page error: ${e.message.slice(0, 200)}`));
  page.on('console', (m) => { if (m.type() === 'error') log(`console error: ${m.text().slice(0, 200)}`); });
  if (fixtures) await routeRequests(page, log);
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction('window.__capture', { timeout: 120000, polling: 100 });
  return page;
}

/** Steps the page until `ready` is true, without drawing, so loading does not cost renders. */
export async function pumpUntil(page, ready, { maxFrames = 600, label = 'page' } = {}) {
  for (let i = 0; i < maxFrames; i++) {
    if (await page.evaluate(ready)) return i;
    await page.evaluate((ms) => window.__capture.step(ms, false), FRAME_MS);
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error(`${label} was not ready after ${maxFrames} frames`);
}

export function createRun(page, { out, width, height, snapDir, log, quality = 95, dry = false, only = null }) {
  const enc = out && !dry ? startEncoder(out, { fps: FPS, width, height }) : null;
  const marks = {};
  let recorded = 0;
  // Frames played in all, drawn or not. `only` draws only a stretch of a scene, to check one change without a full take.
  let played = 0;
  let recording = true;
  // A silent step is played but not drawn, for typing and loading nobody needs to watch.
  let quiet = false;
  const shoot = () => page.screenshot({ type: 'jpeg', quality, optimizeForSpeed: true });

  async function frame(draw = true) {
    // A dry run plays the whole recipe without drawing, to check the steps and read the marks in seconds instead of hours.
    const inWindow = !only || (played / FPS >= only[0] && played / FPS < only[1]);
    played++;
    await page.evaluate((ms, d) => window.__capture.step(ms, d), FRAME_MS, draw && !dry && !quiet && inWindow);
    if (!draw || quiet || !recording || !inWindow) return;
    if (!dry) {
      const buf = await shoot();
      if (enc) await enc.write(buf);
    }
    recorded++;
    if (recorded % 60 === 0) log(`  ${(recorded / FPS).toFixed(1)}s recorded`);
  }
  const frames = async (n, draw = true) => { for (let i = 0; i < n; i++) await frame(draw); };
  const now = () => recorded / FPS;

  const handlers = {
    wait: (s) => frames(frameCount(s.sec), s.draw !== false),
    mark: (s) => { marks[s.name] = now(); },
    focus: (s) => page.focus(s.selector),
    press: async (s) => { await page.keyboard.press(s.key); await frame(); },
    eval: async (s) => { await page.evaluate(s.js); await frame(); },
    async type(s) {
      if (!s.cps) { await page.keyboard.type(s.text); await frame(); return; }
      const per = FPS / s.cps;
      let owed = 0;
      for (const ch of s.text) {
        await page.keyboard.sendCharacter(ch);
        owed += per;
        const n = Math.floor(owed);
        owed -= n;
        await frames(Math.max(1, n));
      }
    },
    async click(s) {
      const hit = await page.evaluate((sel, text) => {
        const els = [...document.querySelectorAll(sel)].filter((e) => !text || (e.textContent ?? '').trim().toLowerCase().includes(text.toLowerCase()));
        const el = els[0];
        if (!el) return false;
        el.click();
        return true;
      }, s.selector, s.text ?? '');
      if (!hit) throw new Error(`click: nothing matches ${s.selector}${s.text ? ` with "${s.text}"` : ''}`);
      await frame();
    },
    async waitFor(s) {
      const limit = frameCount(s.timeoutSec ?? 30);
      for (let i = 0; i < limit; i++) {
        if (await page.evaluate(s.expr)) { if (s.then) await frames(frameCount(s.then), s.draw !== false); return; }
        await frame(s.draw !== false);
      }
      throw new Error(`waitFor timed out after ${s.timeoutSec ?? 30}s: ${s.expr.slice(0, 100)}`);
    },
    async assert(s) {
      if (!(await page.evaluate(s.expr))) throw new Error(`assert failed: ${s.message ?? s.expr}`);
    },
    async snapshot(s) {
      if (!snapDir || dry) return;
      mkdirSync(snapDir, { recursive: true });
      writeFileSync(join(snapDir, `${s.name}.jpg`), await shoot());
    },
  };

  return {
    marks,
    frame,
    frames,
    async run(steps) {
      for (const [i, s] of steps.entries()) {
        const h = handlers[s.do];
        if (!h) throw new Error(`unknown step "${s.do}" (step ${i})`);
        quiet = !!s.silent;
        try { await h(s); } finally { quiet = false; }
      }
    },
    async finish() {
      const n = enc ? await enc.finish() : recorded;
      return { frames: n, seconds: n / FPS, marks };
    },
    abort: () => enc?.abort(),
    stopRecording: () => { recording = false; },
  };
}

export async function launchBrowser() {
  return puppeteer.launch({ headless: true, protocolTimeout: 1800000, args: CHROME_ARGS });
}

/** Warm-up draws, not recorded: the first frames compile every shader, which takes minutes on this machine. */
export async function warm(page, n = 3) {
  for (let i = 0; i < n; i++) {
    await page.evaluate((ms) => window.__capture.step(ms, true), FRAME_MS);
    await page.screenshot({ type: 'jpeg', quality: 50, optimizeForSpeed: true });
  }
}
