// Uploads web/dist to the site bucket with the cache headers of PR-5, then invalidates CloudFront.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { REGION, awsEnv, repoRoot, run } from './lib.mjs';

// Vite names files under assets/ after their content, so a year is safe. Everything else keeps its name between builds.
export const CACHE = {
  hashed: 'public,max-age=31536000,immutable',
  index: 'public,max-age=60',
  // Models, animation packs and the HDRI. Not hashed, so a day at most. The deploy also invalidates CloudFront.
  files: 'public,max-age=86400',
};

/**
 * The aws CLI calls that publish `dist`, in order. Hashed assets go first and index.html last, so a visitor
 * never gets an index that points at files which are not there yet. Only the unhashed files are synced with
 * --delete: old hashed assets stay, because a page cached for up to 60 s may still ask for them.
 */
export function uploadPlan({ dist, bucket }) {
  const to = `s3://${bucket}/`;
  const sync = (...rest) => ['s3', 'sync', dist, to, '--only-show-errors', ...rest];
  return [
    sync('--exclude', '*', '--include', 'assets/*', '--cache-control', CACHE.hashed),
    // glb has no entry in the CLI's mime table, so it would be served as octet-stream.
    sync('--exclude', 'index.html', '--exclude', 'assets/*', '--exclude', '*.glb', '--cache-control', CACHE.files, '--delete'),
    sync('--exclude', '*', '--include', '*.glb', '--cache-control', CACHE.files, '--content-type', 'model/gltf-binary', '--delete'),
    ['s3', 'cp', join(dist, 'index.html'), `${to}index.html`, '--only-show-errors', '--cache-control', CACHE.index, '--content-type', 'text/html; charset=utf-8'],
  ];
}

export function invalidationArgs(distributionId) {
  return ['cloudfront', 'create-invalidation', '--distribution-id', distributionId, '--paths', '/*', '--query', 'Invalidation.Id', '--output', 'text'];
}

export function upload({ bucket, distributionId, dist = join(repoRoot, 'web', 'dist'), dryRun = false }) {
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`${dist} has no index.html. Build the web app first.`);
  const env = awsEnv();
  const calls = [...uploadPlan({ dist, bucket }), invalidationArgs(distributionId)];
  for (const args of calls) {
    if (dryRun) console.log(`[dry run] aws ${args.join(' ')} (region ${REGION})`);
    else run('aws', args, { env, quiet: args[0] === 'cloudfront' });
  }
}
