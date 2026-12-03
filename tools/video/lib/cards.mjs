// Title cards: html pages in the app's own look, drawn as a function of time and recorded frame by frame.
import { startEncoder } from './encoder.mjs';

export async function recordCard(browser, base, { card, seconds, out, width, height, fps = 30 }) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  const enc = startEncoder(out, { fps, width, height });
  try {
    await page.goto(`${base}/tools/video/cards/card.html?scene=${encodeURIComponent(card)}`, { waitUntil: 'load', timeout: 60000 });
    await page.evaluate('window.cardReady');
    const n = Math.round(seconds * fps);
    for (let i = 0; i < n; i++) {
      await page.evaluate((t) => window.renderAt(t), i / fps);
      await enc.write(await page.screenshot({ type: 'jpeg', quality: 95 }));
    }
    return await enc.finish();
  } catch (e) {
    enc.abort();
    throw e;
  } finally {
    await page.close();
  }
}
