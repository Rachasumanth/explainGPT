import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { amcPath, asfPath } from '../lib/cmu.mjs';
import { assetsSrc } from '../lib/paths.mjs';
import { asfDocument, parseAmc, parseAsf } from './amc.mjs';
import { bvhDocument, parseBvh } from './bvh.mjs';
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

// Motion capture sources. Bandai Namco files are read as BVH against one shared reference pose, CMU trials as ASF + AMC.
const BANDAI_DIR = join(A, 'bandai', 'dataset');
export const BANDAI_REF = '1/guide_childish_001';
export const bandaiFile = (id) => {
  const [ds, name] = id.split('/');
  return join(BANDAI_DIR, `Bandai-Namco-Research-Motiondataset-${ds}`, 'data', `dataset-${ds}_${name}.bvh`);
};

export const MOCAP_LABELS = {
  bandai: { label: 'Bandai Namco Research Motion Dataset', license: 'CC-BY-NC-4.0', url: 'https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset' },
  cmu: { label: 'CMU Graphics Lab Motion Capture Database', license: 'CMU-mocap (free for all uses, no direct resale)', url: 'http://mocap.cs.cmu.edu' },
};

export function createMocapSources(tgtSkel) {
  const bvhs = new Map();
  const readBvh = (id) => { if (!bvhs.has(id)) bvhs.set(id, parseBvh(readFileSync(bandaiFile(id), 'utf8'))); return bvhs.get(id); };
  const asfs = new Map();
  const ctxs = new Map();
  const asfOf = (subject) => {
    if (!asfs.has(subject)) asfs.set(subject, parseAsf(readFileSync(asfPath(subject), 'utf8')));
    return asfs.get(subject);
  };

  function bandaiContext() {
    if (!ctxs.has('bandai')) {
      const ref = readBvh(BANDAI_REF);
      const srcSkel = readSkeleton(bvhDocument(ref, { rest: { bvh: ref, frame: 0 } }));
      ctxs.set('bandai', prepareRetarget({ srcSkel, tgtSkel, map: SOURCE_MAPS.bandai, between: BETWEEN.bandai, mocap: true }));
    }
    return ctxs.get('bandai');
  }

  function cmuContext(subject) {
    const key = `cmu${subject}`;
    if (!ctxs.has(key)) {
      const srcSkel = readSkeleton(asfDocument(asfOf(subject), [{}]));
      ctxs.set(key, prepareRetarget({ srcSkel, tgtSkel, map: SOURCE_MAPS.cmu, between: BETWEEN.cmu, mocap: true }));
    }
    return ctxs.get(key);
  }

  return {
    bandai(id) {
      const ref = readBvh(BANDAI_REF);
      const doc = bvhDocument(readBvh(id), { rest: { bvh: ref, frame: 0 }, name: id });
      return { ctx: bandaiContext(), anim: doc.getRoot().listAnimations()[0], ...MOCAP_LABELS.bandai, what: `dataset-${id.replace('/', '_')}`, rig: 'bandai' };
    },
    cmu(id) {
      const [subject, trial] = id.split('_').map(Number);
      const frames = parseAmc(readFileSync(amcPath(subject, trial), 'utf8'));
      const doc = asfDocument(asfOf(subject), frames, { name: id });
      return { ctx: cmuContext(subject), anim: doc.getRoot().listAnimations()[0], ...MOCAP_LABELS.cmu, what: `subject ${id.replace('_', ' trial ')}`, rig: 'cmu' };
    },
  };
}
