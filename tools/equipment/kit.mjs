// Building blocks for the equipment families: three.js primitives turned into glTF meshes with a small material palette.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Document, Logger } from '@gltf-transform/core';

const v3 = (a) => new THREE.Vector3(...a);

export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, seg = 24, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open),
  sphere: (r, ws = 20, hs = 14) => new THREE.SphereGeometry(r, ws, hs),
  hemi: (r, ws = 20, hs = 8) => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, Math.PI / 2),
  lathe: (pts, seg = 24, phiStart = 0, phiLen = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg, phiStart, phiLen),
  torus: (R, r, rs = 8, ts = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, rs, ts, arc),
  cone: (r, h, seg = 24) => new THREE.ConeGeometry(r, h, seg),
  plane: (w, h) => new THREE.PlaneGeometry(w, h),
  tube: (pts, r, seg = 24, rs = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3), closed), seg, r, rs, closed),
  tetra: (r) => new THREE.TetrahedronGeometry(r),
  octa: (r) => new THREE.OctahedronGeometry(r),
  dodeca: (r) => new THREE.DodecahedronGeometry(r),
  icosa: (r) => new THREE.IcosahedronGeometry(r),
  // Closed 2D outline in the XY plane, extruded along Z and centred.
  extrude(outline, depth) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
    geo.translate(0, 0, -depth / 2);
    return geo;
  },
  // Regular n-gon prism, axis along Y.
  prism: (n, r, h) => new THREE.CylinderGeometry(r, r, h, n, 1),
};

// Bake a transform into a geometry so several shapes can be merged into one mesh (keeps files small).
const tmpM = new THREE.Matrix4();
G.at = (geo, t = {}) => {
  const q = new THREE.Quaternion();
  if (t.r) q.setFromEuler(new THREE.Euler(...t.r));
  const s = t.s === undefined ? [1, 1, 1] : typeof t.s === 'number' ? [t.s, t.s, t.s] : t.s;
  geo.applyMatrix4(tmpM.compose(new THREE.Vector3(...(t.p ?? [0, 0, 0])), q, new THREE.Vector3(...s)));
  geo.deleteAttribute('uv');
  if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
  return geo;
};
G.merge = (geos) => mergeGeometries(geos.map((g) => G.at(g)), false);

const hex = (c) => new THREE.Color(c);
const srgbToLinear = (c) => { const k = hex(c); return [k.r, k.g, k.b]; };

// Named finishes. Anything else is built with b.std().
const FINISH = {
  glass: { color: '#d8ecff', alpha: 0.26, rough: 0.05, double: true },
  steel: { color: '#aeb4bb', rough: 0.35, metal: 1 },
  chrome: { color: '#d9dde2', rough: 0.12, metal: 1 },
  iron: { color: '#3a3d42', rough: 0.55, metal: 0.8 },
  brass: { color: '#c9a24a', rough: 0.3, metal: 1 },
  copper: { color: '#c0703f', rough: 0.35, metal: 1 },
  wood: { color: '#b98550', rough: 0.7 },
  woodDark: { color: '#6d4526', rough: 0.7 },
  cork: { color: '#c19a64', rough: 0.9 },
  rubber: { color: '#232326', rough: 0.9 },
  paper: { color: '#f3efe2', rough: 0.9, double: true },
  white: { color: '#f2f2f0', rough: 0.5 },
  black: { color: '#17181a', rough: 0.6 },
  flame: { color: '#ffb347', rough: 1, emissive: '#ff8a1f', alpha: 0.85, double: true },
  skin: { color: '#e5a58f', rough: 0.55 },
  leaf: { color: '#3f9a4a', rough: 0.6, double: true },
  soil: { color: '#5b3f2a', rough: 1 },
  water: { color: '#3a86d6', rough: 0.08, alpha: 0.72, double: true },
  rock: { color: '#7d7a74', rough: 0.95 },
  sand: { color: '#d8c38a', rough: 1 },
  grass: { color: '#5aa84a', rough: 1 },
  cloud: { color: '#f5f8ff', rough: 1, alpha: 0.92 },
};

export const PALETTE = {
  red: '#d6453d', orange: '#f0902b', yellow: '#f2cf2e', green: '#46a85a', teal: '#2a9d9a', blue: '#3b73d1', navy: '#243b7a',
  purple: '#7a4fb5', pink: '#e283b0', brown: '#8a5a36', grey: '#8c9097', white: '#f2f2f0', black: '#1b1c1f',
};

