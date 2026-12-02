// Mechanic girl FBX -> web-ready skinned glb with named ARKit morph targets.
// Usage: node tools/convert-character.mjs [--hair=short|loose]
// The source is SK_MechanicGirl_AllPartsTogether.fbx, the only export that carries both hair meshes. The other
// fbx files are fixed selections of its parts, so the selection is done here (see DROP_PARTS).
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
import * as THREE from 'three';

const hair = (process.argv.find((a) => a.startsWith('--hair=')) ?? '--hair=short').split('=')[1];
if (!['short', 'loose'].includes(hair)) throw new Error(`--hair must be short or loose, got ${hair}`);
const SOURCE = 'SK_MechanicGirl_AllPartsTogether';
const outDir = join(modelsOut, 'teacher');
const fbxDir = join(assetsSrc, 'mechanicgirl-fbx');
const pkgDir = join(assetsSrc, 'mechanicgirl-pkg');
const texDir = join(pkgDir, 'Assets', 'IdaFaber', 'Textures');

// Parts of the all-in-one export that stay out of the teacher. BODY_FULL duplicates BODY_CUT, which is what the
// clothes are cut for, and the glasses stay pushed up on the forehead.
const DROP_PARTS = ['SK_MECHANICGIRL_BODY_FULL', 'SK_MECHANICGIRL_GLASSES_DOWN', hair === 'short' ? 'SK_MECHANICGIRL_HAIR_LOOSE' : 'SK_MECHANICGIRL_HAIR_SHORT'];

// The albedo of the straight set is grey, the colour comes from the Unity material, so `tint` carries the
// _BaseColor of MAT_HAIR_STRAIGHT_08 (sRGB, converted to linear when it is written).
const HAIR_TEXTURES = {
  short: { base: 'Base/Straight/T_HAIR_STRAIGHT_albedo.png', alpha: 'Base/Straight/T_HAIR_STRAIGHT_alpha.png', normal: 'Base/Straight/T_HAIR_STRAIGHT_normal.png', size: 1024, tint: [0.396, 0.282, 0.169] },
  loose: { base: 'Base/Wavy/T_HAIR_WAVY_BaseColor_Natural.png', alpha: 'Base/Wavy/T_HAIR_WAVY_alpha.png', size: 1024 },
};
const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

// Which source texture feeds which material. Sizes are chosen for a 5 MB budget for the whole character.
const TEXTURES = {
  MAT_BODY: { base: 'Base/T_BODY_F_BaseColor.png', normal: 'Base/T_BODY_Normal_01.png', size: 1024 },
  MAT_HEAD: { base: 'Base/T_HEAD_F_BaseColor_06.png', normal: 'Base/T_HEAD_Normal_01.png', size: 2048, normalSize: 1024 },
  MAT_CLOTHES: { base: 'T_MECHANICGIRL_CLOTHES_BaseColor_Orange.png', normal: 'T_MECHANICGIRL_CLOTHES_Normal.png', size: 1024 },
  MAT_SHOES: { base: 'T_MECHANICGIRL_SHOES_BaseColor_01.png', normal: 'T_MECHANICGIRL_SHOES_Normal.png', size: 512 },
  MAT_HAIR: HAIR_TEXTURES[hair],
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

const M4 = (arr, i = 0) => new THREE.Matrix4().fromArray(arr, i * 16);
const near = (a, b, eps = 1e-3) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) <= eps);

