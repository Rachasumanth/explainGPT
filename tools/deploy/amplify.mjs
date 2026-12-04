// Publishing the web build to Amplify Hosting (docs/deploy.md). Amplify has no S3 bucket or CloudFront distribution of
// ours behind it, so what the CloudFront stack does with a response headers policy and cache behaviors is done here
// with the app's custom headers and rewrite rules, and the files go up as one zip (manual deployment).
// Everything goes through the aws CLI with argument lists. The upload URL Amplify returns is a bearer credential: it is
// held in memory and never printed.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { z } from 'zod';
import { REGION, capture, run } from './lib.mjs';
import { zipDirectory } from './zip.mjs';

// Same values as upload.mjs, which sets them as object metadata for the bucket.
const CACHE = { hashed: 'public,max-age=31536000,immutable', index: 'public,max-age=60', files: 'public,max-age=86400' };
// Directories of web/public. A test keeps this list equal to the real one. Anything in them keeps its name between builds.
export const UNHASHED_DIRS = ['anim', 'env', 'icons', 'models'];

// Keep equal to infra/lib/csp.ts (a test compares them). `apiOrigin` joins connect-src because the browser calls API
// Gateway across origins here, and 'self' would only be the Amplify site.
export function contentSecurityPolicy(region, apiOrigin) {
  return [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://upload.wikimedia.org",
    "font-src 'self'",
    "media-src 'self' blob:",
    `connect-src 'self' data: blob: ${apiOrigin} https://cognito-identity.${region}.amazonaws.com https://cognito-idp.${region}.amazonaws.com`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/**
 * Header rules in the shape of Amplify's `customHeaders`. Cache-Control patterns do not overlap, because Amplify does
 * not document which rule wins when two match the same key. The smoke test reads the headers back to prove they landed.
 */
export function headerRules({ region, apiOrigin }) {
  const h = (key, value) => ({ key, value });
  return [
    {
      pattern: '**/*',
      headers: [
        h('Content-Security-Policy', contentSecurityPolicy(region, apiOrigin)),
        h('Strict-Transport-Security', 'max-age=31536000; includeSubDomains'),
        h('X-Content-Type-Options', 'nosniff'),
        h('Referrer-Policy', 'strict-origin-when-cross-origin'),
        h('X-Frame-Options', 'DENY'),
        // The mic button uses speech recognition. Nothing else needs a sensor.
        h('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)'),
      ],
    },
    { pattern: '/index.html', headers: [h('Cache-Control', CACHE.index)] },
    { pattern: '/assets/**', headers: [h('Cache-Control', CACHE.hashed)] },
    ...UNHASHED_DIRS.map((d) => ({ pattern: `/${d}/**`, headers: [h('Cache-Control', CACHE.files)] })),
  ];
}

/** Amplify reads `customHeaders` as YAML. JSON strings are valid YAML double-quoted scalars, so no value needs escaping by hand. */
export function customHeadersYaml(rules) {
  const lines = ['customHeaders:'];
  for (const r of rules) {
    lines.push(`  - pattern: ${JSON.stringify(r.pattern)}`, '    headers:');
    for (const { key, value } of r.headers) lines.push(`      - key: ${JSON.stringify(key)}`, `        value: ${JSON.stringify(value)}`);
  }
  return `${lines.join('\n')}\n`;
}

// File types a page may ask for. The rewrite below sends every path whose extension is not listed to index.html, so a
// type that is missing here would come back as HTML with status 200 and break its loader.
export const BASE_EXTENSIONS = [
  'css', 'js', 'mjs', 'json', 'map', 'txt', 'xml', 'webmanifest', 'ico', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'avif',
  'woff', 'woff2', 'ttf', 'otf', 'glb', 'gltf', 'bin', 'hdr', 'ktx2', 'wasm', 'mp3', 'wav', 'ogg', 'mp4', 'webm',
];

export function distExtensions(dist) {
  const found = new Set();
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(dir, e.name));
      else if (e.isFile()) {
        const ext = extname(e.name).slice(1).toLowerCase();
        if (ext) found.add(ext);
      }
    }
  };
  if (existsSync(dist) && statSync(dist).isDirectory()) walk(dist);
  return [...found].sort();
}

