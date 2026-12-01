import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fbx2gltfBin } from './paths.mjs';

// FBX2glTF drops morph target names, so they are read from the FBX with three's loader.
export async function readMorphNames(fbxPath) {
  const prev = globalThis.document;
  globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(_v) {} }) };
  const warn = console.warn;
  console.warn = () => {};
  try {
    const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
    const buf = readFileSync(fbxPath);
    const root = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
    const out = {};
    root.traverse((o) => {
      if (o.morphTargetDictionary) {
        out[o.name] = Object.keys(o.morphTargetDictionary).map((k) => k.slice(k.lastIndexOf('.') + 1));
      }
    });
    return out;
  } finally {
    console.warn = warn;
    if (prev === undefined) delete globalThis.document;
    else globalThis.document = prev;
  }
}

export function fbxToGlb(fbxPath, outBase, extraArgs = []) {
  const glb = outBase + '.glb';
  if (existsSync(glb)) return glb;
  mkdirSync(dirname(outBase), { recursive: true });
  execFileSync(fbx2gltfBin, ['-b', '--pbr-metallic-roughness', ...extraArgs, '-i', fbxPath, '-o', outBase], { stdio: ['ignore', 'ignore', 'inherit'] });
  return glb;
}
