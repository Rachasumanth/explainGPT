// Turns the stack outputs into web/.env.production (PR-3). Values are public identifiers, not secrets.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STACK, repoRoot } from './lib.mjs';

const REQUIRED = ['SiteUrl', 'ApiHost', 'Region', 'IdentityPoolId', 'UserPoolClientId'];
const API_HOST = /^[a-z0-9]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com$/;

/**
 * `outputs` is the object `cdk deploy --outputs-file` writes for one stack: output name to value.
 *
 * Behind CloudFront (the default) the API URL the browser uses is the CloudFront site, because /api, /guest and /tts are
 * behaviours of the same distribution, and guest requests are signed for the host API Gateway sees. With
 * `HostingMode=amplify` the site is on another origin and the browser calls API Gateway itself, so the API URL is
 * `ApiUrl` and the signature is for the host in the URL, which needs no `VITE_API_SIGN_HOST`.
 */
export function envFromOutputs(outputs) {
  const mode = outputs.HostingMode ?? 'cloudfront';
  if (mode !== 'cloudfront' && mode !== 'amplify') throw new Error(`unknown HostingMode ${JSON.stringify(mode)} in the stack outputs`);
  const required = mode === 'amplify' ? [...REQUIRED, 'ApiUrl'] : REQUIRED;
  const missing = required.filter((k) => typeof outputs[k] !== 'string' || !outputs[k]);
  if (missing.length) throw new Error(`stack outputs are missing ${missing.join(', ')}`);
  for (const k of required) if (/[\r\n]/.test(outputs[k])) throw new Error(`output ${k} has a line break`);
  if (!/^https:\/\/[a-z0-9.-]+$/.test(outputs.SiteUrl)) throw new Error('SiteUrl must be an https origin without a path');
  if (!API_HOST.test(outputs.ApiHost)) throw new Error('ApiHost does not look like an API Gateway host');
  if (mode === 'amplify' && outputs.ApiUrl !== `https://${outputs.ApiHost}`) throw new Error('ApiUrl must be https://<ApiHost>, the API Gateway endpoint');
  return [
    '# Written by tools/deploy/write-env.mjs from the stack outputs. Public identifiers only.',
    `VITE_API_URL=${mode === 'amplify' ? outputs.ApiUrl : outputs.SiteUrl}`,
    // Guest requests go through CloudFront but are signed for the host API Gateway sees (see docs/deploy.md).
    ...(mode === 'amplify' ? [] : [`VITE_API_SIGN_HOST=${outputs.ApiHost}`]),
    `VITE_AWS_REGION=${outputs.Region}`,
    `VITE_IDENTITY_POOL_ID=${outputs.IdentityPoolId}`,
    `VITE_USER_POOL_CLIENT_ID=${outputs.UserPoolClientId}`,
    '',
  ].join('\n');
}

export function outputsFromFile(path, stack = STACK) {
  const all = JSON.parse(readFileSync(path, 'utf8'));
  const outputs = all[stack];
  if (!outputs) throw new Error(`${path} has no outputs for stack ${stack}`);
  return outputs;
}

export function writeEnvProduction(outputsPath, target = join(repoRoot, 'web', '.env.production')) {
  writeFileSync(target, envFromOutputs(outputsFromFile(outputsPath)));
  return target;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const from = process.argv[2];
  if (!from) {
    console.error('usage: node tools/deploy/write-env.mjs <outputs.json> [target]');
    process.exit(2);
  }
  console.log('wrote', writeEnvProduction(from, process.argv[3]));
}
