import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export function parseDotenv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trimStart().startsWith('#')) continue;
    let value = m[2]!;
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.endsWith(quote) && value.length >= 2) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, '');
    out[m[1]!] = value;
  }
  return out;
}

// Walks up from `start` so it works from the repo root or from backend/.
export function findEnvFile(start: string, name = '.env.local'): string | undefined {
  let dir = resolve(start);
  for (;;) {
    const candidate = join(dir, name);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

// Variables already in the process environment win, so a shell export can override the file.
export function loadEnvFile(path: string, target: NodeJS.ProcessEnv = process.env): string[] {
  const values = parseDotenv(readFileSync(path, 'utf8'));
  const names: string[] = [];
  for (const [k, v] of Object.entries(values)) {
    if (target[k] === undefined) target[k] = v;
    names.push(k);
  }
  return names;
}
