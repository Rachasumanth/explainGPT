// Downloads and unzips the animation packs into assets-src/anim (gitignored).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PACKS } from './anim/packs.mjs';
import { downloadItchFile } from './lib/itch.mjs';
import { assetsSrc } from './lib/paths.mjs';

for (const pack of PACKS) {
  const zip = join(assetsSrc, 'anim', 'dl', `${pack.id}.zip`);
  const dir = join(assetsSrc, 'anim', pack.id);
  if (existsSync(join(dir, '.unzipped'))) { console.log(`${pack.id}: already there`); continue; }
  console.log(`${pack.id}: downloading ${pack.page}`);
  await downloadItchFile(pack.page, pack.file, zip);
  mkdirSync(dir, { recursive: true });
  execFileSync('unzip', ['-qo', zip, '-d', dir]);
  execFileSync('touch', [join(dir, '.unzipped')]);
}
