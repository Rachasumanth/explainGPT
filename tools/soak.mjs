// Headless soak test: three lessons back to back in the real web app (production build, canned backend and voice), with a
// stop during planning, a doubt in the middle of a beat, a topic switch while beats are still loading, and a doubt asked
// while beats are loading. Reports console errors, unhandled rejections, renderer.info growth, leftover timers and listeners.
//
//   node tools/soak.mjs [--pr 0.5] [--port 5199] [--url http://localhost:5199] [--dev] [--keep-build] [--dist dir] [--skip-a] [--json report.json]
//
// It starts its own vite on --port (default 5199) and never touches the servers on 5173, 5174, 8765 or 8787.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer';
import { CHROME_ARGS } from './screenshot.mjs';
import { repoRoot } from './lib/paths.mjs';
import { route, TEST_PNG, MOCK_PROVIDER } from './lib/soak-mock.mjs';
import { growth, installProbe, readProbe, summarizeTimers } from './lib/soak-probe.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const PORT = Number(opt('port', '5199'));
if ([5173, 5174, 8765, 8787].includes(PORT)) throw new Error(`port ${PORT} belongs to the dev servers`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Console lines that come from the headless GPU, not from the app.
const IGNORED_CONSOLE = [/GPU stall/i, /swiftshader/i, /Automatic fallback to software WebGL/i, /WebGL.*ReadPixels/i];

const DELAYS = { outline: 700, firstBeat: 500, laterBeat: 6000, doubt: 600, chat: 300 };

function run(cmd, cmdArgs, cwd) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, cmdArgs, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('exit', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} ${cmdArgs.join(' ')} failed:\n${out.slice(-2000)}`))));
  });
}

async function startServer() {
  const given = opt('url');
  if (given) return { url: given, stop() {} };
  const web = join(repoRoot, 'web');
  const vite = join(repoRoot, 'node_modules', '.bin', 'vite');
  let outDir;
  let child;
  if (flag('dev')) {
    child = spawn(vite, ['--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: web, stdio: 'ignore' });
  } else {
    // The production bundle, unminified so a leftover timer names the function that made it.
    const reuse = opt('dist');
    outDir = reuse ?? mkdtempSync(join(tmpdir(), 'soak-dist-'));
    if (!reuse) {
      console.log('building web ...');
      await run(vite, ['build', '--outDir', outDir, '--emptyOutDir', '--minify', 'false'], web);
    }
    if (flag('keep-build') || reuse) console.log(`build kept in ${outDir}`);
    child = spawn(vite, ['preview', '--outDir', outDir, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: web, stdio: 'ignore' });
  }
  const url = `http://127.0.0.1:${PORT}`;
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {
      // not listening yet
    }
    await sleep(500);
  }
  return {
    url,
    stop() {
      child.kill();
      if (outDir && !flag('keep-build') && !opt('dist')) rmSync(outDir, { recursive: true, force: true });
    },
  };
}

