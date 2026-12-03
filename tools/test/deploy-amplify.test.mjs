import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  BASE_EXTENSIONS, UNHASHED_DIRS, checkApp, configureApp, contentSecurityPolicy, createDeploymentArgs, customHeadersYaml, distExtensions, dryIo, ensureBranch,
  formatCommand, getAppArgs, headerRules, parseDeployment, publish, putZip, rewriteRules, startDeploymentArgs, updateAppArgs, waitForJob,
} from '../deploy/amplify.mjs';
import { repoRoot, parseDotenv } from '../deploy/lib.mjs';
import { amplifySiteOrigin, cdkContextArgs, parseOptions } from '../deploy/options.mjs';
import { cacheMaxAge, corsProblems, headerProblems, resolveApiBase } from '../deploy/smoke.mjs';
import { CACHE } from '../deploy/upload.mjs';
import { envFromOutputs } from '../deploy/write-env.mjs';
import { crc32, zipDirectory } from '../deploy/zip.mjs';
import { contentSecurityPolicy as infraCsp } from '../../infra/lib/csp.ts';

const APP = 'd2xkym054aq3dw';
const SITE = `https://main.${APP}.amplifyapp.com`;
const API = 'https://abc123xyz0.execute-api.us-east-1.amazonaws.com';

function tmp() {
  return mkdtempSync(join(tmpdir(), 'amplify-test-'));
}
function touch(root, rel, text = 'x') {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
}

describe('command line', () => {
  it('keeps CloudFront as the default and passes no cdk context', () => {
    const o = parseOptions(['--approve']);
    expect(o).toMatchObject({ hosting: 'cloudfront', approve: true, dryRun: false });
    expect(cdkContextArgs(o)).toEqual([]);
  });

  it('derives the branch origin from the app id and hands it to cdk', () => {
    const o = parseOptions(['--hosting', 'amplify', '--amplify-app', APP, '--approve']);
    expect(o).toMatchObject({ hosting: 'amplify', appId: APP, branch: 'main', siteOrigin: SITE, approve: true });
    expect(cdkContextArgs(o)).toEqual(['-c', 'hosting=amplify', '-c', `siteOrigin=${SITE}`]);
    expect(amplifySiteOrigin(APP, 'beta')).toBe(`https://beta.${APP}.amplifyapp.com`);
  });

  it('takes another branch or a custom origin', () => {
    expect(parseOptions(['--hosting', 'amplify', '--amplify-app', APP, '--branch', 'beta']).siteOrigin).toBe(`https://beta.${APP}.amplifyapp.com`);
    expect(parseOptions(['--hosting', 'amplify', '--amplify-app', APP, '--site-origin', 'https://learn.example.com']).siteOrigin).toBe('https://learn.example.com');
  });

  it.each([
    [['--hosting', 'amplify'], /--amplify-app/],
    [['--hosting', 'amplify', '--amplify-app', 'explaingpt'], /app id/],
    [['--hosting', 'amplify', '--amplify-app', APP, '--branch', 'Feature/x'], /branch/],
    [['--hosting', 'amplify', '--amplify-app', APP, '--site-origin', `${SITE}/`], /origin/],
    [['--hosting', 'amplify', '--amplify-app', APP, '--site-origin', 'http://x.example.com'], /origin/],
    [['--hosting', 'amplfy'], /cloudfront or amplify/],
    [['--amplify-app', APP], /only applies/],
    [['--branch', 'main'], /only applies/],
    [['--hosting'], /needs a value/],
    [['--hosting', 'amplify', '--amplify-app'], /needs a value/],
    [['--approv'], /unknown option/],
  ])('refuses %j', (argv, message) => {
    expect(() => parseOptions(argv)).toThrow(message);
  });
});

