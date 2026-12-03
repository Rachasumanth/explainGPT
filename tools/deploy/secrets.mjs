// `npm run deploy:secrets`: copies provider keys and the Unsplash keys from .env.local into the Secrets Manager secret.
// The JSON goes to Secrets Manager through the SDK. It is never printed, never written to a file and never an argument.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { REGION, SECRET_ID, readDotenv, repoRoot } from './lib.mjs';

// Same names as SECRET_KEYS in backend/src/lib/env.ts (a test keeps them equal). ELEVENLABS_API_KEY is for the promo video only.
export const SECRET_KEYS = [
  'GOOGLE_AI_KEYS', 'GROQ_API_KEYS', 'OPENROUTER_API_KEYS', 'COHERE_API_KEYS', 'MISTRAL_API_KEYS',
  'NVIDIA_NIM_API_KEYS', 'CLOUDFLARE_API_TOKENS', 'CLOUDFLARE_ACCOUNT_ID', 'PROVIDER_ORDER',
  'GOOGLE_AI_MODEL', 'GROQ_MODEL', 'OPENROUTER_MODEL', 'COHERE_MODEL', 'MISTRAL_MODEL',
  'NVIDIA_NIM_MODEL', 'CLOUDFLARE_MODEL', 'AGENT_MODELS', 'UNSPLASH_ACCESS_KEYS',
];

const PROVIDER_LISTS = SECRET_KEYS.filter((k) => /_(KEYS|TOKENS)$/.test(k) && k !== 'UNSPLASH_ACCESS_KEYS');

/** Picks the allowed names that have a value. Returns the JSON text and a report with names and counts only. */
export function buildSecret(env) {
  const secret = {};
  const report = [];
  for (const name of SECRET_KEYS) {
    const value = (env[name] ?? '').trim();
    if (!value) continue;
    secret[name] = value;
    const count = name.endsWith('_KEYS') || name.endsWith('_TOKENS') ? value.split(',').filter((v) => v.trim()).length : 1;
    report.push({ name, count });
  }
  return { json: JSON.stringify(secret), report };
}

// The SDK, not the CLI: the CLI cannot open file:///dev/stdin when node hands it a socket (ENXIO, seen on the first
// real deploy), and the value must never be an argument. The SDK picks up AWS_PROFILE the same way the CLI does.
export function putCommandInput(json) {
  return { SecretId: SECRET_ID, SecretString: json };
}

async function putSecret(json) {
  const { SecretsManagerClient, PutSecretValueCommand } = await import('@aws-sdk/client-secrets-manager');
  await new SecretsManagerClient({ region: REGION }).send(new PutSecretValueCommand(putCommandInput(json)));
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const at = process.argv.indexOf('--from');
  const file = at > 0 ? process.argv[at + 1] : join(repoRoot, '.env.local');
  if (!existsSync(file)) throw new Error(`${file} not found`);
  const { json, report } = buildSecret(readDotenv(file));
  if (!report.length) throw new Error(`${file} has none of the provider or Unsplash keys`);
  if (!report.some((r) => PROVIDER_LISTS.includes(r.name))) {
    console.warn('warning: no AI provider key found. Lessons will use the built-in templates.');
  }
  for (const r of report) console.log(`${r.name}: ${r.count > 1 ? `${r.count} values` : 'set'}`);
  if (dryRun) return console.log(`[dry run] would write ${report.length} entries to ${SECRET_ID}`);
  await putSecret(json);
  console.log(`wrote ${report.length} entries to ${SECRET_ID}. Running Lambdas read it again on their next cold start.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    // Name and message only: SDK errors never carry the secret value.
    console.error(`${e?.name ?? 'Error'}: ${e?.message ?? e}`);
    process.exit(1);
  });
}