async function main() {
  const server = await startServer();
  const browser = await puppeteer.launch({ headless: true, args: [...CHROME_ARGS, '--autoplay-policy=no-user-gesture-required'] });
  const started = Date.now();
  const log = [];
  const served = [];
  const timeline = [];
  const consoleErrors = [];
  const consoleWarnings = [];
  const pageErrors = [];
  const badResponses = [];
  const problems = [];
  let sampler;
  const mark = (what, extra = {}) => timeline.push({ t: Math.round((Date.now() - started) / 1000), what, ...extra });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.evaluateOnNewDocument(installProbe);
    // Quick speech, local voice first, so the Web Audio path runs against the canned voice service.
    await page.evaluateOnNewDocument(() => {
      try {
        localStorage.setItem('explaingpt.prefs.v1', JSON.stringify({ rate: 1.3, voice: 'local' }));
      } catch {
        // storage blocked, the defaults apply
      }
    });

    page.on('console', (m) => {
      const text = m.text();
      if (IGNORED_CONSOLE.some((re) => re.test(text))) return;
      const where = m.location()?.url ? `${m.location().url.replace(/^https?:\/\/[^/]+/, '')}:${m.location().lineNumber ?? 0}` : '';
      if (m.type() === 'error') consoleErrors.push({ text, where });
      else if (m.type() === 'warning') consoleWarnings.push({ text, where });
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('requestfailed', (r) => {
      if (!r.failure()?.errorText.includes('ERR_ABORTED')) badResponses.push(`${r.method()} ${r.url()} ${r.failure()?.errorText}`);
    });
    page.on('response', (r) => {
      if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`);
    });

    await page.setRequestInterception(true);
    page.on('request', async (req) => {
      const url = new URL(req.url());
      try {
        if (url.hostname === 'images.unsplash.com') {
          await req.respond({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: TEST_PNG });
          return;
        }
        if (url.origin === new URL(server.url).origin && /^\/(api|tts|health)(\/|$)/.test(url.pathname)) {
          const hit = route({ url: req.url(), method: req.method(), body: req.postData() }, { delays: DELAYS, log: served, now: () => Date.now() - started });
          if (hit) {
            if (hit.delayMs) await sleep(hit.delayMs);
            await req.respond({ status: hit.status, contentType: hit.contentType, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-word-times', ...(hit.headers ?? {}) }, body: hit.body });
            return;
          }
        }
        await req.continue();
      } catch {
        // The page navigated or closed while the answer was being held back, which is the point of some of the delays.
      }
    });

    const cdp = await page.createCDPSession();
    const heap = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return (await cdp.send('Runtime.getHeapUsage')).usedSize;
    };

    // ---- helpers over the real UI -----------------------------------------------------------------------------
    const ui = () =>
      page.evaluate(() => ({
        label: document.querySelector('.transport-label')?.textContent ?? '',
        transport: !document.querySelector('.transport')?.hidden,
        banner: !!document.querySelector('.resume-banner:not([hidden])'),
        telemetry: document.querySelector('.telemetry')?.textContent ?? '',
        messages: [...document.querySelectorAll('.messages .msg')].map((m) => ({ who: m.classList.contains('student') ? 'student' : 'teacher', text: m.textContent ?? '' })),
        equipment: window.__explain?.equipment.current('primary')?.entry.id ?? null,
      }));
    const waitUi = (expr, what, timeout = 60000) =>
      page.waitForFunction(expr, { timeout, polling: 100 }).catch(async () => {
        const now = await ui().catch(() => ({}));
        throw new Error(`timed out waiting for ${what}; the page showed ${JSON.stringify({ ...now, messages: now.messages?.slice(-3) })}\n${JSON.stringify(timeline.slice(-6))}\ntrace: ${trace.slice(-25).map((x) => `${x.t}s ${x.row}`).join(' ; ')}\nserved: ${JSON.stringify(served.slice(-14))}`);
      });
    const send = async (text) => {
      await page.focus('textarea[aria-label="Message"]');
      await page.evaluate(() => {
        const t = document.querySelector('textarea[aria-label="Message"]');
        t.value = '';
      });
      await page.keyboard.type(text, { delay: 0 });
      await page.keyboard.press('Enter');
    };
    const click = (label) => page.click(`[aria-label="${label}"]`);
    // At least beat n: when the page is slow the lesson may already be past it by the time the driver looks.
    const beat = (n) => waitUi(`Number(/^Beat (\\d+)\\//.exec(document.querySelector('.transport-label')?.textContent ?? '')?.[1] ?? 0) >= ${n}`, `beat ${n}`);
    const ready = () => waitUi(`document.querySelector('.transport-label')?.textContent === 'Ready' || document.querySelector('.transport')?.hidden`, 'Ready');

    const snapshot = async (name) => {
      const probe = await page.evaluate(readProbe);
      const state = await ui();
      const snap = { name, probe, heap: await heap(), equipment: state.equipment };
      mark(`snapshot ${name}`, { gpu: probe.gpu, sceneObjects: probe.sceneObjects });
      return snap;
    };

    // What the page showed every two seconds, for the failure message and the report.
    const trace = [];
    sampler = setInterval(() => {
      ui().then((u) => {
        const row = `${u.label}|${u.equipment ?? '-'}|${u.banner ? 'banner' : ''}`;
        if (trace.at(-1)?.row !== row) trace.push({ t: Math.round((Date.now() - started) / 1000), row });
      }, () => undefined);
    }, 2000);

    // ---- load ---------------------------------------------------------------------------------------------------
    await page.goto(`${server.url}/?pr=${opt('pr', '0.5')}`, { waitUntil: 'networkidle2', timeout: 120000 });
    await waitUi(`!!window.__explain && document.querySelector('.stage-card') && !document.querySelector('.stage-note:not([hidden])')`, 'the stage', 120000);
    await sleep(4000);
    const base = await snapshot('loaded');

    // ---- lesson A: a topic replaced while planning, a doubt in beat 2, a stop in beat 3 ---------------------------------
    const skipA = flag('skip-a');
    if (!skipA) {
      mark('A: start magnets, replace the topic with rockets while planning');
      await send('Explain how magnets work');
      await waitUi(`document.querySelector('.transport-label')?.textContent === 'Planning'`, 'planning');
      await sleep(300);
      await send('Explain how rockets work');
      await beat(2);
      mark('A: doubt in beat 2');
      await send('Why does it need so much fuel?');
      await waitUi(`!!document.querySelector('.resume-banner:not([hidden])')`, 'the resume banner');
      await sleep(1200);
      await page.click('.resume-banner button');
      await beat(3);
      mark('A: stop in beat 3');
      await click('Stop lesson');
      await ready();
      // The late beats and the outline of the replaced lessons arrive now and must be dropped.
      await sleep(DELAYS.laterBeat + 1500);
      if ((await ui()).transport) problems.push('a stopped lesson came back to life when a late answer arrived');
    }
    const snapA = await snapshot('after lesson A');

    // ---- lesson B: stop and a new topic while the beats of the first are still loading ----------------------------------
    mark('B: start volcanoes');
    await send('Explain how volcanoes erupt');
    await beat(1);
    mark('B: stop and start the heart while beats 2-4 are out');
    // Text typed during a lesson is a doubt (UI-12), so a new topic goes in through Stop first.
    await click('Stop lesson');
    const beforeSwitch = (await ui()).messages.length;
    await send('Explain how the heart works');

    // ---- lesson C: the heart, a doubt while its beats are loading, then skip to the end --------------------------------
    mark('C: heart planning, ask a doubt while beats load');
    await beat(1);
    await send('What is that red part?');
    await sleep(DELAYS.laterBeat + 1500);
    mark('B: after the late beats', { table: (await ui()).equipment });
    const afterSwitch = await ui();
    const stale = afterSwitch.messages.slice(beforeSwitch).filter((m) => /volcano/i.test(m.text) && /Part [234]/.test(m.text));
    if (stale.length) problems.push('narration of the abandoned volcano lesson was added to the new lesson');
    if (afterSwitch.equipment === 'volcano') problems.push('the volcano from the abandoned lesson is on the table in the heart lesson');
    const snapB = await snapshot('after the topic switch');
    await waitUi(`!!document.querySelector('.resume-banner:not([hidden])')`, 'the answer to the doubt');
    await sleep(800);
    await page.click('.resume-banner button');
    for (let n = 2; n <= 4; n++) {
      await sleep(1500);
      mark(`C: next beat to ${n}`, { table: (await ui()).equipment });
      await click('Next beat');
      await beat(n);
    }
    await sleep(6000);
    const snapC = await snapshot('after lesson C');

    // ---- E: a fourth object, so the equipment cache has to let the oldest one go -----------------------------------------
    mark('E: battery lesson, the fourth object');
    await click('Stop lesson').catch(() => undefined);
    await ready();
    await send('Explain how batteries work');
    await beat(1);
    await waitUi(`!!window.__explain.equipment.current('primary')`, 'the battery on the table');
    await sleep(6000);
    const snapE = await snapshot('after lesson E');

    // ---- D: a stop while planning, the outline lands afterwards -----------------------------------------------------------
    mark('D: start magnets, stop while planning');
    await click('Stop lesson').catch(() => undefined);
    await ready();
    await send('Explain how magnets work');
    await waitUi(`document.querySelector('.transport-label')?.textContent === 'Planning'`, 'planning');
    await sleep(200);
    await click('Stop lesson');
    await ready();
    await sleep(DELAYS.outline + DELAYS.laterBeat + 1500);
    if ((await ui()).transport) problems.push('a lesson stopped while planning came back to life when its outline arrived');

    // ---- end: stop, clear the table, let everything settle ------------------------------------------------------------
    await click('Stop lesson').catch(() => undefined);
    await ready();
    await page.evaluate(() => window.__explain.equipment.reset());
    await sleep(8000);
    const end = await snapshot('final idle');

    // ---- judge --------------------------------------------------------------------------------------------------------
    const finalUi = await ui();
    for (const topic of skipA ? ['volcano', 'heart'] : ['rocket', 'volcano', 'heart']) {
      if (!served.some((s) => s.what === 'outline' && new RegExp(topic, 'i').test(s.topic ?? ''))) problems.push(`the ${topic} outline was never requested`);
    }
    if (!finalUi.telemetry.includes(MOCK_PROVIDER)) problems.push(`the telemetry line never showed the canned provider (${finalUi.telemetry || 'empty'}), so a lesson fell back to a template`);

    const ivGrowth = growth(base.probe.intervals, end.probe.intervals);
    if (Object.keys(ivGrowth).length) problems.push(`intervals left running: ${JSON.stringify(ivGrowth)}`);
    const tmGrowth = growth(summarizeTimers(base.probe), summarizeTimers(end.probe));
    if (Object.keys(tmGrowth).length) problems.push(`long timers left pending: ${JSON.stringify(tmGrowth)}`);
    const lsGrowth = growth(base.probe.listeners, end.probe.listeners);
    if (Object.keys(lsGrowth).length) problems.push(`listeners on window or document added and not removed: ${JSON.stringify(lsGrowth)}`);
    const frameCount = (p) => Object.values(p.frames).reduce((a, b) => a + b, 0);
    if (frameCount(end.probe) > frameCount(base.probe)) problems.push(`more frame callbacks pending than at start: ${JSON.stringify(end.probe.frames)}`);
    if (end.probe.speaking) problems.push('browser speech was still speaking at the end');
    if (end.probe.audio.length > 1) problems.push(`${end.probe.audio.length} audio contexts were created`);
    if (end.probe.rejections.length) problems.push(`${end.probe.rejections.length} unhandled promise rejections: ${end.probe.rejections.slice(0, 5).join(' | ')}`);

    // Four different objects were shown (rocket, volcano, heart, battery) and the cache keeps three. The rocket is the biggest and the
    // oldest, so with the cache working E has less geometry than C. If nothing were let go, E would have the battery on top of C.
    const gC = snapC.probe.gpu;
    const gE = snapE.probe.gpu;
    if (gC && gE) {
      if (gE.geometries > gC.geometries + 5) problems.push(`geometries grew from ${gC.geometries} after lesson C to ${gE.geometries} after lesson E, the cache is not letting objects go`);
      if (gE.textures > gC.textures + 5) problems.push(`textures grew from ${gC.textures} after lesson C to ${gE.textures} after lesson E`);
    }
    const gEnd = end.probe.gpu;
    if (gE && gEnd) {
      // Clearing the table and waiting must not add anything, and the cache is what is left of the extra geometry.
      if (gEnd.geometries > gE.geometries + 5) problems.push(`geometries ${gE.geometries} after lesson E, ${gEnd.geometries} at the end`);
      if (gEnd.textures > gE.textures + 5) problems.push(`textures ${gE.textures} after lesson E, ${gEnd.textures} at the end`);
    }
    if (end.probe.sceneObjects > base.probe.sceneObjects + 10) problems.push(`scene objects ${base.probe.sceneObjects} at start, ${end.probe.sceneObjects} at the end`);
    if (end.heap > base.heap * 1.6 + 20e6) problems.push(`js heap ${(base.heap / 1e6).toFixed(0)} MB at start, ${(end.heap / 1e6).toFixed(0)} MB at the end`);

    if (consoleErrors.length) problems.push(`${consoleErrors.length} console errors`);
    if (pageErrors.length) problems.push(`${pageErrors.length} page errors`);
    if (badResponses.length) problems.push(`${badResponses.length} failed requests`);
    if (consoleWarnings.length) problems.push(`${consoleWarnings.length} console warnings`);

    const report = {
      seconds: Math.round((Date.now() - started) / 1000),
      problems,
      consoleErrors,
      consoleWarnings,
      pageErrors,
      badResponses,
      rejections: end.probe.rejections,
      snapshots: [base, snapA, snapB, snapC, snapE, end].map((s) => ({ name: s.name, gpu: s.probe.gpu, sceneObjects: s.probe.sceneObjects, domNodes: s.probe.domNodes, heapMB: Math.round(s.heap / 1e6), equipment: s.equipment })),
      leftover: { intervals: end.probe.intervals, longTimers: summarizeTimers(end.probe), listeners: end.probe.listeners, frames: end.probe.frames, audioContexts: end.probe.audio },
      served,
      timeline,
      trace,
    };
    const outFile = opt('json');
    if (outFile) writeFileSync(outFile, JSON.stringify(report, null, 2));
    print(report);
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    clearInterval(sampler);
    await browser.close();
    server.stop();
  }
}

function print(r) {
  console.log(`\nsoak finished in ${r.seconds}s`);
  console.log('\nrenderer and page memory');
  for (const s of r.snapshots) console.log(`  ${s.name.padEnd(26)} geometries ${String(s.gpu?.geometries).padStart(4)}  textures ${String(s.gpu?.textures).padStart(3)}  scene objects ${String(s.sceneObjects).padStart(5)}  dom ${String(s.domNodes).padStart(5)}  heap ${String(s.heapMB).padStart(4)} MB  table ${s.equipment ?? '-'}`);
  console.log('\nleft running at the end');
  console.log('  intervals:', JSON.stringify(r.leftover.intervals));
  console.log('  long timers:', JSON.stringify(r.leftover.longTimers));
  console.log('  frame callbacks:', JSON.stringify(r.leftover.frames));
  console.log('  window/document listeners:', JSON.stringify(r.leftover.listeners));
  console.log('  audio contexts:', JSON.stringify(r.leftover.audioContexts));
  for (const [title, list] of [['console errors', r.consoleErrors], ['console warnings', r.consoleWarnings]]) {
    if (list.length) console.log(`\n${title}`);
    for (const e of list.slice(0, 20)) console.log(`  ${e.text.slice(0, 220)} ${e.where}`);
  }
  for (const [title, list] of [['page errors', r.pageErrors], ['failed requests', r.badResponses], ['unhandled rejections', r.rejections]]) {
    if (list.length) console.log(`\n${title}`);
    for (const e of list.slice(0, 20)) console.log(`  ${String(e).slice(0, 220)}`);
  }
  console.log(r.problems.length ? `\n${r.problems.length} problems:` : '\nno problems');
  for (const p of r.problems) console.log(`  - ${p}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
