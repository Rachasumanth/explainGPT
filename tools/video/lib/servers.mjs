import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { repoRoot } from './paths.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };

/** Read-only static server for the title cards, on a free port. Only the repo is served. */
export function startStatic(root = repoRoot) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = join(root, rel);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` })));
}

async function up(url) {
  try { return (await fetch(url, { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; }
}

/**
 * Starts a vite dev server on its own port unless one already answers there. Capture mode exists in dev builds only.
 * Returns a stop function that only stops what this call started.
 */
export async function ensureVite({ port, config, log = () => {} }) {
  const url = `http://127.0.0.1:${port}`;
  if (await up(url)) return { url, stop: () => {} };
  const bin = join(repoRoot, 'node_modules', '.bin', 'vite');
  const args = [...(config ? ['--config', config] : []), '--port', String(port), '--strictPort', '--host', '127.0.0.1'];
  const proc = spawn(bin, args, { cwd: join(repoRoot, 'web'), stdio: 'ignore' });
  log(`started vite on ${port}`);
  for (let i = 0; i < 60; i++) {
    if (await up(url)) return { url, stop: () => proc.kill('SIGTERM') };
    await new Promise((r) => setTimeout(r, 500));
  }
  proc.kill('SIGTERM');
  throw new Error(`vite did not come up on ${port}`);
}
