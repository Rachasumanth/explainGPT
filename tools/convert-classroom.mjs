// Horror School classroom pack (Unity) -> one web-ready classroom.glb, assembled from tools/classroom-layout.mjs.
// Usage: node tools/convert-classroom.mjs
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document } from '@gltf-transform/core';
import { KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { dedup, flatten, join as joinMeshes, mergeDocuments, prune } from '@gltf-transform/functions';
import sharp from 'sharp';
import { ANCHORS, ROOM, buildPieces } from './classroom-layout.mjs';
import { extractUnityPackage } from './extract-unitypackage.mjs';
import { createIO, enableWebP } from './lib/gltf-io.mjs';
import { fbxToGlb } from './lib/fbx.mjs';
import { assetsSrc, modelsOut, srcArchives } from './lib/paths.mjs';
import { buildGuidIndex, fbxMaterialMap, readUnityMaterial } from './lib/unity-materials.mjs';

sharp.cache(false);
const pkgDir = join(assetsSrc, 'classroom-pkg');
const packRoot = join(pkgDir, 'Assets', 'RetroStyleGames', 'HorrorSchool');
const outDir = join(modelsOut, 'classroom');

const FOLDERS = ['Architecture', 'Furniture', 'WallFixtures', 'Props', 'Safety', 'Corridor'];
const ARCH = /Floor|Ceiling|WallPanel|WallHalf|WindowWall|DoorWall|Pilaster/;
const SMALL = /Clock|CorkBoard|Textbooks|ExitSign|Handle|Backpack|FireExt|Telephone/;

// Texture budget per kind of piece: architecture tiles, furniture, and small props.
function sizesFor(piece) {
  if (ARCH.test(piece)) return { base: 1024, normal: 512, orm: 256 };
  if (SMALL.test(piece)) return { base: 512, normal: 256, orm: 256 };
  return { base: 1024, normal: 512, orm: 256 };
}

function findFbx(piece) {
  for (const f of FOLDERS) {
    const p = join(packRoot, f, 'Models', piece + '.fbx');
    try { statSync(p); return p; } catch { /* next folder */ }
  }
  throw new Error(`no FBX for ${piece}`);
}

const texCache = new Map();
async function cachedTexture(doc, key, make) {
  if (!texCache.has(key)) {
    const buf = await make();
    texCache.set(key, doc.createTexture(key.split('/').pop()).setImage(buf).setMimeType('image/webp'));
  }
  return texCache.get(key);
}

async function packOrm(masPath, size) {
  const { data, info } = await sharp(masPath).resize(size, size).raw().toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  const out = Buffer.alloc(info.width * info.height * 3);
  let aoMin = 255;
  for (let i = 0, o = 0; i < data.length; i += ch, o += 3) {
    const ao = data[i + 1];
    out[o] = ao;
    out[o + 1] = 255 - data[i + 3]; // Unity stores smoothness in alpha
    out[o + 2] = data[i];
    if (ao < aoMin) aoMin = ao;
  }
  const buf = await sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 80 }).toBuffer();
  return { buf, hasAo: aoMin < 245 };
}

const matCache = new Map();
async function getMaterial(doc, unityMat, sizes) {
  const key = unityMat.name + '|' + sizes.base;
  if (matCache.has(key)) return matCache.get(key);
  const mat = doc.createMaterial(unityMat.name).setBaseColorFactor(unityMat.tint).setMetallicFactor(1).setRoughnessFactor(1);
  if (unityMat.base) {
    const tex = await cachedTexture(doc, `${unityMat.base}|${sizes.base}|c`, () => {
      const img = sharp(unityMat.base).resize(sizes.base, sizes.base, { fit: 'inside' });
      return (unityMat.transparent ? img.ensureAlpha() : img.removeAlpha()).webp({ quality: 80 }).toBuffer();
    });
    mat.setBaseColorTexture(tex);
  }
  if (unityMat.normal) {
    mat.setNormalTexture(await cachedTexture(doc, `${unityMat.normal}|${sizes.normal}|n`, () => sharp(unityMat.normal).removeAlpha().resize(sizes.normal, sizes.normal, { fit: 'inside' }).webp({ quality: 85 }).toBuffer()));
  }
  if (unityMat.mas) {
    const k = `${unityMat.mas}|${sizes.orm}|o`;
    if (!texCache.has(k)) {
      const { buf, hasAo } = await packOrm(unityMat.mas, sizes.orm);
      texCache.set(k, { tex: doc.createTexture(k.split('/').pop()).setImage(buf).setMimeType('image/webp'), hasAo });
    }
    const { tex, hasAo } = texCache.get(k);
    mat.setMetallicRoughnessTexture(tex);
    if (hasAo) mat.setOcclusionTexture(tex);
  }
  if (unityMat.emission) {
    mat.setEmissiveTexture(await cachedTexture(doc, `${unityMat.emission}|${sizes.orm}|e`, () => sharp(unityMat.emission).removeAlpha().resize(sizes.orm, sizes.orm, { fit: 'inside' }).webp({ quality: 80 }).toBuffer()));
    mat.setEmissiveFactor([1, 1, 1]);
  }
  if (unityMat.transparent) mat.setAlphaMode('BLEND');
  matCache.set(key, mat);
  return mat;
}

