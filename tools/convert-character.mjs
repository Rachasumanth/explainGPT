// Mechanic girl FBX -> web-ready skinned glb with named ARKit morph targets.
// Usage: node tools/convert-character.mjs [--variant=03]
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dedup, prune, sparse } from '@gltf-transform/functions';
import { createIO, enableWebP } from './lib/gltf-io.mjs';
import { readMorphNames, fbxToGlb } from './lib/fbx.mjs';
import { assetsSrc, modelsOut, srcArchives } from './lib/paths.mjs';
import { toWebp } from './lib/textures.mjs';
import { extractUnityPackage } from './extract-unitypackage.mjs';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const variant = (process.argv.find((a) => a.startsWith('--variant=')) ?? '--variant=03').split('=')[1];
const outDir = join(modelsOut, 'teacher');
const fbxDir = join(assetsSrc, 'mechanicgirl-fbx');
const pkgDir = join(assetsSrc, 'mechanicgirl-pkg');
const texDir = join(pkgDir, 'Assets', 'IdaFaber', 'Textures');

// Which source texture feeds which material. Sizes are chosen for a 5 MB budget for the whole character.
const TEXTURES = {
  MAT_BODY: { base: 'Base/T_BODY_F_BaseColor.png', normal: 'Base/T_BODY_Normal_01.png', size: 1024 },
  MAT_HEAD: { base: 'Base/T_HEAD_F_BaseColor_06.png', normal: 'Base/T_HEAD_Normal_01.png', size: 2048, normalSize: 1024 },
  MAT_CLOTHES: { base: 'T_MECHANICGIRL_CLOTHES_BaseColor_Orange.png', normal: 'T_MECHANICGIRL_CLOTHES_Normal.png', size: 1024 },
  MAT_SHOES: { base: 'T_MECHANICGIRL_SHOES_BaseColor_01.png', normal: 'T_MECHANICGIRL_SHOES_Normal.png', size: 512 },
  MAT_HAIR: { base: 'Base/Wavy/T_HAIR_WAVY_BaseColor_Natural.png', alpha: 'Base/Wavy/T_HAIR_WAVY_alpha.png', size: 1024 },
  MAT_EYE_L: { base: 'Base/Mist/T_EYES_MIST_noAO_BaseColor_08.png', size: 512 },
  MAT_EYE_R: { base: 'Base/Mist/T_EYES_MIST_noAO_BaseColor_08.png', size: 512 },
  MAT_LASHES: { base: 'Base/T_LASHES_BaseColor_05.png', size: 512, alphaFromLuma: true },
};

function prepareSources() {
  if (!existsSync(join(fbxDir, 'FBX'))) {
    mkdirSync(fbxDir, { recursive: true });
    execFileSync('unzip', ['-qn', join(srcArchives, 'fbx.zip'), '-d', fbxDir], { stdio: 'inherit' });
  }
  extractUnityPackage(join(srcArchives, 'unityassets_mechanicgirl.unitypackage'), pkgDir);
}

function usedJoints(node) {
  const used = new Set();
  for (const prim of node.getMesh().listPrimitives()) {
    const j = prim.getAttribute('JOINTS_0').getArray();
    const w = prim.getAttribute('WEIGHTS_0').getArray();
    for (let i = 0; i < j.length; i++) if (w[i] > 0) used.add(j[i]);
  }
  return used;
}

// FBX2glTF emits one skin per mesh. One shared skin keeps animation binding and the draw setup simple.
function mergeSkins(doc) {
  const root = doc.getRoot();
  // The head skin has correct bind matrices for every face bone; some body-part skins carry junk for bones they do not use.
  const master = root.listNodes().find((n) => n.getName() === 'SK_MECHANICGIRL_HEAD' && n.getSkin()).getSkin();
  const skins = [master, ...root.listSkins().filter((s) => s !== master)];
  // Eye bones only exist in the eye skin, so the master skin is extended with any joint it lacks.
  const ibmAcc = master.getInverseBindMatrices();
  const ibms = Array.from(ibmAcc.getArray());
  for (const skin of skins.slice(1)) {
    const src = skin.getInverseBindMatrices().getArray();
    skin.listJoints().forEach((j, i) => {
      if (master.listJoints().includes(j)) return;
      master.addJoint(j);
      ibms.push(...src.slice(i * 16, i * 16 + 16));
    });
  }
  ibmAcc.setArray(new Float32Array(ibms));
  const joints = master.listJoints();

  let moved = 0;
  const kept = [];
  for (const node of doc.getRoot().listNodes()) {
    const skin = node.getSkin();
    if (!skin || skin === master) continue;
    const local = skin.listJoints();
    const remap = local.map((j) => joints.indexOf(j));
    const localIbm = skin.getInverseBindMatrices().getArray();
    // Rigid props (glasses) are bound in their own space; keep their skin instead of corrupting the bind pose.
    const used = usedJoints(node);
    const same = local.every((j, i) => {
      if (!used.has(i)) return true;
      const m = remap[i] * 16;
      for (let k = 0; k < 16; k++) if (Math.abs(localIbm[i * 16 + k] - ibms[m + k]) > 1e-3) return false;
      return true;
    });
    if (!same) { kept.push(node.getName()); continue; }
    for (const prim of node.getMesh().listPrimitives()) {
      const j = prim.getAttribute('JOINTS_0');
      const arr = j.getArray();
      const out = new arr.constructor(arr.length);
      for (let i = 0; i < arr.length; i++) out[i] = remap[arr[i]];
      j.setArray(out);
    }
    node.setSkin(master);
    moved++;
  }
  return { master, moved, kept };
}

