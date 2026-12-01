import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const patterns = [/gsk_[A-Za-z0-9]{20,}/, /nvapi-[A-Za-z0-9_-]{20,}/, /sk-or-v1-[a-f0-9]{20,}/, /AQ\.[A-Za-z0-9_-]{30,}/, /cfut_[A-Za-z0-9]{20,}/, /mstrl_[A-Za-z0-9_]{20,}/, /AKIA[0-9A-Z]{16}/];
const files = execSync('git ls-files -co --exclude-standard', { encoding: 'utf8' }).split('\n').filter(Boolean);
let bad = 0;
for (const f of files) {
  let text;
  try { text = readFileSync(f, 'utf8'); } catch { continue; }
  if (text.length > 2_000_000) continue;
  for (const p of patterns) if (p.test(text)) { console.error(`possible secret in ${f} (${p})`); bad++; }
}
process.exit(bad ? 1 : 0);
