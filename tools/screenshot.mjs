// Headless screenshots. Two modes:
//   node tools/screenshot.mjs --model web/public/models/teacher/teacher.glb --out shot.png [--cam=x,y,z --target=x,y,z --size=800x800 --weights=jawOpen:1,mouthSmileLeft:0.5 --clip=name --cut=part_a,part_b --axis=z --anim=web/public/anim/body_x.glb --time=0.5]
//   node tools/screenshot.mjs --url http://localhost:5173 --out shot.png [--wait=ms]   (the running web app)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import puppeteer from 'puppeteer';
import { repoRoot } from './lib/paths.mjs';
import { startStaticServer } from './lib/static-server.mjs';

export const CHROME_ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

function arg(name, fallback) {
  const hit = process.argv.slice(2).find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : fallback;
}
const nums = (s) => (s ? s.split(',').map(Number) : undefined);

export async function withBrowser(fn) {
  const browser = await puppeteer.launch({ headless: true, args: CHROME_ARGS });
  try { return await fn(browser); } finally { await browser.close(); }
}

async function main() {
  const out = resolve(arg('out', 'screenshot.png'));
  mkdirSync(dirname(out), { recursive: true });
  const [w, h] = (arg('size', '800x800')).split('x').map(Number);
  const url = arg('url');
  await withBrowser(async (browser) => {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h });
    page.on('pageerror', (e) => console.error('page error:', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
    if (url) {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
      await new Promise((r) => setTimeout(r, Number(arg('wait', '2000'))));
      await page.screenshot({ path: out });
      return;
    }
    const model = arg('model');
    if (!model) throw new Error('need --model or --url');
    const { server, port } = await startStaticServer();
    try {
      await page.goto(`http://127.0.0.1:${port}/tools/render/viewer.html?w=${w}&h=${h}`);
      await page.waitForFunction('window.viewerReady === true');
      const weights = arg('weights') ? Object.fromEntries(arg('weights').split(',').map((p) => { const [k, v] = p.split(':'); return [k, Number(v)]; })) : undefined;
      const info = await page.evaluate((o) => window.renderOne(o), {
        model: '/' + resolve(model).slice(repoRoot.length + 1),
        cam: nums(arg('cam')), target: nums(arg('target')), weights, clip: arg('clip'), cut: arg('cut')?.split(','), axis: arg('axis', 'z'), animUrl: arg('anim') ? '/' + resolve(arg('anim')).slice(repoRoot.length + 1) : undefined, time: Number(arg('time', '0')),
      });
      await page.screenshot({ path: out });
      if (process.argv.includes('--list-clips')) console.log(info.animations.join('\n'));
    } finally { server.close(); }
  });
  console.log('wrote', out);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
