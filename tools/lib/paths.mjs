import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const srcArchives = process.env.FAB_MODELS_DIR ?? join(homedir(), 'fab-3d models');
export const assetsSrc = join(repoRoot, 'assets-src');
export const publicDir = join(repoRoot, 'web', 'public');
export const modelsOut = join(publicDir, 'models');
export const animOut = join(publicDir, 'anim');
export const fbx2gltfBin = join(repoRoot, 'node_modules', 'fbx2gltf', 'bin', process.platform === 'darwin' ? 'Darwin' : process.platform === 'win32' ? 'Windows_NT' : 'Linux', 'FBX2glTF');
