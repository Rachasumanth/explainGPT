// Building blocks for the equipment families: three.js primitives turned into glTF meshes with a small material palette.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Document, Logger } from '@gltf-transform/core';
import { KHRMaterialsClearcoat } from '@gltf-transform/extensions';
import { layout } from './font.mjs';
import { renderDecal } from './decals.mjs';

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
G.merge = (geos) => {
  const list = geos.map((g) => G.at(g));
  // mergeGeometries needs the same attributes everywhere, so unpainted pieces get white.
  if (list.some((g) => g.getAttribute('color'))) {
    for (const g of list) if (!g.getAttribute('color')) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  }
  return mergeGeometries(list, false);
};


// ---- v2 geometry -------------------------------------------------------------------------------------------------
// Smooth normals across welded vertices. Primitives built from lathes and noise would otherwise show seams.
G.smooth = (geo) => {
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  const merged = mergeVertices(geo, 1e-6);
  merged.computeVertexNormals();
  return merged;
};

// Box with rounded edges. `r` is the bevel radius.
G.rbox = (w, h, d, r = Math.min(w, h, d) * 0.12, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.max(1e-6, Math.min(r, Math.min(w, h, d) / 2 - 1e-6)));

// Catmull-Rom through 2D points. A point with a third value of 1 is a corner and stays sharp.
function smoothPoints(pts, per) {
  if (!per) return pts.map(([x, y]) => [x, y]);
  const runs = [[]];
  pts.forEach((p, i) => {
    runs[runs.length - 1].push(p);
    if (p[2] && i < pts.length - 1) runs.push([p]);
  });
  const out = [];
  for (const run of runs) {
    let line;
    if (run.length < 3) line = run.map(([x, y]) => [x, y]);
    else line = new THREE.SplineCurve(run.map(([x, y]) => new THREE.Vector2(x, y))).getPoints((run.length - 1) * per).map((v) => [v.x, v.y]);
    if (out.length) line.shift();
    out.push(...line);
  }
  return out;
}

// Lathe from a profile of [radius, y] points. `smooth` is the number of spline samples per profile segment.
G.profile = (pts, { seg = 32, smooth = 0, phiStart = 0, phiLen = Math.PI * 2 } = {}) => G.lathe(smoothPoints(pts, smooth), seg, phiStart, phiLen);

// Cylinder with rounded rims, centred on y like the plain one.
G.rcyl = (r, h, bevel = Math.min(r, h / 2) * 0.15, seg = 32) => {
  const b = Math.min(bevel, r * 0.9, h * 0.45);
  const arc = (cx, cy, a0) => [1, 2, 3].map((i) => { const a = a0 + (i / 4) * (Math.PI / 2); return [cx + Math.cos(a) * b, cy + Math.sin(a) * b]; });
  const y0 = -h / 2;
  const y1 = h / 2;
  const pts = [[0, y0], [r - b, y0], ...arc(r - b, y0 + b, -Math.PI / 2), [r, y0 + b], [r, y1 - b], ...arc(r - b, y1 - b, 0), [r - b, y1], [0, y1]];
  return G.smooth(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));
};

// Outline (with optional holes) extruded along Z with a bevel, centred. Total depth stays `depth`.
G.extrudeB = (outline, depth, { bevel = depth * 0.12, segs = 2, holes = [] } = {}) => {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const b = Math.min(bevel, depth / 2 - 1e-6);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-6, depth - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: segs, curveSegments: 10 });
  geo.translate(0, 0, -(depth - 2 * b) / 2);
  geo.deleteAttribute('uv');
  return toCreasedNormals(geo, 0.6);
};