// FBX2glTF emits one skin per mesh. One shared skin keeps animation binding and the draw setup simple.
// The short hair is exported under a scaled and offset node (T * S). Its inverse bind matrices already include that
// transform, and three.js applies the node matrix again at bind time, so the node transform is baked into the
// vertices here and the mesh is bound with the shared inverse bind matrices.
function mergeSkins(doc) {
  const root = doc.getRoot();
  // The head skin has correct bind matrices for every face bone; some body-part skins carry junk for bones they do not use.
  const master = root.listNodes().find((n) => n.getName() === 'SK_MECHANICGIRL_HEAD' && n.getSkin()).getSkin();
  const trusted = new Map(master.listJoints().map((j, i) => [j, M4(master.getInverseBindMatrices().getArray(), i)]));
  const nodes = root.listNodes().filter((n) => n.getSkin() && n.getSkin() !== master && n.getMesh());

  // Per node: the matrix its bind data is offset by, or null when its skin does not match the shared one.
  const plan = new Map();
  const kept = [];
  for (const node of nodes) {
    const skin = node.getSkin();
    const local = skin.listJoints();
    const ibm = skin.getInverseBindMatrices().getArray();
    const w = M4(node.getWorldMatrix());
    const used = usedJoints(node);
    // Rigid props (glasses) are bound in their own space; keep their skin instead of corrupting the bind pose.
    const same = [...used].every((i) => !trusted.has(local[i]) || near(M4(ibm, i), trusted.get(local[i]).clone().multiply(w)));
    if (same) plan.set(node, w); else kept.push(node.getName());
  }

  // Joints that only the extra skins know (eyes, hair chains) are added from a skin that really uses them.
  // Unused joints are filled in afterwards, their matrices never reach a vertex.
  const ibms = Array.from(master.getInverseBindMatrices().getArray());
  const add = (j, m) => { if (!master.listJoints().includes(j)) { master.addJoint(j); ibms.push(...m.elements); } };
  for (const pass of ['used', 'rest']) {
    for (const node of root.listNodes().filter((n) => n.getSkin() && n.getSkin() !== master)) {
      if (kept.includes(node.getName())) continue;
      const skin = node.getSkin();
      const w = plan.get(node)?.clone();
      const used = node.getMesh() ? usedJoints(node) : new Set();
      const ibm = skin.getInverseBindMatrices().getArray();
      skin.listJoints().forEach((j, i) => {
        if (pass === 'used' && !used.has(i)) return;
        add(j, w ? M4(ibm, i).multiply(w.clone().invert()) : M4(ibm, i));
      });
    }
  }
  master.getInverseBindMatrices().setArray(new Float32Array(ibms));
  const joints = master.listJoints();

  let moved = 0;
  for (const [node, w] of plan) {
    const local = node.getSkin().listJoints();
    const identity = near(w, new THREE.Matrix4());
    for (const prim of node.getMesh().listPrimitives()) {
      if (!identity && prim.listTargets().length) throw new Error(`${node.getName()} has morph targets and a node transform`);
      const j = prim.getAttribute('JOINTS_0');
      const arr = j.getArray();
      const out = new arr.constructor(arr.length);
      for (let i = 0; i < arr.length; i++) out[i] = joints.indexOf(local[arr[i]]);
      j.setArray(out);
      if (!identity) bakeTransform(prim, w);
    }
    if (!identity) {
      node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
      // A parent with its own transform would offset the mesh again.
      if (!near(M4(node.getWorldMatrix()), new THREE.Matrix4())) {
        node.getParentNode()?.removeChild(node);
        root.listScenes()[0].addChild(node);
      }
    }
    node.setSkin(master);
    moved++;
  }
  return { master, moved, kept };
}

function bakeTransform(prim, m) {
  const pos = prim.getAttribute('POSITION');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.getCount(); i++) pos.setElement(i, v.fromArray(pos.getElement(i, [0, 0, 0])).applyMatrix4(m).toArray());
  const nor = prim.getAttribute('NORMAL');
  if (nor) {
    const n = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < nor.getCount(); i++) nor.setElement(i, v.fromArray(nor.getElement(i, [0, 0, 0])).applyMatrix3(n).normalize().toArray());
  }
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
      mat.setAlphaMode('MASK').setAlphaCutoff(0.35).setDoubleSided(true).setRoughnessFactor(0.45)
        .setBaseColorFactor([...(cfg.tint ?? [1, 1, 1]).map(srgbToLinear), 1]);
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
  const fbx = join(fbxDir, 'FBX', `${SOURCE}.fbx`);
  const raw = fbxToGlb(fbx, join(assetsSrc, 'raw', 'girl_AllPartsTogether'));
  const morphNames = await readMorphNames(fbx);

  const io = createIO();
  const doc = await io.read(raw);
  const root = doc.getRoot();

  for (const a of root.listAnimations()) a.dispose();
  for (const node of root.listNodes()) {
    if (!DROP_PARTS.includes(node.getName())) continue;
    node.setMesh(null).setSkin(null);
    node.dispose();
  }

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
    JSON.stringify({ source: `${SOURCE}.fbx`, hair, head: 'SK_MECHANICGIRL_HEAD', meshes: report }, null, 2) + '\n',
  );
  console.log(`teacher.glb written, ${moved} skins merged, kept separate: ${kept.join(', ') || 'none'}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
