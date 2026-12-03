// Builds the voice Lambda package in voice/build/lambda (PR-4): Python 3.12 wheels for manylinux x86_64, our service code,
// the Piper voice model (downloaded and checksum-verified, then patched for word alignments).
// Run by `npm run deploy`. Safe to run alone: `node tools/deploy/build-voice.mjs`.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { capture, repoRoot, run } from './lib.mjs';

export const VOICE_DIR = join(repoRoot, 'voice');
export const OUT = join(VOICE_DIR, 'build', 'lambda');
// Lambda allows 250 MiB for the code and all layers together, unzipped. A layer would not change that total.
export const LIMIT_BYTES = 250 * 1024 * 1024;
const WARN_BYTES = 235 * 1024 * 1024;
const VOICE_ID = 'en_GB-jenny_dioco-medium';
// Service modules the function needs. server.py and __main__.py are the local HTTP server.
const SERVICE_FILES = ['__init__.py', 'core.py', 'dsp.py', 'engine.py', 'models.py', 'presets.py', 'lambda_handler.py'];

// AL2023 (the Python 3.12 runtime) has glibc 2.34, so any manylinux tag up to 2_34 loads.
const PLATFORMS = ['manylinux_2_28_x86_64', 'manylinux_2_27_x86_64', 'manylinux2014_x86_64', 'manylinux_2_17_x86_64'];

/**
 * What can go without breaking English synthesis. Paths are relative to the package root. A string ending in `/` is a
 * directory, a RegExp is tested against every relative path.
 */
export const PRUNE = [
  // Piper: training code, the Hebrew phonemizer data, docs images. Not imported for an English voice. piper/tashkeel is
  // imported by piper/voice.py at start, so it stays even though only Arabic uses it.
  'piper/train/', 'piper/hebrew/', 'piper/img/', 'piper/templates/',
  // espeak-ng ships a dictionary per language. The voice is en-gb, which uses en_dict only.
  /^piper\/espeak-ng-data\/(?!en_dict$)[a-z]{2,3}_dict$/,
  'onnxruntime/transformers/', 'onnxruntime/quantization/', 'onnxruntime/tools/', 'onnxruntime/datasets/', 'onnxruntime/backend/',
  'numpy/f2py/', 'numpy/_core/include/', 'numpy/_core/lib/',
  /(^|\/)tests?\/$/,
  /\.pyi$/, /(^|\/)py\.typed$/, /(^|\/)__pycache__\/$/,
  'bin/',
];

function matches(rel, isDir) {
  const path = isDir ? `${rel}/` : rel;
  return PRUNE.some((p) => (typeof p === 'string' ? path === p || (p.endsWith('/') && path.startsWith(p)) : p.test(path) || p.test(rel)));
}

