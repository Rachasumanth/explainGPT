// Fetches the motion capture sources of the full body library into assets-src/anim (gitignored):
//   - the Bandai Namco Research Motion Dataset (GitHub, CC BY-NC 4.0), pinned to one commit
//   - the CMU Graphics Lab Motion Capture trials named in library-map.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { RECIPES } from './anim/library-map.mjs';
import { bandaiFile } from './anim/context.mjs';
import { fetchAmc, fetchAsf, fetchSubjectIndex } from './lib/cmu.mjs';
import { assetsSrc } from './lib/paths.mjs';

export const BANDAI_URL = 'https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset.git';
export const BANDAI_COMMIT = '74ead3ba1ae4696404e6086233779f60de8bf9ef';

const dir = join(assetsSrc, 'anim', 'bandai');
if (!existsSync(join(dir, 'dataset'))) {
  console.log(`bandai: fetching ${BANDAI_COMMIT.slice(0, 8)}`);
  mkdirSync(dir, { recursive: true });
  const git = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'inherit' });
  git('init', '-q');
  git('fetch', '-q', '--depth', '1', BANDAI_URL, BANDAI_COMMIT);
  git('checkout', '-q', 'FETCH_HEAD');
} else console.log('bandai: already there');

const missing = Object.entries(RECIPES).filter(([, r]) => r.kind === 'bandai' && !existsSync(bandaiFile(r.id)));
if (missing.length) throw new Error(`Bandai files missing: ${missing.map(([n, r]) => `${n} -> ${r.id}`).join(', ')}`);

const trials = [...new Set(Object.values(RECIPES).filter((r) => r.kind === 'cmu').map((r) => r.id))];
for (const id of trials) {
  const [subject, trial] = id.split('_').map(Number);
  await fetchAsf(subject);
  await fetchAmc(subject, trial);
  await fetchSubjectIndex(subject);
}
console.log(`cmu: ${trials.length} trials`);
