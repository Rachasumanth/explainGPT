import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { findSecrets } from './lib/secret-patterns.mjs';

// Values from the local env file are secrets whatever their shape (Unsplash keys have no prefix),
// so any of them showing up in a tracked file is a leak too.
function localSecretValues(file = '.env.local') {
  if (!existsSync(file)) return [];
  const values = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*[A-Z0-9_]+\s*=\s*(.*)$/);
    if (!m) continue;
    for (const v of m[1].split(',')) if (v.trim().length >= 20) values.push(v.trim());
  }
  return values;
}

const known = localSecretValues();
const files = execSync('git ls-files -co --exclude-standard', { encoding: 'utf8' }).split('\n').filter(Boolean);
let bad = 0;
for (const f of files) {
  let text;
  try { text = readFileSync(f, 'utf8'); } catch { continue; }
  if (text.length > 2_000_000) continue;
  for (const p of findSecrets(text)) { console.error(`possible secret in ${f} (${p})`); bad++; }
  for (const v of known) if (text.includes(v)) { console.error(`a value from .env.local appears in ${f}`); bad++; }
}
process.exit(bad ? 1 : 0);
