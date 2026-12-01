// Downloads the free file of an itch.io asset pack the same way the "Download Now" button does.
import { createWriteStream, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

class Jar {
  cookies = new Map();
  store(res) { for (const c of res.headers.getSetCookie?.() ?? []) { const [kv] = c.split(';'); const i = kv.indexOf('='); this.cookies.set(kv.slice(0, i), kv.slice(i + 1)); } }
  header() { return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '); }
}

async function call(jar, url, init = {}) {
  const res = await fetch(url, { ...init, headers: { cookie: jar.header(), 'user-agent': 'explaingpt-asset-pipeline', ...(init.headers ?? {}) }, redirect: 'follow' });
  jar.store(res);
  return res;
}

export async function downloadItchFile(pageUrl, fileMatch, outFile) {
  if (existsSync(outFile)) return outFile;
  const jar = new Jar();
  const html = await (await call(jar, pageUrl)).text();
  const csrf = html.match(/csrf_token" value="([^"]+)"/)?.[1];
  if (!csrf) throw new Error(`no csrf token on ${pageUrl}`);
  const dl = await (await call(jar, `${pageUrl}/download_url`, { method: 'POST', body: new URLSearchParams({ csrf_token: csrf }), headers: { 'content-type': 'application/x-www-form-urlencoded' } })).json();
  const page = await (await call(jar, dl.url)).text();
  const csrf2 = page.match(/csrf_token" value="([^"]+)"/)?.[1] ?? csrf;
  // Each upload block holds its numeric id and its file name. Attribute order varies between responses.
  const blocks = [...page.matchAll(/<div class="upload">([\s\S]*?)<div class="upload_date">/g)]
    .map((m) => ({ id: m[1].match(/data-upload_id="(\d+)"/)?.[1], name: m[1].match(/<strong title="([^"]+)"/)?.[1] ?? '' }))
    .filter((b) => b.id);
  const hit = blocks.find((b) => b.name.includes(fileMatch));
  if (!hit) throw new Error(`no upload matching "${fileMatch}" on ${pageUrl}; found: ${blocks.map((b) => b.name).join(', ')}`);
  const res = await (await call(jar, `${pageUrl}/file/${hit.id}?source=view_game&as_props=1&after_download_lightbox=true`, { method: 'POST', body: new URLSearchParams({ csrf_token: csrf2 }), headers: { 'content-type': 'application/x-www-form-urlencoded' } })).json();
  if (!res.url) throw new Error('itch did not return a download url (is this pack free?)');
  const file = await fetch(res.url);
  if (!file.ok) throw new Error(`download failed: ${file.status}`);
  mkdirSync(dirname(outFile), { recursive: true });
  await pipeline(Readable.fromWeb(file.body), createWriteStream(outFile));
  return outFile;
}