export function createItem(id) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  const buffer = doc.createBuffer();
  const scene = doc.createScene(id);
  const root = doc.createNode(id);
  scene.addChild(root);
  const mats = new Map();
  const names = new Set();

  function std(color, o = {}) {
    const key = JSON.stringify([color, o]);
    if (mats.has(key)) return mats.get(key);
    const m = doc.createMaterial(o.name ?? `mat_${mats.size}`)
      .setBaseColorFactor([...srgbToLinear(color), o.alpha ?? 1])
      .setRoughnessFactor(o.rough ?? 0.6).setMetallicFactor(o.metal ?? 0).setDoubleSided(!!o.double);
    if (o.alpha !== undefined && o.alpha < 1) m.setAlphaMode('BLEND');
    if (o.emissive) m.setEmissiveFactor(srgbToLinear(o.emissive));
    mats.set(key, m);
    return m;
  }

  // 'steel', 'liquid:#33aaff', 'plastic:red' or a raw hex colour.
  function mat(spec) {
    if (typeof spec !== 'string') return spec;
    if (FINISH[spec]) { const f = FINISH[spec]; return std(f.color, { ...f, name: spec }); }
    const [kind, c] = spec.includes(':') ? spec.split(':') : ['plastic', spec];
    const color = PALETTE[c] ?? c;
    if (kind === 'liquid') return std(color, { alpha: 0.7, rough: 0.08, double: true, name: 'liquid' });
    if (kind === 'glow') return std(color, { emissive: color, rough: 0.4, name: 'glow' });
    if (kind === 'metal') return std(color, { metal: 1, rough: 0.3, name: 'metal' });
    if (kind === 'matte') return std(color, { rough: 0.95, name: 'matte' });
    if (kind === 'glass') return std(color, { alpha: 0.3, rough: 0.05, double: true, name: 'tinted_glass' });
    return std(color, { rough: 0.45, name: 'plastic' });
  }

  function uniq(name) {
    let n = name; let i = 1;
    while (names.has(n)) n = `${name}_${i++}`;
    names.add(n);
    return n;
  }

  // Empty transform node. Names starting with part_ are the interactive parts the lesson engine can address.
  function group(name, parent = root, t = {}) {
    const node = doc.createNode(name ? uniq(name) : '');
    place(node, t);
    parent.addChild(node);
    return node;
  }

  function place(node, t) {
    if (t.p) node.setTranslation(t.p);
    if (t.r) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...t.r)); node.setRotation([q.x, q.y, q.z, q.w]); }
    if (t.s !== undefined) node.setScale(typeof t.s === 'number' ? [t.s, t.s, t.s] : t.s);
  }

  function toMesh(geo, material) {
    let g = geo;
    const pos = g.attributes.position.array;
    const nor = g.attributes.normal.array;
    const count = g.attributes.position.count;
    let idx = g.index?.array;
    if (!idx) { idx = new Uint32Array(count); for (let i = 0; i < count; i++) idx[i] = i; }
    const indices = count < 65535 ? Uint16Array.from(idx) : Uint32Array.from(idx);
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(Float32Array.from(pos)).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(Float32Array.from(nor)).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(indices).setBuffer(buffer))
      .setMaterial(mat(material));
    g.dispose();
    return doc.createMesh().addPrimitive(prim);
  }

  // Mesh node under parent. Unnamed by default so only part_ groups show up as addressable.
  function add(parent, geo, material, t = {}) {
    const node = doc.createNode('').setMesh(toMesh(geo, material));
    place(node, t);
    parent.addChild(node);
    return node;
  }

  // A part group holding one or more meshes.
  function part(name, parent = root, t = {}) {
    return group('part_' + name, parent, t);
  }

  function label(parent, text, t = {}, size = [0.06, 0.03], color = 'white') {
    const n = part('label', parent, t);
    n.setExtras({ label: text });
    add(n, G.box(size[0], size[1], 0.002), color);
    return n;
  }

  return { doc, root, G, mat, std, group, part, add, label, place, PALETTE };
}

// Deterministic pseudo random numbers so a rebuilt catalog is byte-stable.
export function rng(seed) {
  let a = 0;
  for (const ch of String(seed)) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ax = (rows) => rows.map(([key, label, value, extra]) => ({ key, label, value, ...(extra ?? {}) }));
