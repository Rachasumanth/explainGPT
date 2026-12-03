import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRUNE, prune, treeBytes } from '../deploy/build-voice.mjs';
import { awsEnv, parseDotenv, repoRoot } from '../deploy/lib.mjs';
import { SECRET_KEYS, buildSecret, putCommandInput } from '../deploy/secrets.mjs';
import { cacheMaxAge, headerProblems, pageProblems } from '../deploy/smoke.mjs';
import { CACHE, invalidationArgs, uploadPlan } from '../deploy/upload.mjs';
import { envFromOutputs, outputsFromFile } from '../deploy/write-env.mjs';

const outputs = {
  SiteUrl: 'https://d111111abcdef8.cloudfront.net',
  ApiHost: 'abc123xyz0.execute-api.us-east-1.amazonaws.com',
  Region: 'us-east-1',
  IdentityPoolId: 'us-east-1:11111111-2222-3333-4444-555555555555',
  UserPoolClientId: '1abc2defghijklmnopqrstuvwx',
};

function tmp() {
  return mkdtempSync(join(tmpdir(), 'deploy-test-'));
}

function touch(root, rel, text = 'x') {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
}

describe('write-env (PR-3)', () => {
  it('maps the stack outputs to the variables the web app reads', () => {
    const text = envFromOutputs(outputs);
    expect(parseDotenv(text)).toEqual({
      VITE_API_URL: outputs.SiteUrl,
      VITE_API_SIGN_HOST: outputs.ApiHost,
      VITE_AWS_REGION: 'us-east-1',
      VITE_IDENTITY_POOL_ID: outputs.IdentityPoolId,
      VITE_USER_POOL_CLIENT_ID: outputs.UserPoolClientId,
    });
  });

  it('refuses missing, multi-line and malformed outputs', () => {
    expect(() => envFromOutputs({ ...outputs, IdentityPoolId: undefined })).toThrow(/IdentityPoolId/);
    expect(() => envFromOutputs({ ...outputs, Region: 'us-east-1\nVITE_API_URL=https://evil.example' })).toThrow(/line break/);
    expect(() => envFromOutputs({ ...outputs, SiteUrl: 'http://d1.cloudfront.net' })).toThrow(/https/);
    expect(() => envFromOutputs({ ...outputs, ApiHost: 'evil.example' })).toThrow(/ApiHost/);
  });

  it('reads one stack out of the file cdk writes', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'o.json'), JSON.stringify({ ExplainGptStack: outputs, Other: {} }));
    expect(outputsFromFile(join(dir, 'o.json'))).toEqual(outputs);
    expect(() => outputsFromFile(join(dir, 'o.json'), 'Missing')).toThrow(/no outputs/);
  });
});

describe('upload plan (PR-5)', () => {
  const plan = uploadPlan({ dist: '/d', bucket: 'site-bucket' });
  const flat = plan.map((a) => a.join(' '));

  it('uploads hashed assets first and index.html last, so no page points at a missing file', () => {
    expect(flat[0]).toContain('--include assets/*');
    expect(flat.at(-1)).toMatch(/^s3 cp \/d\/index\.html s3:\/\/site-bucket\/index\.html/);
  });

  it('caches hashed assets for a year and index.html for 60 s at most', () => {
    expect(cacheMaxAge(CACHE.hashed)).toBe(31_536_000);
    expect(cacheMaxAge(CACHE.index)).toBeLessThanOrEqual(60);
    expect(flat[0]).toContain(`--cache-control ${CACHE.hashed}`);
    expect(flat.at(-1)).toContain(`--cache-control ${CACHE.index}`);
  });

  it('never gives unhashed files a long cache', () => {
    expect(cacheMaxAge(CACHE.files)).toBeLessThanOrEqual(86_400);
    for (const call of flat.slice(1, 3)) expect(call).toContain(`--cache-control ${CACHE.files}`);
  });

  it('does not delete hashed assets, because a page cached for a minute may still need them', () => {
    expect(flat[0]).not.toContain('--delete');
    expect(flat[1]).toContain('--exclude assets/*');
  });

  it('serves .glb as model/gltf-binary', () => {
    expect(flat.some((c) => c.includes('--include *.glb') && c.includes('--content-type model/gltf-binary'))).toBe(true);
  });

  it('invalidates everything, once', () => {
    expect(invalidationArgs('E1ABC')).toEqual(expect.arrayContaining(['--distribution-id', 'E1ABC', '--paths', '/*']));
  });
});