describe('custom headers', () => {
  const rules = headerRules({ region: 'us-east-1', apiOrigin: API });
  const all = rules.find((r) => r.pattern === '**/*');
  const header = (rule, key) => rule.headers.find((h) => h.key === key)?.value;

  it('builds the same Content-Security-Policy as the CloudFront stack, plus the API origin', () => {
    expect(contentSecurityPolicy('us-east-1', API)).toBe(infraCsp('us-east-1', API));
    const csp = header(all, 'Content-Security-Policy');
    expect(csp).toMatch(new RegExp(`connect-src [^;]*${API.replace(/\./g, '\\.')}`));
    // Every https host in the policy: the API is the only addition to what the CloudFront policy allows.
    const hosts = [...csp.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1]).sort();
    expect(hosts).toEqual(['abc123xyz0.execute-api.us-east-1.amazonaws.com', 'cognito-identity.us-east-1.amazonaws.com', 'cognito-idp.us-east-1.amazonaws.com', 'images.unsplash.com', 'upload.wikimedia.org']);
    expect(csp).toContain("frame-ancestors 'none'");
    const script = csp.match(/script-src ([^;]*)/)[1];
    expect(script).not.toMatch(/'unsafe-inline'|'unsafe-eval'|https?:|\*/);
    expect(csp).not.toContain('*');
  });

  it('sets HSTS, nosniff, referrer policy and framing headers on every path', () => {
    expect(header(all, 'Strict-Transport-Security')).toMatch(/^max-age=31536000/);
    expect(header(all, 'X-Content-Type-Options')).toBe('nosniff');
    expect(header(all, 'Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(header(all, 'X-Frame-Options')).toBe('DENY');
    expect(header(all, 'Permissions-Policy')).toContain('microphone=(self)');
  });

  it('uses the cache rules of the bucket upload, in patterns that do not overlap', () => {
    const cache = Object.fromEntries(rules.filter((r) => r.headers.some((h) => h.key === 'Cache-Control')).map((r) => [r.pattern, header(r, 'Cache-Control')]));
    expect(cache['/index.html']).toBe(CACHE.index);
    expect(cache['/assets/**']).toBe(CACHE.hashed);
    for (const d of UNHASHED_DIRS) expect(cache[`/${d}/**`]).toBe(CACHE.files);
    // Only the catch-all carries the other headers, so no key is set by two rules.
    expect(all.headers.some((h) => h.key === 'Cache-Control')).toBe(false);
    const dirs = Object.keys(cache).filter((p) => p.endsWith('/**')).map((p) => p.split('/')[1]);
    expect(new Set(dirs).size).toBe(dirs.length);
  });

  it('lists every directory of web/public as unhashed, so none falls back to the default cache', () => {
    const dirs = readdirSync(join(repoRoot, 'web', 'public'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
    expect([...UNHASHED_DIRS].sort()).toEqual(dirs);
  });

  it('passes the smoke test header rules', () => {
    const page = new Headers([...all.headers.map((h) => [h.key, h.value]), ['cache-control', rules.find((r) => r.pattern === '/index.html').headers[0].value]]);
    const asset = new Headers({ 'cache-control': CACHE.hashed });
    expect(headerProblems(page, asset)).toEqual([]);
    expect(cacheMaxAge(CACHE.index)).toBe(60);
  });

  it('writes YAML where every value is one quoted scalar', () => {
    const yaml = customHeadersYaml(rules);
    expect(yaml.startsWith('customHeaders:\n  - pattern: "**/*"\n    headers:\n')).toBe(true);
    for (const line of yaml.split('\n').filter((l) => /^\s+(- )?(key|value|pattern):/.test(l))) expect(line).toMatch(/: ".*"$/);
  });

  it('is YAML that a parser reads back as the same rules', async () => {
    const yaml = await import('js-yaml').catch(() => undefined);
    if (!yaml) return; // a transitive dependency of the toolchain, so skip rather than fail when it is not hoisted
    expect(yaml.load(customHeadersYaml(rules))).toEqual({ customHeaders: rules });
  });
});

describe('rewrite rule', () => {
  const rule = rewriteRules([])[0];
  // Amplify writes a regex as </.../>. The same source in JavaScript has the same meaning for these patterns.
  const re = new RegExp(rule.source.slice(1, -1).replace(/^\/|\/$/g, ''));
  const rewritten = (path) => re.test(path);

  it('sends the page and unknown routes to index.html with status 200', () => {
    expect(rule).toMatchObject({ target: '/index.html', status: '200' });
    for (const p of ['/', '/lesson/water-cycle', '/index', '/about.php']) expect(rewritten(p), p).toBe(true);
  });

  it('leaves every file type the app loads alone', () => {
    for (const p of ['/assets/index-abc123.js', '/assets/index-abc123.css', '/models/teacher.glb', '/models/equipment/catalog.json', '/env/room.hdr', '/anim/body_01.json', '/assets/inter-latin.woff2', '/favicon.ico']) {
      expect(rewritten(p), p).toBe(false);
    }
  });

  it('knows every extension in web/public and in the last build, so no asset comes back as HTML', () => {
    const exts = (root) => (existsSync(root) ? distExtensions(root) : []);
    const used = [...new Set([...exts(join(repoRoot, 'web', 'public')), ...exts(join(repoRoot, 'web', 'dist'))])].filter((e) => e !== 'html');
    expect(used.length).toBeGreaterThan(2);
    for (const e of used) expect(re.test(`/x/file.${e}`), e).toBe(false);
    for (const e of ['glb', 'hdr', 'woff2', 'json', 'wasm']) expect(BASE_EXTENSIONS).toContain(e);
  });

  it('adds an extension that only the build has, and ignores odd ones', () => {
    const r = rewriteRules(['Foo', 'a.b', '', 'html', "x'y"])[0].source;
    expect(r).toContain('|foo|');
    expect(r).not.toMatch(/a\.b|html|x'y/);
  });
});

describe('aws arguments', () => {
  it('pass the app id, branch and job id as separate arguments, and no secret', () => {
    expect(startDeploymentArgs(APP, 'main', '7')).toEqual(expect.arrayContaining(['--app-id', APP, '--branch-name', 'main', '--job-id', '7']));
    expect(createDeploymentArgs(APP, 'main').slice(0, 2)).toEqual(['amplify', 'create-deployment']);
    const args = updateAppArgs(APP, 'customHeaders:\n', [{ source: 's', target: '/index.html', status: '200' }]);
    expect(args[args.indexOf('--custom-headers') + 1]).toBe('customHeaders:\n');
    expect(JSON.parse(args[args.indexOf('--custom-rules') + 1])).toEqual([{ source: 's', target: '/index.html', status: '200' }]);
    for (const a of [args, getAppArgs(APP)]) expect(a).toContain('--no-cli-pager');
  });

  it('formats a command a POSIX shell reads back to the same arguments', () => {
    const tricky = `it's "quoted"\n$HOME \\ and ; more`;
    const out = spawnSync('bash', ['-c', formatCommand('printf', ['%s|', tricky, 'plain'])], { encoding: 'utf8' });
    expect(out.stdout).toBe(`${tricky}|plain|`);
  });
});

describe('app and deployment answers', () => {
  it('accepts an app without a repository and with the default domain', () => {
    expect(checkApp({ name: 'explaingpt', defaultDomain: `${APP}.amplifyapp.com`, repository: '' }, APP).name).toBe('explaingpt');
    expect(checkApp({ name: 'explaingpt', defaultDomain: `${APP}.amplifyapp.com`, repository: null }, APP).name).toBe('explaingpt');
  });

  it('refuses a Git connected app and an unexpected domain, with a way out', () => {
    expect(() => checkApp({ name: 'x', defaultDomain: `${APP}.amplifyapp.com`, repository: 'https://github.com/a/b' }, APP)).toThrow(/Git repository/);
    expect(() => checkApp({ name: 'x', defaultDomain: 'other.amplifyapp.com', repository: '' }, APP)).toThrow(/--site-origin/);
    expect(() => checkApp({ nope: 1 }, APP)).toThrow();
  });

  it('needs a job id and an https upload URL', () => {
    expect(parseDeployment({ jobId: '12', zipUploadUrl: 'https://s3.example/put?sig=1', fileUploadUrls: {} }).jobId).toBe('12');
    for (const bad of [{}, { jobId: '1' }, { jobId: 'x', zipUploadUrl: 'https://a.example' }, { jobId: '1', zipUploadUrl: 'http://a.example' }]) {
      expect(() => parseDeployment(bad)).toThrow(/create-deployment/);
    }
  });
});

describe('waiting for the job', () => {
  const run = (statuses, opts = {}) => {
    const seen = [];
    let t = 0;
    const list = [...statuses];
    return waitForJob(async () => list.shift() ?? 'RUNNING', { intervalMs: 10, timeoutMs: 100, sleep: async () => void (t += 10), now: () => t, log: (s) => seen.push(s), ...opts }).then((r) => ({ r, seen }));
  };

  it('returns on SUCCEED and logs each change once', async () => {
    const { r, seen } = await run(['PENDING', 'PENDING', 'RUNNING\n', 'SUCCEED\n']);
    expect(r).toBe('SUCCEED');
    expect(seen).toEqual(['PENDING', 'RUNNING', 'SUCCEED']);
  });

  it('fails on FAILED and CANCELLED', async () => {
    await expect(run(['RUNNING', 'FAILED'])).rejects.toThrow(/FAILED/);
    await expect(run(['CANCELLED'])).rejects.toThrow(/CANCELLED/);
  });

  it('gives up after the timeout instead of waiting for ever', async () => {
    await expect(run([])).rejects.toThrow(/still RUNNING/);
  });
});

describe('upload to the one-time URL', () => {
  const URL_WITH_SECRET = 'https://s3.example/bucket/key?X-Amz-Signature=topsecretsignature';
  const noWait = async () => undefined;

  it('retries a server error and then succeeds', async () => {
    const answers = [500, 503, 200];
    const calls = [];
    await putZip(URL_WITH_SECRET, Buffer.from('zip'), { sleep: noWait, fetchFn: async (u, init) => (calls.push([u, init.method]), new Response('', { status: answers.shift() })) });
    expect(calls).toHaveLength(3);
    expect(calls[0]).toEqual([URL_WITH_SECRET, 'PUT']);
  });

  it('does not retry a rejected upload, and never puts the URL in the error', async () => {
    let n = 0;
    const err = await putZip(URL_WITH_SECRET, Buffer.from('zip'), { sleep: noWait, fetchFn: async () => (n++, new Response('', { status: 403 })) }).catch((e) => e);
    expect(n).toBe(1);
    expect(err.message).toMatch(/HTTP 403/);
    expect(err.message).not.toContain('topsecret');
    const net = await putZip(URL_WITH_SECRET, Buffer.from('zip'), { sleep: noWait, attempts: 2, fetchFn: async () => Promise.reject(new TypeError(`fetch failed ${URL_WITH_SECRET}`)) }).catch((e) => e);
    expect(net.message).not.toContain('topsecret');
  });
});

describe('publish', () => {
  function fakeIo({ branches = ['main'], statuses = ['PENDING', 'SUCCEED'] } = {}) {
    const calls = [];
    const logs = [];
    const io = {
      aws: (args) => void calls.push(args.slice(0, 2).join(' ')),
      awsJson: (args) => {
        calls.push(args.slice(0, 2).join(' '));
        if (args[1] === 'list-branches') return branches;
        if (args[1] === 'create-deployment') return { jobId: '42', zipUploadUrl: 'https://s3.example/put?X-Amz-Signature=topsecretsignature', fileUploadUrls: {} };
        throw new Error(`unexpected ${args[1]}`);
      },
      awsText: (args) => (calls.push(args.slice(0, 2).join(' ')), statuses.shift() ?? 'SUCCEED'),
      log: (l) => logs.push(l),
    };
    return { io, calls, logs };
  }
  const site = () => {
    const dist = tmp();
    touch(dist, 'index.html', '<html></html>');
    touch(dist, 'assets/index-abc.js', 'console.log(1)');
    return dist;
  };
  const opts = { intervalMs: 1, timeoutMs: 5000, sleep: async () => undefined };

  it('runs list, create-deployment, upload, start-deployment and polls, in that order', async () => {
    const { io, calls, logs } = fakeIo();
    const uploads = [];
    const dist = site();
    await publish({ appId: APP, branch: 'main', dist, zipPath: join(tmp(), 'site.zip'), io, waitOptions: opts, fetchFn: async (u, init) => (uploads.push([u, init.body.length]), new Response('', { status: 200 })) });
    expect(calls).toEqual(['amplify list-branches', 'amplify create-deployment', 'amplify start-deployment', 'amplify get-job', 'amplify get-job']);
    expect(uploads).toHaveLength(1);
    expect(uploads[0][1]).toBeGreaterThan(50);
    expect(logs.join('\n')).not.toContain('topsecret');
    expect(logs.at(-1)).toMatch(/succeeded/);
  });

  it('creates the branch when it is missing and not otherwise', async () => {
    const missing = fakeIo({ branches: ['dev'] });
    await publish({ appId: APP, branch: 'main', dist: site(), zipPath: join(tmp(), 'a.zip'), io: missing.io, waitOptions: opts, fetchFn: async () => new Response('', { status: 200 }) });
    expect(missing.calls.slice(0, 3)).toEqual(['amplify list-branches', 'amplify create-branch', 'amplify create-deployment']);
    const present = fakeIo({ branches: ['dev', 'main'] });
    await publish({ appId: APP, branch: 'main', dist: site(), zipPath: join(tmp(), 'b.zip'), io: present.io, waitOptions: opts, fetchFn: async () => new Response('', { status: 200 }) });
    expect(present.calls).not.toContain('amplify create-branch');
  });

  it('stops before it uploads when there is no build, and when the upload or the job fails', async () => {
    const none = fakeIo();
    await expect(publish({ appId: APP, branch: 'main', dist: tmp(), zipPath: join(tmp(), 'c.zip'), io: none.io })).rejects.toThrow(/no index.html/);
    expect(none.calls).not.toContain('amplify create-deployment');

    const bad = fakeIo();
    await expect(publish({ appId: APP, branch: 'main', dist: site(), zipPath: join(tmp(), 'd.zip'), io: bad.io, fetchFn: async () => new Response('', { status: 403 }) })).rejects.toThrow(/uploading the zip/);
    expect(bad.calls).not.toContain('amplify start-deployment');

    const failing = fakeIo({ statuses: ['RUNNING', 'FAILED'] });
    await expect(publish({ appId: APP, branch: 'main', dist: site(), zipPath: join(tmp(), 'e.zip'), io: failing.io, waitOptions: opts, fetchFn: async () => new Response('', { status: 200 }) })).rejects.toThrow(/FAILED/);
  });

  it('rejects a branch list in an unexpected shape instead of creating a branch', () => {
    const { io, calls } = fakeIo({ branches: { oops: 1 } });
    expect(() => ensureBranch({ appId: APP, branch: 'main', io })).toThrow(/unexpected shape/);
    expect(calls).toEqual(['amplify list-branches']);
  });

  it('prints every command in a dry run and runs none', async () => {
    const lines = [];
    const io = dryIo((l) => lines.push(l));
    await publish({ appId: APP, branch: 'main', dist: '/nope', zipPath: '/nope.zip', io, dry: true });
    configureApp({ appId: APP, region: 'us-east-1', apiOrigin: 'https://<api id>.execute-api.us-east-1.amazonaws.com', extensions: [], io });
    const text = lines.join('\n');
    for (const sub of ['list-branches', 'create-branch', 'create-deployment', 'start-deployment', 'get-job', 'update-app']) expect(text).toContain(`aws amplify ${sub}`);
    expect(text).toContain('PUT <zipUploadUrl');
    expect(text).toContain('--custom-headers');
    expect(text).toContain('--custom-rules');
  });
});

describe('zip writer', () => {
  // A reader written from the format, so the test does not trust the writer's own idea of a zip file.
  function readZip(file) {
    const buf = readFileSync(file);
    const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    const count = buf.readUInt16LE(eocd + 10);
    let p = buf.readUInt32LE(eocd + 16);
    const out = {};
    for (let i = 0; i < count; i++) {
      expect(buf.readUInt32LE(p)).toBe(0x02014b50);
      const method = buf.readUInt16LE(p + 10);
      const crc = buf.readUInt32LE(p + 16);
      const size = buf.readUInt32LE(p + 20);
      const rawSize = buf.readUInt32LE(p + 24);
      const nameLen = buf.readUInt16LE(p + 28);
      const local = buf.readUInt32LE(p + 42);
      const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
      const dataStart = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const raw = buf.subarray(dataStart, dataStart + size);
      const data = method === 8 ? inflateRawSync(raw) : raw;
      expect(data.length).toBe(rawSize);
      expect(crc32(data)).toBe(crc);
      out[name] = data;
      p += 46 + nameLen;
    }
    return out;
  }

  it('matches the standard CRC-32', () => {
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
  });

  it('stores every file under its relative name with the right content, index.html at the root', () => {
    const dir = tmp();
    const noise = Buffer.from(Array.from({ length: 4096 }, (_, i) => (i * 2654435761) >>> 24));
    touch(dir, 'index.html', '<!doctype html>'.repeat(50));
    touch(dir, 'assets/app-1a2b.js', 'const a = 1;\n'.repeat(200));
    touch(dir, 'models/éclair.glb', '');
    writeFileSync(join(dir, 'models', 'noise.bin'), noise);
    const out = join(tmp(), 'site.zip');
    const r = zipDirectory(dir, out);
    expect(r.files).toBe(4);
    const entries = readZip(out);
    expect(Object.keys(entries).sort()).toEqual(['assets/app-1a2b.js', 'index.html', 'models/noise.bin', 'models/éclair.glb']);
    expect(entries['index.html'].toString()).toBe('<!doctype html>'.repeat(50));
    expect(entries['models/noise.bin'].equals(noise)).toBe(true);
    expect(entries['models/éclair.glb'].length).toBe(0);
    expect(r.bytes).toBe(readFileSync(out).length);
  });

  it('is read by unzip when it is installed', () => {
    if (spawnSync('unzip', ['-v'], { stdio: 'ignore' }).status !== 0) return;
    const dir = tmp();
    touch(dir, 'index.html', 'hello');
    touch(dir, 'assets/a.js', 'x'.repeat(5000));
    const out = join(tmp(), 'site.zip');
    zipDirectory(dir, out);
    const t = spawnSync('unzip', ['-t', out], { encoding: 'utf8' });
    expect(t.status).toBe(0);
    expect(t.stdout).toMatch(/No errors detected/);
    expect(spawnSync('unzip', ['-p', out, 'index.html'], { encoding: 'utf8' }).stdout).toBe('hello');
  });
});

describe('web env for amplify', () => {
  const outputs = {
    HostingMode: 'amplify',
    SiteUrl: SITE,
    ApiUrl: API,
    ApiHost: 'abc123xyz0.execute-api.us-east-1.amazonaws.com',
    Region: 'us-east-1',
    IdentityPoolId: 'us-east-1:11111111-2222-3333-4444-555555555555',
    UserPoolClientId: '1abc2defghijklmnopqrstuvwx',
  };

  it('points the browser at the API Gateway URL and signs for the host it calls', () => {
    expect(parseDotenv(envFromOutputs(outputs))).toEqual({
      VITE_API_URL: API,
      VITE_AWS_REGION: 'us-east-1',
      VITE_IDENTITY_POOL_ID: outputs.IdentityPoolId,
      VITE_USER_POOL_CLIENT_ID: outputs.UserPoolClientId,
    });
  });

  it('keeps the CloudFront mapping when the mode is cloudfront or absent', () => {
    const cf = { ...outputs, HostingMode: 'cloudfront', SiteUrl: 'https://d111111abcdef8.cloudfront.net' };
    for (const o of [cf, { ...cf, HostingMode: undefined }]) {
      const env = parseDotenv(envFromOutputs(o));
      expect(env.VITE_API_URL).toBe('https://d111111abcdef8.cloudfront.net');
      expect(env.VITE_API_SIGN_HOST).toBe(outputs.ApiHost);
    }
  });

  it('refuses a missing or foreign API URL and an unknown mode', () => {
    expect(() => envFromOutputs({ ...outputs, ApiUrl: undefined })).toThrow(/ApiUrl/);
    expect(() => envFromOutputs({ ...outputs, ApiUrl: 'https://evil.example' })).toThrow(/ApiUrl/);
    expect(() => envFromOutputs({ ...outputs, HostingMode: 'netlify' })).toThrow(/HostingMode/);
  });
});

describe('deploy.mjs dry run for amplify', () => {
  it('shows every command and never starts aws', () => {
    // A fake `aws` first on the PATH leaves a marker file if anything runs it.
    const bin = tmp();
    const marker = join(bin, 'aws-was-called');
    writeFileSync(join(bin, 'aws'), `#!/bin/sh\ntouch ${marker}\nexit 1\n`);
    chmodSync(join(bin, 'aws'), 0o755);
    const r = spawnSync('node', [join(repoRoot, 'tools/deploy/deploy.mjs'), '--dry-run', '--hosting', 'amplify', '--amplify-app', APP, '--approve'], {
      encoding: 'utf8',
      env: { ...process.env, AWS_PROFILE: 'test-profile', PATH: `${bin}:${process.env.PATH}` },
    });
    expect(r.status).toBe(0);
    expect(existsSync(marker)).toBe(false);
    const out = r.stdout;
    for (const needle of [
      'aws amplify get-app', '-c hosting=amplify', `-c siteOrigin=${SITE}`, '--require-approval never', 'npm run build -w web',
      'aws amplify update-app', 'aws amplify list-branches', 'aws amplify create-branch', 'aws amplify create-deployment', 'aws amplify start-deployment', 'aws amplify get-job',
    ]) expect(out).toContain(needle);
    expect(out).not.toContain('cloudfront create-invalidation');
    expect(out).not.toContain('s3 sync');
  });

  it('stops on a bad command line before it does anything', () => {
    const r = spawnSync('node', [join(repoRoot, 'tools/deploy/deploy.mjs'), '--dry-run', '--hosting', 'amplify'], { encoding: 'utf8', env: { ...process.env, AWS_PROFILE: 'p' } });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('--amplify-app');
  });
});

describe('smoke test on the Amplify site', () => {
  const reply = (status, headers) => ({ status, headers: new Headers(headers) });
  const good = {
    site: SITE,
    preflight: reply(204, {
      'access-control-allow-origin': SITE,
      'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
      'access-control-allow-headers': 'content-type,authorization,x-amz-date,x-amz-security-token,x-amz-content-sha256',
    }),
    actual: reply(200, { 'access-control-allow-origin': SITE, 'access-control-expose-headers': 'x-word-times,x-audio-ms,x-preset,retry-after' }),
    foreign: reply(204, {}),
  };

  it('calls the API Gateway URL from the env file, and the site itself otherwise', () => {
    expect(resolveApiBase({ siteUrl: SITE, envUrl: `${API}/` })).toBe(API);
    expect(resolveApiBase({ siteUrl: 'https://d1.cloudfront.net', envUrl: 'https://d1.cloudfront.net' })).toBe('https://d1.cloudfront.net');
    expect(resolveApiBase({ siteUrl: 'https://d1.cloudfront.net', envUrl: undefined })).toBe('https://d1.cloudfront.net');
    expect(resolveApiBase({ siteUrl: 'http://127.0.0.1:5199', envUrl: 'https://evil.example' })).toBe('http://127.0.0.1:5199');
    expect(resolveApiBase({ siteUrl: SITE, envUrl: undefined, api: `${API}/prod` })).toBe(API);
    expect(() => resolveApiBase({ siteUrl: SITE, api: 'http://abc.example' })).toThrow(/https/);
  });

  it('accepts the CORS answers the stack is configured to give', () => {
    expect(corsProblems(good)).toEqual([]);
  });

  it('names what is missing', () => {
    const bad = (patch) => corsProblems({ ...good, ...patch });
    expect(bad({ preflight: reply(403, {}) }).join()).toMatch(/HTTP 403/);
    expect(bad({ preflight: reply(204, { ...Object.fromEntries(good.preflight.headers), 'access-control-allow-origin': 'https://other.example' }) }).join()).toMatch(/site origin/);
    expect(bad({ preflight: reply(204, { ...Object.fromEntries(good.preflight.headers), 'access-control-allow-headers': 'content-type' }) }).join()).toMatch(/authorization header/);
    expect(bad({ preflight: reply(204, { ...Object.fromEntries(good.preflight.headers), 'access-control-allow-methods': 'GET' }) }).join()).toMatch(/POST/);
    expect(bad({ actual: reply(200, {}) }).join()).toMatch(/Access-Control-Allow-Origin/);
    expect(bad({ actual: reply(200, { 'access-control-allow-origin': SITE }) }).join()).toMatch(/x-word-times/);
  });

  it('fails an API that lets other origins in', () => {
    expect(corsProblems({ ...good, foreign: reply(204, { 'access-control-allow-origin': 'https://not-the-site.example' }) }).join()).toMatch(/another origin/);
    expect(corsProblems({ ...good, foreign: reply(204, { 'access-control-allow-origin': '*' }) }).join()).toMatch(/any origin|another origin/);
  });

  it('wants the API origin in connect-src of the page policy', () => {
    const rules = headerRules({ region: 'us-east-1', apiOrigin: API });
    const withCsp = (apiOrigin) => new Headers([...rules[0].headers.map((h) => [h.key, h.value]), ['cache-control', 'public,max-age=60']].map(([k, v]) => [k, v]).filter(([k]) => k !== 'Content-Security-Policy').concat([['content-security-policy', contentSecurityPolicy('us-east-1', apiOrigin)]]));
    const asset = new Headers({ 'cache-control': CACHE.hashed });
    expect(headerProblems(withCsp(API), asset, { apiOrigin: API })).toEqual([]);
    expect(headerProblems(withCsp('https://other.execute-api.us-east-1.amazonaws.com'), asset, { apiOrigin: API }).join()).toMatch(/connect-src does not allow/);
  });
});
