import { join } from 'node:path';
import { assetsSrc } from '../lib/paths.mjs';
import { BETWEEN, REFERENCE, SOURCE_MAPS, checkMap } from './bone-map.mjs';
import { prepareRetarget } from './retarget.mjs';
import { readSkeleton } from './skeleton.mjs';

const A = join(assetsSrc, 'anim');
const KK = join(A, 'kaykit', 'KayKit_Character_Animations_1.1', 'Animations', 'gltf', 'Rig_Medium');
export const SOURCES = {
  ual1: { rig: 'ual', pack: 'ual1', file: join(A, 'ual1', 'Universal Animation Library[Standard]', 'Unreal-Godot', 'UAL1_Standard.glb'), label: 'Quaternius Universal Animation Library' },
  'ual1-rm': { rig: 'ual', pack: 'ual1', file: join(A, 'ual1', 'Universal Animation Library[Standard]', 'Unreal-Godot', 'UAL1_Standard_RM.glb'), label: 'Quaternius Universal Animation Library (root motion)' },
  ual2: { rig: 'ual', pack: 'ual2', file: join(A, 'ual2', 'Universal Animation Library 2[Standard]', 'Unreal-Godot', 'UAL2_Standard.glb'), label: 'Quaternius Universal Animation Library 2' },
  'kaykit-general': { rig: 'kaykit', pack: 'kaykit', file: join(KK, 'Rig_Medium_General.glb'), label: 'KayKit Character Animations' },
  'kaykit-sim': { rig: 'kaykit', pack: 'kaykit', file: join(KK, 'Rig_Medium_Simulation.glb'), label: 'KayKit Character Animations' },
  'kaykit-move': { rig: 'kaykit', pack: 'kaykit', file: join(KK, 'Rig_Medium_MovementBasic.glb'), label: 'KayKit Character Animations' },
  'kaykit-adv': { rig: 'kaykit', pack: 'kaykit', file: join(KK, 'Rig_Medium_MovementAdvanced.glb'), label: 'KayKit Character Animations' },
  'kaykit-tools': { rig: 'kaykit', pack: 'kaykit', file: join(KK, 'Rig_Medium_Tools.glb'), label: 'KayKit Character Animations' },
};


// One retarget context per source rig, from the rest poses alone (see prepareRetarget).
export async function buildContexts(tgtSkel, getDoc) {
  const ctxs = {};
  for (const rig of ['ual', 'kaykit']) {
    const refDoc = await getDoc(REFERENCE[rig]);
    const srcSkel = readSkeleton(refDoc);
    const errs = checkMap(SOURCE_MAPS[rig], new Set(tgtSkel.bones.keys()), new Set(srcSkel.bones.keys()));
    if (errs.length) throw new Error(`bone map for ${rig}:\n${errs.join('\n')}`);
    ctxs[rig] = prepareRetarget({ srcSkel, tgtSkel, map: SOURCE_MAPS[rig], between: BETWEEN[rig] });
  }
  return ctxs;
}

export function makeDocLoader(io) {
  const docs = new Map();
  return async (key) => { if (!docs.has(key)) docs.set(key, await io.read(SOURCES[key].file)); return docs.get(key); };
}