describe('secrets (PR-6)', () => {
  const keyShaped = 'gsk_' + 'Zx9Qw3Er7Ty5Ui1Op2As4Df6Gh8Jk0Lm'.slice(0, 24);
  const env = {
    GROQ_API_KEYS: `${keyShaped},second-key-value-0123456789`,
    UNSPLASH_ACCESS_KEYS: 'unsplash-access-key-0123456789abcdef',
    ELEVENLABS_API_KEY: 'eleven-key-0123456789abcdef',
    AWS_REGION: 'us-east-1',
    GOOGLE_AI_KEYS: '  ',
    PATH: '/usr/bin',
  };

  it('takes the provider and Unsplash entries, and leaves out ElevenLabs, AWS settings and empty values', () => {
    const { json, report } = buildSecret(env);
    expect(Object.keys(JSON.parse(json)).sort()).toEqual(['GROQ_API_KEYS', 'UNSPLASH_ACCESS_KEYS']);
    expect(report).toEqual([{ name: 'GROQ_API_KEYS', count: 2 }, { name: 'UNSPLASH_ACCESS_KEYS', count: 1 }]);
    expect(JSON.stringify(report)).not.toContain(keyShaped);
  });

  it('uses the same names as the backend reads from the secret', () => {
    const source = readFileSync(join(repoRoot, 'backend/src/lib/env.ts'), 'utf8');
    const block = /new Set\(\[([\s\S]*?)\]\)/.exec(source)[1];
    const names = [...block.matchAll(/'([A-Z0-9_]+)'/g)].map((m) => m[1]);
    expect([...SECRET_KEYS].sort()).toEqual(names.sort());
  });

  it('sends the value in the SDK request body, never as a command-line argument', () => {
    const json = buildSecret({ GROQ_API_KEYS: 'gsk_' + 'x'.repeat(30) }).json;
    expect(putCommandInput(json)).toEqual({ SecretId: 'explaingpt/providers', SecretString: json });
    const source = readFileSync(join(repoRoot, 'tools/deploy/secrets.mjs'), 'utf8');
    expect(source).not.toMatch(/run\('aws'/);
  });

  it('prints names and counts only, never a value, also when run as a script', () => {
    const dir = tmp();
    const file = join(dir, 'env');
    writeFileSync(file, `GROQ_API_KEYS=${keyShaped}\nUNSPLASH_ACCESS_KEYS=unsplash-access-key-0123456789abcdef\nELEVENLABS_API_KEY=eleven-key-0123456789abcdef\n`);
    const r = spawnSync('node', [join(repoRoot, 'tools/deploy/secrets.mjs'), '--dry-run', '--from', file], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    const out = r.stdout + r.stderr;
    expect(out).toContain('GROQ_API_KEYS');
    expect(out).toContain('UNSPLASH_ACCESS_KEYS');
    expect(out).not.toContain('ELEVENLABS');
    for (const value of [keyShaped, 'unsplash-access-key', 'eleven-key']) expect(out).not.toContain(value);
  });

  it('stops without a file or without any key', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'empty'), 'AWS_REGION=us-east-1\n');
    for (const file of [join(dir, 'missing'), join(dir, 'empty')]) {
      const r = spawnSync('node', [join(repoRoot, 'tools/deploy/secrets.mjs'), '--dry-run', '--from', file], { encoding: 'utf8' });
      expect(r.status).toBe(1);
    }
  });
});