// Tube along a spline with a radius that may change along it. `radius` is a number or a function of t in 0..1.
G.sweep = (points, radius, { seg = 24, radial = 10, closed = false, caps = true } = {}) => {
  const curve = new THREE.CatmullRomCurve3(points.map(v3), closed, 'centripetal');
  const frames = curve.computeFrenetFrames(seg, closed);
  const rf = typeof radius === 'function' ? radius : () => radius;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const p = curve.getPointAt(t);
    const n = frames.normals[i];
    const bn = frames.binormals[i];
    const r = Math.max(1e-6, rf(t));
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      pos.push(p.x + r * (Math.cos(a) * n.x + Math.sin(a) * bn.x), p.y + r * (Math.cos(a) * n.y + Math.sin(a) * bn.y), p.z + r * (Math.cos(a) * n.z + Math.sin(a) * bn.z));
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      idx.push(a, b, a + radial, b, b + radial, a + radial);
    }
  }
  if (caps && !closed) {
    for (const [ring, flip] of [[0, true], [seg, false]]) {
      const c = pos.length / 3;
      const p = curve.getPointAt(ring / seg);
      pos.push(p.x, p.y, p.z);
      for (let j = 0; j < radial; j++) {
        const a = ring * radial + j;
        const b = ring * radial + ((j + 1) % radial);
        idx.push(...(flip ? [c, b, a] : [c, a, b]));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
};

// Value noise in 3D, seeded, for rocks, terrain, organs and anything that should not look machined.
export function noise3(seed = 1) {
  const h = (x, y, z) => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const f = (t) => t * t * (3 - 2 * t);
  return (x, y, z) => {
    const xi = Math.floor(x); const yi = Math.floor(y); const zi = Math.floor(z);
    const u = f(x - xi); const v = f(y - yi); const w = f(z - zi);
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
      l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v),
      w,
    ) * 2 - 1;
  };
}

// Moves every vertex along its normal by fn(x, y, z), then rebuilds the normals.
G.displace = (geo, fn) => {
  const g = mergeVertices((geo.deleteAttribute('uv'), geo), 1e-5);
  g.computeVertexNormals();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const d = fn(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d);
  }
  g.computeVertexNormals();
  return g;
};

// Lumpy sphere. `amp` is the bump height relative to the radius.
G.blob = (r, { seed = 1, amp = 0.15, freq = 2, ws = 28, hs = 20, squash = [1, 1, 1] } = {}) => {
  const nz = noise3(seed);
  const geo = G.displace(new THREE.SphereGeometry(r, ws, hs), (x, y, z) => nz((x / r) * freq + 11, (y / r) * freq, (z / r) * freq) * r * amp);
  geo.scale(...squash);
  return geo;
};

// Height field over x and z. fn(x, z) gives y. Open at the bottom, add a base separately.
G.terrain = (w, d, fn, { nx = 48, nz = 48 } = {}) => {
  const geo = new THREE.PlaneGeometry(w, d, nx, nz);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, fn(p.getX(i), p.getZ(i)));
  geo.deleteAttribute('uv');
  geo.computeVertexNormals();
  return geo;
};

// Per-vertex colour for wear, gradients and markings. fn(x, y, z, nx, ny, nz) returns a hex string or [r, g, b] in sRGB.
G.paint = (geo, fn) => {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const out = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = fn(p.getX(i), p.getY(i), p.getZ(i), n?.getX(i) ?? 0, n?.getY(i) ?? 1, n?.getZ(i) ?? 0);
    if (Array.isArray(v)) c.setRGB(v[0], v[1], v[2], THREE.SRGBColorSpace); else c.set(v);
    out.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  return geo;
};