async function buildMaterials(doc) {
  const root = doc.getRoot();
  enableWebP(doc);
  for (const t of root.listTextures()) t.dispose();
  const made = {};
  const mk = async (name, buf) => {
    const tex = doc.createTexture(name).setImage(buf).setMimeType('image/webp');
    return tex;
  };
  for (const mat of root.listMaterials()) {
    const cfg = TEXTURES[mat.getName()];
    mat.setMetallicFactor(0).setRoughnessFactor(0.6).setDoubleSided(false).setAlphaMode('OPAQUE');
    if (!cfg) continue;
    const base = join(texDir, cfg.base);
    if (cfg.alpha) {
      const buf = await toWebp(base, { size: cfg.size, alphaFrom: join(texDir, cfg.alpha), alphaChannel: 0 });
      mat.setBaseColorTexture(await mk(mat.getName() + '_base', buf));
      mat.setAlphaMode('MASK').setAlphaCutoff(0.35).setDoubleSided(true).setRoughnessFactor(0.45).setBaseColorFactor([1, 1, 1, 1]);
    } else if (cfg.alphaFromLuma) {
      // lash strokes are authored in the texture alpha
      const buf = await sharp(base).resize(cfg.size, cfg.size).ensureAlpha().webp({ quality: 85, alphaQuality: 95 }).toBuffer();
      mat.setBaseColorTexture(await mk(mat.getName() + '_base', buf));
      mat.setAlphaMode('BLEND').setDoubleSided(true).setBaseColorFactor([0.06, 0.05, 0.05, 1]);
    } else {
      mat.setBaseColorTexture(await mk(mat.getName() + '_base', await toWebp(base, { size: cfg.size })));
      mat.setBaseColorFactor([1, 1, 1, 1]);
    }
    if (cfg.normal) {
      const buf = await toWebp(join(texDir, cfg.normal), { size: cfg.normalSize ?? cfg.size, quality: 85 });
      mat.setNormalTexture(await mk(mat.getName() + '_normal', buf)).setNormalScale(1);
    }
    made[mat.getName()] = true;
  }

  const byName = (n) => root.listMaterials().find((m) => m.getName() === n);
  const cornea = byName('MAT_CORNEA');
  if (cornea) cornea.setBaseColorFactor([1, 1, 1, 0.12]).setAlphaMode('BLEND').setRoughnessFactor(0.03);
  for (const n of ['MAT_EYE_L', 'MAT_EYE_R']) byName(n)?.setRoughnessFactor(0.25);
  byName('MAT_BODY')?.setRoughnessFactor(0.65);
  byName('MAT_SHOES')?.setRoughnessFactor(0.7);
}

function stripAttributes(doc) {
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      for (const sem of ['TANGENT', 'TEXCOORD_1', 'COLOR_0']) {
        const a = prim.getAttribute(sem);
        if (a) prim.setAttribute(sem, null);
      }
      for (const t of prim.listTargets()) {
        for (const sem of ['NORMAL', 'TANGENT']) if (t.getAttribute(sem)) t.setAttribute(sem, null);
      }
    }
  }
}

async function main() {
  prepareSources();
  const fbx = join(fbxDir, 'FBX', `SK_MechanicGirl_${variant}.fbx`);
  const raw = fbxToGlb(fbx, join(assetsSrc, 'raw', `girl_${variant}`));
  const morphNames = await readMorphNames(fbx);

  const io = createIO();
  const doc = await io.read(raw);
  const root = doc.getRoot();

  for (const a of root.listAnimations()) a.dispose();

  const report = {};
  for (const mesh of root.listMeshes()) {
    const names = morphNames[mesh.getName()];
    const prim = mesh.listPrimitives()[0];
    const count = prim.listTargets().length;
    if (!count) continue;
    if (!names || names.length !== count) throw new Error(`morph name count mismatch on ${mesh.getName()}: ${names?.length} vs ${count}`);
    // gltf-transform writes extras.targetNames from the target names, so they must be set on the targets.
    mesh.listPrimitives().forEach((p) => p.listTargets().forEach((t, i) => t.setName(names[i])));
    report[mesh.getName()] = names;
  }

  const { moved, kept } = mergeSkins(doc);
  stripAttributes(doc);
  await buildMaterials(doc);
  await doc.transform(dedup(), prune(), sparse({ ratio: 0.5 }));

  mkdirSync(outDir, { recursive: true });
  const outFile = join(outDir, 'teacher.glb');
  await io.write(outFile, doc);

  writeFileSync(
    join(outDir, 'blendshapes.json'),
    JSON.stringify({ source: `SK_MechanicGirl_${variant}.fbx`, head: 'SK_MECHANICGIRL_HEAD', meshes: report }, null, 2) + '\n',
  );
  console.log(`teacher.glb written, ${moved} skins merged, kept separate: ${kept.join(', ') || 'none'}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