/** The SPA rule from the Amplify docs, with the extension list built from the real build plus `BASE_EXTENSIONS`. */
export function rewriteRules(extensions = []) {
  const list = [...new Set([...BASE_EXTENSIONS, ...extensions].map((e) => e.toLowerCase()).filter((e) => /^[a-z0-9]+$/.test(e) && e !== 'html'))].sort();
  return [{ source: `</^[^.]+$|\\.(?!(${list.join('|')})$)([^.]+$)/>`, target: '/index.html', status: '200' }];
}

// ---- aws CLI argument lists --------------------------------------------------------------------------------------

const NO_PAGER = '--no-cli-pager';
const app = (appId) => ['--app-id', appId];
const branchArgs = (appId, branch) => [...app(appId), '--branch-name', branch];

export const getAppArgs = (appId) => ['amplify', 'get-app', ...app(appId), '--query', 'app.{name:name,defaultDomain:defaultDomain,repository:repository}', '--output', 'json', NO_PAGER];
export const listBranchesArgs = (appId) => ['amplify', 'list-branches', ...app(appId), '--query', 'branches[].branchName', '--output', 'json', NO_PAGER];
export const createBranchArgs = (appId, branch) => ['amplify', 'create-branch', ...branchArgs(appId, branch), '--stage', 'PRODUCTION', '--query', 'branch.branchName', '--output', 'text', NO_PAGER];
export const updateAppArgs = (appId, headersYaml, rules) => [
  'amplify', 'update-app', ...app(appId), '--custom-headers', headersYaml, '--custom-rules', JSON.stringify(rules), '--query', 'app.appId', '--output', 'text', NO_PAGER,
];
export const createDeploymentArgs = (appId, branch) => ['amplify', 'create-deployment', ...branchArgs(appId, branch), '--output', 'json', NO_PAGER];
export const startDeploymentArgs = (appId, branch, jobId) => ['amplify', 'start-deployment', ...branchArgs(appId, branch), '--job-id', jobId, '--query', 'jobSummary.status', '--output', 'text', NO_PAGER];
export const getJobArgs = (appId, branch, jobId) => ['amplify', 'get-job', ...branchArgs(appId, branch), '--job-id', jobId, '--query', 'job.summary.status', '--output', 'text', NO_PAGER];

