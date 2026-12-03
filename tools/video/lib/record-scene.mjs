import { join } from 'node:path';
import { createRun, openCapturePage, pumpUntil, warm } from './recorder.mjs';

const urlQuery = (scene, preview) => {
  // Preview renders at half size with the cheapest tier, final footage at full size.
  const q = new URLSearchParams(scene.query);
  if (preview) { q.set('pr', '0.5'); q.set('tier', '3'); }
  q.set('capture', '1');
  return q.toString();
};

/** Records an app or viewer scene into `out`. Returns frames, seconds and the marks the steps set. */
export async function recordAppScene({ browser, base, scene, script, out, preview, snapDir, log, dry = false, only = null }) {
  const scale = preview ? 0.5 : 1;
  const page = await openCapturePage(browser, { url: `${base}${scene.path}?${urlQuery(scene, preview)}`, width: script.width, height: script.height, scale, log, fixtures: scene.app === 'classroom' });
  try {
    if (scene.app === 'classroom') {
      await pumpUntil(page, '!!window.__explain', { label: `${scene.id} scene` });
      for (let i = 0; i < 30; i++) await page.evaluate(() => window.__capture.step(1000 / 30, false));
    } else {
      await pumpUntil(page, '!!document.querySelector(".card, .grid, [data-id]")', { label: `${scene.id} viewer` });
    }
    if (!dry) {
      log('warming up the renderer (the first frames compile shaders and take minutes)');
      await warm(page);
    }
    const run = createRun(page, { out, width: script.width, height: script.height, snapDir: snapDir && join(snapDir, scene.id), log, quality: preview ? 85 : 95, dry, only });
    try {
      await run.run(scene.steps);
      return await run.finish();
    } catch (e) {
      run.abort();
      throw e;
    }
  } finally {
    await page.close();
  }
}