/** Deletes every pruned path under `root`. Returns the number of entries removed. */
export function prune(root) {
  let removed = 0;
  const walk = (dir, rel) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${entry.name}` : entry.name;
      const full = join(dir, entry.name);
      if (matches(r, entry.isDirectory())) {
        rmSync(full, { recursive: true, force: true });
        removed++;
      } else if (entry.isDirectory()) {
        walk(full, r);
      }
    }
  };
  walk(root, '');
  return removed;
}

export function treeBytes(root) {
  let total = 0;
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const full = join(root, entry.name);
    total += entry.isDirectory() ? treeBytes(full) : statSync(full).size;
  }
  return total;
}

const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;

function venvPython() {
  const py = join(VOICE_DIR, '.venv', 'bin', 'python');
  if (!existsSync(py)) run('bash', [join(VOICE_DIR, 'start.sh'), '--setup']);
  return py;
}

const PATCH = `
import shutil, sys
import onnx
from piper.patch_voice_with_alignment import add_alignment_output

src, dst = sys.argv[1], sys.argv[2]
model = onnx.load(src)
try:
    add_alignment_output(model)
    onnx.save(model, dst)
except ValueError as e:
    if 'already marked' not in str(e):
        raise
    shutil.copyfile(src, dst)
`;

export function buildVoice({ out = OUT } = {}) {
  const py = venvPython();
  console.log(`voice: building ${out}`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'voice_service'), { recursive: true });
  mkdirSync(join(out, 'models'));

  run(py, [
    '-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', '--no-compile', '--target', out,
    '--only-binary=:all:', ...PLATFORMS.flatMap((p) => ['--platform', p]),
    '--python-version', '3.12', '--implementation', 'cp', '--abi', 'cp312',
    '-r', join(VOICE_DIR, 'requirements-lambda.txt'),
  ]);

  for (const f of SERVICE_FILES) cpSync(join(VOICE_DIR, 'voice_service', f), join(out, 'voice_service', f));

  // The download is checked against the SHA-256 in voice_service/models.py and kept in voice/models/, so reruns are quick.
  const original = capture(py, ['-c', 'from voice_service.models import ensure_model; print(ensure_model())'], { cwd: VOICE_DIR }).trim().split('\n').pop();
  cpSync(`${original}.json`, join(out, 'models', `${VOICE_ID}.onnx.json`));
  run(py, ['-c', PATCH, original, join(out, 'models', `${VOICE_ID}.onnx`)]);
  writeFileSync(join(out, 'models', 'build.json'), JSON.stringify({ voice: VOICE_ID, alignments: true }) + '\n');

  const removed = prune(out);
  console.log(`voice: pruned ${removed} paths`);

  // Compiled once here because the Lambda code directory is read-only, so Python could not cache them at run time.
  // unchecked-hash keeps them valid when the zip changes file times. Python 3.12 bytecode only loads on 3.12.
  const version = capture(py, ['-c', 'import sys; print(sys.version_info[:2] == (3, 12))']).trim();
  if (version === 'True') run(py, ['-m', 'compileall', '-q', '--invalidation-mode', 'unchecked-hash', '-j', '2', out]);
  else console.warn('voice: the build Python is not 3.12, so no bytecode was precompiled. Cold starts will be slower.');

  const bytes = treeBytes(out);
  console.log(`voice: package is ${mb(bytes)} unzipped (limit ${mb(LIMIT_BYTES)})`);
  if (bytes > LIMIT_BYTES) throw new Error(`the voice package is ${mb(bytes)}, over the Lambda limit of ${mb(LIMIT_BYTES)}. Use the browser voice: see docs/deploy.md`);
  if (bytes > WARN_BYTES) console.warn('voice: within 15 MB of the Lambda limit.');
  return { out, bytes };
}

/** Runs the handler from the package alone (system python, no venv) on /health and one synthesis. Linux x86_64 hosts only. */
export function selfTest({ out = OUT } = {}) {
  if (process.platform !== 'linux' || process.arch !== 'x64') {
    console.warn('voice: skipping the self test, this host cannot run manylinux x86_64 wheels');
    return;
  }
  const script = `
import json, sys
from types import SimpleNamespace
from voice_service.lambda_handler import handler
ctx = SimpleNamespace(aws_request_id='selftest')
def call(method, path, body=None):
    ev = {'rawPath': path, 'requestContext': {'http': {'method': method, 'path': path}}, 'body': json.dumps(body) if body else None, 'isBase64Encoded': False}
    return handler(ev, ctx)
health = call('GET', '/tts/health')
assert health['statusCode'] == 200, health
res = call('POST', '/tts/synthesize', {'text': 'Hello there. This is a test.', 'emotion': 'happy'})
assert res['statusCode'] == 200, res
assert res['isBase64Encoded'] and len(res['body']) > 10000
words = json.loads(res['headers']['x-word-times'])
assert len(words) == 6, words
print('selftest ok: audio_ms', res['headers']['x-audio-ms'], 'words', len(words), file=sys.stderr)
`;
  // -I would ignore PYTHONPATH, so isolate by hand: no venv, no user site, and only the package on the path.
  run('python3.12', ['-S', '-c', script], { env: { PYTHONPATH: out, PYTHONNOUSERSITE: '1', VIRTUAL_ENV: '' } });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const { out } = buildVoice();
    if (!process.argv.includes('--no-selftest')) selfTest({ out });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