/** A command line that can be pasted into a POSIX shell, for the dry run. */
export function formatCommand(cmd, args) {
  const q = (a) => (/^[A-Za-z0-9_@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`);
  return [cmd, ...args].map(q).join(' ');
}

// ---- answers from the CLI ----------------------------------------------------------------------------------------

const appSchema = z.object({ name: z.string(), defaultDomain: z.string(), repository: z.string().nullish() });
const deploymentSchema = z.object({ jobId: z.string().regex(/^\d+$/), zipUploadUrl: z.string().url().startsWith('https://') });

/** A manual deployment only works on an app with no Git repository, and its default domain is `<app id>.amplifyapp.com`. */
export function checkApp(raw, appId) {
  const a = appSchema.parse(raw);
  if (a.repository) throw new Error(`Amplify app ${a.name} is connected to a Git repository. Manual deployments need an app without one.`);
  if (a.defaultDomain !== `${appId}.amplifyapp.com`) throw new Error(`Amplify app ${appId} has the default domain ${a.defaultDomain}. Pass --site-origin with the site's real origin.`);
  return a;
}

export function parseDeployment(raw) {
  const r = deploymentSchema.safeParse(raw);
  if (!r.success) throw new Error('create-deployment answered without a job id or an upload URL');
  return r.data;
}

const TERMINAL_BAD = new Set(['FAILED', 'CANCELLED']);

/** Polls until the job ends. `getStatus` returns the CLI's status text. */
export async function waitForJob(getStatus, { intervalMs = 5000, timeoutMs = 10 * 60_000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now, log = () => undefined } = {}) {
  const until = now() + timeoutMs;
  let last = '';
  for (;;) {
    const status = (await getStatus()).trim();
    if (status !== last) log(status);
    last = status;
    if (status === 'SUCCEED') return status;
    if (TERMINAL_BAD.has(status)) throw new Error(`the Amplify deployment ended as ${status}. See the job in the Amplify console.`);
    if (now() >= until) throw new Error(`the Amplify deployment is still ${status || 'unknown'} after ${Math.round(timeoutMs / 60_000)} minutes`);
    await sleep(intervalMs);
  }
}

/** PUT the zip to the one-time URL from create-deployment. The URL never appears in a message. */
export async function putZip(url, body, { fetchFn = fetch, attempts = 3, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let last = 'no attempt';
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetchFn(url, { method: 'PUT', body });
      if (res.ok) return;
      last = `HTTP ${res.status}`;
      // A 4xx means the URL or the file is wrong, and asking again will not change that.
      if (res.status < 500) break;
    } catch (e) {
      last = e instanceof Error ? e.name : 'network error';
    }
    if (i < attempts - 1) await sleep(1000 * (i + 1));
  }
  throw new Error(`uploading the zip to Amplify failed (${last})`);
}

// ---- the steps ---------------------------------------------------------------------------------------------------

/**
 * `io` is what the steps call out to, so tests can watch the order: `aws(args)` runs a command and ignores its output,
 * `awsJson(args)` returns parsed output, `log` prints a line.
 */
export function realIo({ env }) {
  return {
    aws: (args) => run('aws', args, { env, quiet: true }),
    awsJson: (args) => JSON.parse(capture('aws', args, { env })),
    awsText: (args) => capture('aws', args, { env }),
    log: (line) => console.log(line),
  };
}

export function dryIo(log = (line) => console.log(line)) {
  const show = (args) => log(`[dry run] ${formatCommand('aws', args)} (region ${REGION})`);
  return {
    aws: show,
    awsJson: (args) => (show(args), undefined),
    awsText: (args) => (show(args), 'PENDING'),
    log,
  };
}

/** Before anything is built: the app exists, is usable for manual deployments, and the credentials reach it. */
export function preflight({ appId, io }) {
  const raw = io.awsJson(getAppArgs(appId));
  if (raw === undefined) return;
  const a = checkApp(raw, appId);
  io.log(`amplify app ${a.name} (${a.defaultDomain})`);
}

export function configureApp({ appId, region, apiOrigin, extensions, io }) {
  const rules = headerRules({ region, apiOrigin });
  const yaml = customHeadersYaml(rules);
  io.aws(updateAppArgs(appId, yaml, rewriteRules(extensions)));
  io.log(`custom headers set: ${rules.length} rules, CSP connect-src allows ${apiOrigin}`);
}

export function ensureBranch({ appId, branch, io, dry }) {
  const branches = io.awsJson(listBranchesArgs(appId));
  if (dry) {
    io.log(`[dry run] only if ${branch} is not in that list:`);
    io.aws(createBranchArgs(appId, branch));
    return;
  }
  if (!Array.isArray(branches) || !branches.every((b) => typeof b === 'string')) throw new Error('list-branches answered in an unexpected shape');
  if (branches.includes(branch)) return;
  io.log(`creating branch ${branch}`);
  io.aws(createBranchArgs(appId, branch));
}

/** Zip, create-deployment, upload, start-deployment, wait. */
export async function publish({ appId, branch, dist, zipPath, io, dry = false, fetchFn, waitOptions }) {
  ensureBranch({ appId, branch, io, dry });

  if (dry) {
    io.log(`[dry run] zip ${dist} to ${zipPath} (index.html at the root of the zip)`);
    io.awsJson(createDeploymentArgs(appId, branch));
    io.log('[dry run] PUT <zipUploadUrl from create-deployment> with the zip as the body (the URL is never printed)');
    io.aws(startDeploymentArgs(appId, branch, '<jobId>'));
    io.log(`[dry run] poll every 5 s, up to 10 min, until the status is SUCCEED:`);
    io.awsText(getJobArgs(appId, branch, '<jobId>'));
    return;
  }

  if (!existsSync(join(dist, 'index.html'))) throw new Error(`${dist} has no index.html. Build the web app first.`);
  mkdirSync(dirname(zipPath), { recursive: true });
  const { files, bytes } = zipDirectory(dist, zipPath);
  io.log(`zipped ${files} files, ${(bytes / 1048576).toFixed(1)} MB`);

  const { jobId, zipUploadUrl } = parseDeployment(io.awsJson(createDeploymentArgs(appId, branch)));
  await putZip(zipUploadUrl, readFileSync(zipPath), { fetchFn });
  io.log(`uploaded, starting job ${jobId}`);
  io.aws(startDeploymentArgs(appId, branch, jobId));
  await waitForJob(async () => io.awsText(getJobArgs(appId, branch, jobId)), { ...waitOptions, log: (s) => io.log(`job ${jobId}: ${s}`) });
  io.log(`job ${jobId} succeeded`);
}
