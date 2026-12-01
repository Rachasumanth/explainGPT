import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

// Minimal reader for the Unity YAML we need: guid lookups, FBX material remaps and the texture slots of the shader-graph materials in the classroom pack.
export function buildGuidIndex(root) {
  const index = new Map();
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith('.meta')) {
        const m = readFileSync(p, 'utf8').match(/^guid: (\w+)/m);
        if (m) index.set(m[1], p.slice(0, -5));
      }
    }
  };
  walk(root);
  return index;
}

export function fbxMaterialMap(fbxPath, guids) {
  const metaPath = fbxPath + '.meta';
  const out = new Map();
  if (!existsSync(metaPath)) return out;
  const meta = readFileSync(metaPath, 'utf8');
  for (const m of meta.matchAll(/name: (\w+)\n\s+second: \{fileID: 2100000, guid: (\w+)/g)) {
    const p = guids.get(m[2]);
    if (p) out.set(m[1], p);
  }
  return out;
}

const color = (t, key) => {
  const m = t.match(new RegExp(`- ${key}: \\{r: ([\\d.e-]+), g: ([\\d.e-]+), b: ([\\d.e-]+), a: ([\\d.e-]+)\\}`));
  return m ? [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])] : null;
};

export function readUnityMaterial(matPath, guids) {
  const t = readFileSync(matPath, 'utf8');
  const slot = (name) => {
    const m = t.match(new RegExp(`- ${name}:\\n\\s+m_Texture: \\{fileID: (\\d+), guid: (\\w+)`));
    return m && m[1] !== '0' ? guids.get(m[2]) ?? null : null;
  };
  const float = (name) => {
    const m = t.match(new RegExp(`- ${name}: ([\\d.e-]+)`));
    return m ? Number(m[1]) : null;
  };
  return {
    name: basename(matPath, '.mat'),
    base: slot('_Base_Color_Map'),
    normal: slot('_Normal_Map'),
    mas: slot('_Metallic_AO_Smoothness_Map'),
    emission: slot('_Emmision_Map'),
    tint: color(t, '_Base_Color_Tint') ?? [1, 1, 1, 1],
    emissionTint: color(t, '_Emmision_Tint') ?? [0, 0, 0, 1],
    transparent: float('_Surface') === 1,
  };
}