// Text as thin boxes along a stroke font. Faces +Z, baseline at y=0, anchored by `align`.
G.text = (text, { size = 0.05, depth = size * 0.1, weight = size * 0.14, align = 'center' } = {}) => {
  const { segs, width } = layout(text);
  const k = size / 6;
  const ox = align === 'left' ? 0 : align === 'right' ? -width * k : (-width * k) / 2;
  const boxes = [];
  for (const [[x0, y0], [x1, y1]] of segs) {
    const dx = (x1 - x0) * k; const dy = (y1 - y0) * k;
    const len = Math.hypot(dx, dy) + weight;
    const b = new THREE.BoxGeometry(len, weight, depth);
    boxes.push(G.at(b, { p: [ox + (x0 * k + x1 * k) / 2, (y0 * k + y1 * k) / 2, 0], r: [0, 0, Math.atan2(dy, dx)] }));
  }
  if (!boxes.length) return new THREE.BoxGeometry(1e-4, 1e-4, 1e-4);
  const merged = mergeGeometries(boxes, false);
  merged.userData.width = width * k;
  return merged;
};

// Wraps geometry that lies in the XY plane (like text) around a vertical cylinder of radius R, centred on x=0, facing +Z.
G.bend = (geo, R) => {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / R;
    const rad = R + p.getZ(i);
    p.setXYZ(i, Math.sin(a) * rad, p.getY(i), Math.cos(a) * rad);
  }
  geo.computeVertexNormals();
  return geo;
};

// UV mapped shapes for decals: a flat plane and a band around a cylinder or cone (u runs round, v from bottom to top).
G.decalPlane = (w, h) => new THREE.PlaneGeometry(w, h);
G.decalBand = (r0, r1, h, arc = Math.PI * 2, seg = 32) => new THREE.LatheGeometry([new THREE.Vector2(r0, -h / 2), new THREE.Vector2(r1, h / 2)], seg, 0, arc);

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
  aluminium: { color: '#c7ccd1', rough: 0.42, metal: 1 },
  silver: { color: '#d4d7db', rough: 0.22, metal: 1 },
  gold: { color: '#e2b53c', rough: 0.25, metal: 1 },
  bronze: { color: '#9c6a3a', rough: 0.4, metal: 1 },
  ceramic: { color: '#f4f1ea', rough: 0.3, coat: 0.7 },
  tissue: { color: '#c9606a', rough: 0.45, coat: 0.3 },
  bone: { color: '#e8dfc8', rough: 0.7 },
  concrete: { color: '#9a9a96', rough: 0.95 },
  brick: { color: '#a4513a', rough: 0.9 },
  lava: { color: '#ff6a1a', rough: 0.8, emissive: '#ff4a00' },
  ice: { color: '#cfe8f5', alpha: 0.78, rough: 0.12, double: true },
  foam: { color: '#f4f1e6', rough: 1 },
};

export const PALETTE = {
  red: '#d6453d', orange: '#f0902b', yellow: '#f2cf2e', green: '#46a85a', teal: '#2a9d9a', blue: '#3b73d1', navy: '#243b7a',
  purple: '#7a4fb5', pink: '#e283b0', brown: '#8a5a36', grey: '#8c9097', white: '#f2f2f0', black: '#1b1c1f',
};

