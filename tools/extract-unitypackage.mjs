// Unpacks a .unitypackage (gzip tar of <guid>/{asset,asset.meta,pathname}) into a normal folder tree.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

export function extractUnityPackage(pkg, outDir) {
  const marker = join(outDir, '.extracted');
  if (existsSync(marker)) return outDir;
  const tmp = mkdtempSync(join(tmpdir(), 'unitypkg-'));
  try {
    execFileSync('tar', ['-xzf', pkg, '-C', tmp], { stdio: 'inherit' });
    mkdirSync(outDir, { recursive: true });
    for (const guid of readdirSync(tmp)) {
      const dir = join(tmp, guid);
      if (!statSync(dir).isDirectory()) continue;
      const pathFile = join(dir, 'pathname');
      const assetFile = join(dir, 'asset');
      if (!existsSync(pathFile) || !existsSync(assetFile)) continue;
      const rel = readFileSync(pathFile, 'utf8').split('\n')[0].trim();
      const dest = resolve(outDir, rel);
      if (!dest.startsWith(resolve(outDir) + '/')) continue; // refuse path traversal from the archive
      mkdirSync(dirname(dest), { recursive: true });
      cpSync(assetFile, dest);
      const meta = join(dir, 'asset.meta');
      if (existsSync(meta)) cpSync(meta, dest + '.meta');
    }
    mkdirSync(outDir, { recursive: true });
    execFileSync('touch', [marker]);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return outDir;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [pkg, out] = process.argv.slice(2);
  if (!pkg || !out) { console.error('usage: extract-unitypackage.mjs <pkg> <outDir>'); process.exit(2); }
  extractUnityPackage(pkg, out);
}