describe('deploy guards', () => {
  it('needs an AWS profile or access key from the environment, and always uses us-east-1', () => {
    expect(() => awsEnv({})).toThrow(/AWS_PROFILE/);
    expect(awsEnv({ AWS_PROFILE: 'p' })).toMatchObject({ AWS_REGION: 'us-east-1' });
  });

  it('a dry run prints the plan and runs nothing', () => {
    const r = spawnSync('node', [join(repoRoot, 'tools/deploy/deploy.mjs'), '--dry-run'], { encoding: 'utf8', env: { ...process.env, AWS_PROFILE: 'test-profile' } });
    // Without a built web app the dry run stops at the upload step, which needs web/dist/index.html. Either way no aws call is made.
    const out = r.stdout + r.stderr;
    expect(out).toContain('dry run: nothing below is executed');
    expect(out).toContain('== infra: deploy');
    expect(out).not.toMatch(/^wrote /m);
  });
});

describe('voice package pruning', () => {
  function tree() {
    const root = tmp();
    for (const rel of [
      'piper/voice.py', 'piper/tashkeel/__init__.py', 'piper/espeak-ng-data/en_dict', 'piper/espeak-ng-data/phondata', 'piper/espeak-ng-data/voices/x',
      'piper/espeak-ng-data/ru_dict', 'piper/espeak-ng-data/cmn_dict', 'piper/hebrew/model.bin', 'piper/train/a.py',
      'onnxruntime/capi/libonnxruntime.so', 'onnxruntime/transformers/x.py', 'numpy/__init__.py', 'numpy/_core/tests/t.py', 'numpy/__init__.pyi',
      'numpy/f2py/f.py', 'bin/f2py', 'models/voice.onnx', 'voice_service/engine.py', 'a/__pycache__/x.pyc',
    ]) touch(root, rel);
    return root;
  }

  it('removes what an English voice does not load and keeps what it needs', () => {
    const root = tree();
    prune(root);
    const left = execFileSync('find', [root, '-type', 'f'], { encoding: 'utf8' }).split('\n').filter(Boolean).map((p) => p.slice(root.length + 1)).sort();
    expect(left).toEqual([
      'models/voice.onnx', 'numpy/__init__.py', 'onnxruntime/capi/libonnxruntime.so', 'piper/espeak-ng-data/en_dict', 'piper/espeak-ng-data/phondata',
      'piper/espeak-ng-data/voices/x', 'piper/tashkeel/__init__.py', 'piper/voice.py', 'voice_service/engine.py',
    ]);
    expect(treeBytes(root)).toBe(left.length);
  });

  it('keeps piper/tashkeel, which piper/voice.py imports at start', () => {
    expect(PRUNE).not.toContain('piper/tashkeel/');
  });
});

describe('smoke checks (PR-5, PR-8)', () => {
  const h = (o) => new Map(Object.entries(o));
  const page = {
    'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; frame-ancestors 'none'",
    'strict-transport-security': 'max-age=31536000; includeSubDomains',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'cache-control': 'public,max-age=60',
  };
  const asset = { 'cache-control': 'public,max-age=31536000,immutable' };

  it('accepts the headers the deploy sets', () => {
    expect(headerProblems(h(page), h(asset))).toEqual([]);
  });

  it('names each broken rule', () => {
    const bad = { ...page, 'content-security-policy': "script-src 'self' 'unsafe-eval'", 'cache-control': 'max-age=3600', 'x-content-type-options': '' };
    const problems = headerProblems(h(bad), h({ 'cache-control': 'max-age=60' })).join('|');
    for (const word of ['frame-ancestors', 'unsafe script', 'nosniff', 'index.html max-age is 3600', 'hashed asset max-age is 60']) expect(problems).toContain(word);
    expect(headerProblems(h({}), undefined).join('|')).toContain('no Content-Security-Policy');
  });

  it('counts console errors, exceptions and failed requests, but not aborted ones', () => {
    const none = { console: [], pageErrors: [], failed: [{ url: 'u', reason: 'net::ERR_ABORTED' }] };
    expect(pageProblems(none)).toEqual([]);
    const some = { console: ['boom'], pageErrors: ['TypeError x'], failed: [{ url: 'https://s/x', reason: 'HTTP 403' }] };
    expect(pageProblems(some)).toHaveLength(3);
  });
});
