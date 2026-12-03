import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { repoRoot } from '../lib/paths.mjs';

export { repoRoot };
export const REGION = 'us-east-1';
export const STACK = 'ExplainGptStack';
export const SECRET_ID = 'explaingpt/providers';

/** Runs a program with an argument list, never through a shell, so nothing in an argument is interpreted. */
export function run(cmd, args, { cwd = repoRoot, env, input, quiet = false } = {}) {
  const r = spawnSync(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    input,
    // With `input` the child reads stdin from us. Output is never captured, so a failing command cannot echo into our own logs by accident.
    stdio: [input === undefined ? 'inherit' : 'pipe', quiet ? 'ignore' : 'inherit', 'inherit'],
  });
  if (r.error) throw new Error(`${cmd} could not start: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 3).join(' ')} exited with ${r.status}`);
}

/** Same as `run` but returns stdout. For commands whose output is a public identifier or a version number. */
export function capture(cmd, args, { cwd = repoRoot, env } = {}) {
  const r = spawnSync(cmd, args, { cwd, env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  if (r.error) throw new Error(`${cmd} could not start: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 3).join(' ')} exited with ${r.status}`);
  return r.stdout;
}

/** Same rules as backend/src/lib/dotenv.ts, duplicated because these are plain node scripts. */
export function parseDotenv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trimStart().startsWith('#')) continue;
    let value = m[2];
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.endsWith(quote) && value.length >= 2) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, '');
    out[m[1]] = value;
  }
  return out;
}

export function readDotenv(path) {
  return parseDotenv(readFileSync(path, 'utf8'));
}

/** The AWS environment for child processes. The profile comes from the caller, the region is fixed by PR-1. */
export function awsEnv(env = process.env) {
  if (!env.AWS_PROFILE && !env.AWS_ACCESS_KEY_ID) {
    throw new Error('Set AWS_PROFILE to the profile that should deploy, for example: AWS_PROFILE=explaingpt npm run deploy');
  }
  return { AWS_REGION: REGION, AWS_DEFAULT_REGION: REGION };
}