function cloneTree(doc, node, rename) {
  const copy = doc.createNode(rename ? '' : node.getName())
    .setTranslation(node.getTranslation()).setRotation(node.getRotation()).setScale(node.getScale());
  if (node.getMesh()) copy.setMesh(node.getMesh());
  for (const child of node.listChildren()) copy.addChild(cloneTree(doc, child, rename));
  return copy;
}

function* walkNodes(node) {
  yield node;
  for (const c of node.listChildren()) yield* walkNodes(c);
}

async function main() {
  extractUnityPackage(join(srcArchives, 'horrorschool_classroom_free.unitypackage'), pkgDir);
  const guids = buildGuidIndex(pkgDir);
  const io = createIO();
  const doc = new Document();
  doc.createBuffer();
  enableWebP(doc);
  doc.createExtension(KHRMaterialsEmissiveStrength);
  const scene = doc.createScene('classroom');
  const room = doc.createNode('classroom');
  scene.addChild(room);

  const pieces = buildPieces();
  const protos = new Map();
  for (const piece of new Set(pieces.map((p) => p.piece))) {
    const fbx = findFbx(piece);
    const tmp = await io.read(fbxToGlb(fbx, join(assetsSrc, 'raw', 'classroom', piece)));
    const map = mergeDocuments(doc, tmp);
    const extra = tmp.getRoot().listScenes().map((s) => map.get(s));
    const tops = extra.flatMap((s) => s.listChildren());
    const mats = fbxMaterialMap(fbx, guids);
    const sizes = sizesFor(piece);
    for (const top of tops) {
      for (const n of walkNodes(top)) {
        const mesh = n.getMesh();
        if (!mesh) continue;
        for (const prim of mesh.listPrimitives()) {
          const srcName = prim.getMaterial()?.getName();
          const matPath = mats.get(srcName) ?? mats.get('M_' + srcName);
          if (!matPath) { console.warn(`  ${piece}: no Unity material for ${srcName}, flat grey`); prim.setMaterial(await flatMaterial(doc, srcName)); continue; }
          prim.setMaterial(await getMaterial(doc, readUnityMaterial(matPath, guids), sizes));
        }
      }
    }
    for (const s of extra) { s.listChildren().forEach((c) => s.removeChild(c)); s.dispose(); }
    protos.set(piece, tops);
  }

  for (const p of pieces) {
    const g = doc.createNode(p.static ? '' : p.name)
      .setTranslation(p.pos)
      .setRotation([0, Math.sin((p.rotY * Math.PI) / 360), 0, Math.cos((p.rotY * Math.PI) / 360)])
      .setScale(Array(3).fill(p.scale ?? 1));
    for (const top of protos.get(p.piece)) g.addChild(cloneTree(doc, top, p.static));
    room.addChild(g);
  }
  for (const tops of protos.values()) for (const t of tops) { if (!t.getParentNode()) t.dispose(); }

  tuneSpecialMaterials(doc);
  const [buffer, ...others] = doc.getRoot().listBuffers();
  doc.getRoot().listAccessors().forEach((a) => a.setBuffer(buffer));
  others.forEach((b) => b.dispose());
  await doc.transform(flatten(), joinMeshes({ keepNamed: true }), dedup(), prune());

  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, 'classroom.glb');
  await io.write(file, doc);
  const names = pieces.filter((p) => !p.static).map((p) => p.name);
  writeFileSync(join(outDir, 'classroom.layout.json'), JSON.stringify({ room: ROOM, anchors: ANCHORS, namedNodes: names }, null, 2) + '\n');
  const root = doc.getRoot();
  const tris = root.listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
  console.log(`classroom.glb ${(statSync(file).size / 1e6).toFixed(2)} MB, ${root.listMeshes().length} meshes, ${root.listMaterials().length} materials, ${root.listTextures().length} textures, ${Math.round(tris)} unique tris`);
}

const flatCache = new Map();
async function flatMaterial(doc, name) {
  if (!flatCache.has(name)) flatCache.set(name, doc.createMaterial(name || 'flat').setBaseColorFactor([0.6, 0.6, 0.6, 1]).setRoughnessFactor(0.8).setMetallicFactor(0));
  return flatCache.get(name);
}

// Window glass is lit from outside in the real scene; here it is just a bright daylight panel.
function tuneSpecialMaterials(doc) {
  for (const m of doc.getRoot().listMaterials()) {
    // Ceiling tiles are single quads authored facing up; double sided makes three flip the normal so they are lit from below.
    if (/Ceiling/.test(m.getName())) m.setDoubleSided(true);
    if (m.getName() === 'M_RSG_WindowGlass') {
      m.setAlphaMode('OPAQUE').setBaseColorFactor([0.03, 0.04, 0.05, 1]).setBaseColorTexture(null).setEmissiveTexture(null).setNormalTexture(null)
        .setEmissiveFactor([0.78, 0.88, 1]).setMetallicFactor(0).setRoughnessFactor(0.2)
        .setExtension('KHR_materials_emissive_strength', doc.createExtension(KHRMaterialsEmissiveStrength).createEmissiveStrength().setEmissiveStrength(1.6));
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
