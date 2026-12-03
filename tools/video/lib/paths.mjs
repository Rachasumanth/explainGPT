import { join } from 'node:path';
import { assetsSrc, repoRoot } from '../../lib/paths.mjs';

export { repoRoot };
export const videoDir = join(repoRoot, 'tools', 'video');
export const cacheDir = join(assetsSrc, 'video');
export const mediaDir = join(repoRoot, 'media');
export const scriptFile = join(videoDir, 'script.json');
