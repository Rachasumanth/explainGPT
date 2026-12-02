import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { findSecrets } from './lib/secret-patterns.mjs';

const files = execSync('git ls-files -co --exclude-standard', { encoding: 'utf8' }).split('\n').filter(Boolean);
let bad = 0;
for (const f of files) {
  let text;
  try { text = readFileSync(f, 'utf8'); } catch { continue; }
  if (text.length > 2_000_000) continue;
  for (const p of findSecrets(text)) { console.error(`possible secret in ${f} (${p})`); bad++; }
}
process.exit(bad ? 1 : 0);
