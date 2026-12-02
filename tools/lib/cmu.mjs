// Access to the CMU Graphics Lab Motion Capture Database (http://mocap.cs.cmu.edu, "free for all uses").
// Subject skeletons (.asf) and trials (.amc) are fetched one by one and cached under assets-src/anim/cmu.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { assetsSrc } from './paths.mjs';

const BASE = 'http://mocap.cs.cmu.edu';
export const cmuDir = join(assetsSrc, 'anim', 'cmu');
const pad = (n) => String(n).padStart(2, '0');

async function get(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'explaingpt-asset-pipeline' } });
      if (res.ok) return res;
      if (res.status === 404) throw new Error(`404 ${url}`);
    } catch (e) { if (String(e.message).startsWith('404')) throw e; }
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
  }
  throw new Error(`could not fetch ${url}`);
}

async function cached(file, url, binary = false) {
  if (existsSync(file)) return readFileSync(file, binary ? undefined : 'utf8');
  const res = await get(url);
  const body = await res.text();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
  return body;
}

export const asfPath = (subject) => join(cmuDir, 'subjects', pad(subject), `${pad(subject)}.asf`);
export const amcPath = (subject, trial) => join(cmuDir, 'subjects', pad(subject), `${pad(subject)}_${pad(trial)}.amc`);

export const fetchAsf = (subject) => cached(asfPath(subject), `${BASE}/subjects/${pad(subject)}/${pad(subject)}.asf`);
export const fetchAmc = (subject, trial) => cached(amcPath(subject, trial), `${BASE}/subjects/${pad(subject)}/${pad(subject)}_${pad(trial)}.amc`);

// One search page per subject lists every trial with its description.
export async function fetchSubjectIndex(subject) {
  const file = join(cmuDir, 'index', `${pad(subject)}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const html = await (await get(`${BASE}/search.php?subjectnumber=${subject}&motion=%25&maincat=%25&subcat=%25&subjectname=%25`)).text();
  const title = html.match(/Subject #\d+ \(([^)]*)\)/)?.[1] ?? '';
  const trials = [...html.matchAll(/<TD>(\d+)<\/TD><TD>([^<]*)<\/TD><TD><A HREF="[^"]*\.tvd"/g)].map((m) => ({ trial: Number(m[1]), description: m[2].trim() }));
  const rate = html.match(/<TD>(\d+)<\/TD><TD><A HREF="badtrial/)?.[1];
  const out = { subject, title, rate: rate ? Number(rate) : 120, trials };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(out));
  return out;
}

export async function fetchFullIndex(maxSubject = 144) {
  const all = [];
  for (let s = 1; s <= maxSubject; s++) {
    try { all.push(await fetchSubjectIndex(s)); } catch { /* subjects with no page are skipped */ }
  }
  return all;
}