export function createItem(id, opts = {}) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  const buffer = doc.createBuffer();
  const scene = doc.createScene(id);
  const root = doc.createNode(id);
  scene.addChild(root);
  const mats = new Map();
  const names = new Set();
  const coatExt = doc.createExtension(KHRMaterialsClearcoat);
  const clips = [];
  // `unit` lets small things be written in micrometres or big things in kilometres. The root scale makes the file true size.
  if (opts.unit && opts.unit !== 1) root.setScale([opts.unit, opts.unit, opts.unit]);

  function std(color, o = {}) {
    const key = JSON.stringify([color, o]);
    if (mats.has(key)) return mats.get(key);
    const m = doc.createMaterial(o.name ?? `mat_${mats.size}`)
      .setBaseColorFactor([...srgbToLinear(color), o.alpha ?? 1])
      .setRoughnessFactor(o.rough ?? 0.6).setMetallicFactor(o.metal ?? 0).setDoubleSided(!!o.double);
    if (o.alpha !== undefined && o.alpha < 1) m.setAlphaMode('BLEND');
    if (o.emissive) m.setEmissiveFactor(srgbToLinear(o.emissive));
    if (o.coat) m.setExtension('KHR_materials_clearcoat', coatExt.createClearcoat().setClearcoatFactor(o.coat).setClearcoatRoughnessFactor(0.12));
    mats.set(key, m);
    return m;
  }

  // 'steel', 'liquid:#33aaff', 'plastic:red' or a raw hex colour. A trailing '!' makes the material double sided,
  // which cutaways need so the inside of a shell is visible.
  function mat(spec) {
    if (typeof spec !== 'string') return spec;
    const dbl = spec.endsWith('!');
    if (dbl) spec = spec.slice(0, -1);
    const S = (color, o) => std(color, dbl ? { ...o, double: true, name: `${o.name ?? 'mat'}_2s` } : o);
    if (FINISH[spec]) { const f = FINISH[spec]; return S(f.color, { ...f, name: spec }); }
    const [kind, c] = spec.includes(':') ? spec.split(':') : ['plastic', spec];
    const color = PALETTE[c] ?? c;
    if (kind === 'liquid') return S(color, { alpha: 0.7, rough: 0.08, double: true, name: 'liquid' });
    if (kind === 'glow') return S(color, { emissive: color, rough: 0.4, name: 'glow' });
    if (kind === 'metal') return S(color, { metal: 1, rough: 0.3, name: 'metal' });
    if (kind === 'matte') return S(color, { rough: 0.95, name: 'matte' });
    if (kind === 'glass') return S(color, { alpha: 0.3, rough: 0.05, double: true, name: 'tinted_glass' });
    if (kind === 'paint') return S(color, { rough: 0.4, coat: 0.8, name: 'paint' });
    if (kind === 'ceramic') return S(color, { rough: 0.3, coat: 0.7, name: 'ceramic' });
    if (kind === 'rubber') return S(color, { rough: 0.92, name: 'rubber' });
    if (kind === 'fabric') return S(color, { rough: 1, double: true, name: 'fabric' });
    if (kind === 'organic') return S(color, { rough: 0.5, coat: 0.25, name: 'organic' });
    if (kind === 'brushed') return S(color, { metal: 1, rough: 0.48, name: 'brushed_metal' });
    if (kind === 'wood') return S(color, { rough: 0.72, name: 'wood' });
    if (kind === 'translucent') return S(color, { alpha: 0.5, rough: 0.3, double: true, name: 'translucent' });
    return S(color, { rough: 0.45, name: 'plastic' });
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
    for (const key of ['p', 'r', 's']) if (Array.isArray(t[key]) && (t[key].length !== 3 || t[key].some((v) => !Number.isFinite(v)))) throw new Error(`bad ${key} ${JSON.stringify(t[key])} on ${node.getName() || 'node'}`);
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
    const col = g.getAttribute('color');
    if (col) prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(Float32Array.from(col.array)).setBuffer(buffer));
    const uv = g.getAttribute('uv');
    if (uv) prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(Float32Array.from(uv.array)).setBuffer(buffer));
    g.dispose();
    return doc.createMesh().addPrimitive(prim);
  }

  // Mesh node under parent. Unnamed by default so only part_ groups show up as addressable.
  function add(parent, geo, material, t = {}) {
    geo.deleteAttribute('uv');
    const node = doc.createNode('').setMesh(toMesh(geo, material));
    place(node, t);
    parent.addChild(node);
    return node;
  }

  const humanize = (n) => n.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

  // A part group holding one or more meshes. `label` and `info` end up in the node extras and the catalog.
  function part(name, parent = root, t = {}) {
    const node = group('part_' + name, parent, t);
    node.setExtras({ label: t.label ?? humanize(name), ...(t.info ? { info: t.info } : {}), ...(t.fixed ? { fixed: true } : {}) });
    return node;
  }

  // A part that moves about a real hinge or axle. The pivot node sits at `at` and is what animations drive, the part
  // inside it is offset back so geometry is still written in the parent's coordinates.
  function moving(name, parent = root, o = {}) {
    const at = o.at ?? [0, 0, 0];
    const pivot = group('pivot_' + name, parent, { p: at });
    const inner = part(name, pivot, { p: at.map((v) => 0 - v), label: o.label, info: o.info, fixed: o.fixed });
    return { pivot, part: inner };
  }

  function label(parent, text, t = {}, size = [0.06, 0.03], color = 'white') {
    const n = part('label', parent, t);
    n.setExtras({ label: text });
    add(n, G.box(size[0], size[1], 0.002), color);
    return n;
  }

  // Text as geometry, see font.mjs. Returns the mesh node.
  function text(parent, str, o = {}) {
    const geo = G.text(str, o);
    return add(parent, geo, o.mat ?? 'black', { p: o.p, r: o.r, s: o.s });
  }

  // A decal is a UV mapped mesh with a small baked PNG. Pass geometry from G.decalPlane or G.decalBand.
  async function decal(parent, art, geo, t = {}, o = {}) {
    const png = await renderDecal(art, o.res ?? 128);
    const key = 'decal:' + Buffer.from(png).toString('base64').slice(0, 64) + png.length;
    let m = mats.get(key);
    if (!m) {
      const tex = doc.createTexture(`decal_${mats.size}`).setImage(png).setMimeType('image/png');
      m = doc.createMaterial(`decal_${mats.size}`).setBaseColorTexture(tex).setAlphaMode('BLEND').setRoughnessFactor(o.rough ?? 0.6).setMetallicFactor(0).setDoubleSided(!!o.double);
      mats.set(key, m);
    }
    const node = doc.createNode('').setMesh(toMesh(geo, m));
    place(node, t);
    parent.addChild(node);
    return node;
  }

  // Authored animation named act_<id>. Each track drives one group node (never a mesh node, quantization rewrites those):
  // { node, move: [[time, [dx, dy, dz]]], rotate: [[time, [rx, ry, rz]]], scale: [[time, [sx, sy, sz]]] }.
  // Move and rotate values are relative to the node's rest pose, scale values are absolute so a part can grow from nothing.
  function clip(id, tracks) {
    const anim = doc.createAnimation(`act_${id}`);
    const acc = (type, arr) => doc.createAccessor().setType(type).setArray(Float32Array.from(arr)).setBuffer(buffer);
    const channel = (node, path, times, values) => {
      const sampler = doc.createAnimationSampler().setInput(acc('SCALAR', times)).setOutput(acc(path === 'rotation' ? 'VEC4' : 'VEC3', values)).setInterpolation('LINEAR');
      anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
    };
    for (const tr of tracks) {
      const n = tr.node;
      if (n.getMesh()) throw new Error(`clip ${id}: ${n.getName()} has a mesh, animate its pivot or part group instead`);
      if (tr.move) {
        const rest = n.getTranslation();
        channel(n, 'translation', tr.move.map((k) => k[0]), tr.move.flatMap((k) => [rest[0] + k[1][0], rest[1] + k[1][1], rest[2] + k[1][2]]));
      }
      if (tr.rotate) {
        const restQ = new THREE.Quaternion(...n.getRotation());
        let prev = null;
        const vals = [];
        for (const [, e] of tr.rotate) {
          const q = restQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)));
          if (prev && prev.dot(q) < 0) { q.x *= -1; q.y *= -1; q.z *= -1; q.w *= -1; }
          prev = q;
          vals.push(q.x, q.y, q.z, q.w);
        }
        channel(n, 'rotation', tr.rotate.map((k) => k[0]), vals);
      }
      if (tr.scale) channel(n, 'scale', tr.scale.map((k) => k[0]), tr.scale.flatMap((k) => k[1]));
    }
    clips.push(`act_${id}`);
    return anim;
  }

  return { doc, root, G, mat, std, group, part, moving, add, label, text, decal, clip, clips, place, PALETTE, humanize };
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
