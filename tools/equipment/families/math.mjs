import * as THREE from 'three';
import { G, ax, rng } from '../kit.mjs';

const base = { category: 'math', subjects: ['math'], grade: '3-5' };
const TONES = [['red', 'red', '#d6453d'], ['blue', 'blue', '#3b73d1'], ['green', 'green', '#46a85a'], ['yellow', 'yellow', '#f2cf2e']];

const edgeSegments = (geo) => {
  const e = new THREE.EdgesGeometry(geo, 1).attributes.position;
  const segs = [];
  for (let i = 0; i < e.count; i += 2) segs.push([new THREE.Vector3().fromBufferAttribute(e, i), new THREE.Vector3().fromBufferAttribute(e, i + 1)]);
  return segs;
};

const platonic = {
  ...base, id: 'platonic_solid', name: 'Platonic solid', count: 30, tags: ['platonic', 'polyhedron', 'solid', 'faces', 'edges', 'vertices', 'geometry', '3d shape'], effects: ['rotate_orbit'], grade: '6-8',
  axes: { kind: ax([['tetra', 'tetrahedron', 'tetra'], ['cube', 'cube', 'cube'], ['octa', 'octahedron', 'octa'], ['dodeca', 'dodecahedron', 'dodeca'], ['icosa', 'icosahedron', 'icosa']]), tone: ax(TONES.map(([k, l, c]) => [k, l, c])), finish: ax([['solid', 'solid', false], ['frame', 'edges and vertices', true]]) },
  build(b, p) {
    const r = 0.05;
    const geo = { tetra: () => G.tetra(r), cube: () => G.box(r * 1.15, r * 1.15, r * 1.15), octa: () => G.octa(r), dodeca: () => G.dodeca(r), icosa: () => G.icosa(r) }[p.kind]();
    const y = r * 1.1 + 0.01;
    if (!p.finish) { b.add(b.part('solid', b.root, { p: [0, y, 0] }), geo, `plastic:${p.tone}`); }
    else {
      const edges = []; const verts = new Map();
      for (const [a, c] of edgeSegments(geo)) {
        const d = c.clone().sub(a); const len = d.length();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
        const g = G.cyl(0.0022, 0.0022, len, 6); g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))); g.deleteAttribute('uv');
        edges.push(g);
        for (const v of [a, c]) verts.set(v.toArray().map((x) => x.toFixed(4)).join(','), v);
      }
      b.add(b.part('edges', b.root, { p: [0, y, 0] }), G.merge(edges), 'plastic:#d8d8d4');
      b.add(b.part('vertices', b.root, { p: [0, y, 0] }), G.merge([...verts.values()].map((v) => G.at(G.sphere(0.0065, 8, 6), { p: v.toArray() }))), `plastic:${p.tone}`);
    }
    b.add(b.part('stand'), G.cyl(0.04, 0.045, 0.006, 20), 'plastic:#2b2b30', { p: [0, 0.003, 0] });
  },
};

const baseTen = {
  ...base, id: 'base_ten_blocks', name: 'Base ten blocks', count: 24, tags: ['base ten', 'place value', 'hundreds', 'tens', 'ones', 'counting', 'blocks', 'number'], effects: [], grade: 'K-2',
  axes: { h: ax([['h0', '', 0], ['h1', '1 flat', 1], ['h2', '2 flats', 2]]), t: ax([['t0', '', 0], ['t2', '2 rods', 2], ['t5', '5 rods', 5], ['t9', '9 rods', 9]]), o: ax([['o1', '1 unit', 1], ['o4', '4 units', 4], ['o8', '8 units', 8]]) },
  title: (p) => `Base ten blocks: ${p.h.value * 100 + p.t.value * 10 + p.o.value}`,
  build(b, p) {
    let x = -0.1;
    const u = 0.01;
    for (let i = 0; i < p.h; i++) { b.add(b.part('flat'), G.box(0.1, u, 0.1), 'plastic:#3b73d1', { p: [x + 0.05, u / 2 + i * u * 1.05, 0] }); }
    if (p.h) x += 0.13;
    for (let i = 0; i < p.t; i++) b.add(b.part('rod'), G.box(u, 0.1, u), 'plastic:#46a85a', { p: [x + i * u * 1.4, 0.05, 0] });
    if (p.t) x += p.t * u * 1.4 + 0.03;
    for (let i = 0; i < p.o; i++) b.add(b.part('unit'), G.box(u, u, u), 'plastic:#f2cf2e', { p: [x + (i % 4) * u * 1.3, u / 2 + Math.floor(i / 4) * u * 1.2, 0] });
    b.add(b.part('mat'), G.box(0.45, 0.003, 0.15), 'plastic:#e8e4d8', { p: [0.04, -0.0015, 0] });
  },
};

const fraction = {
  ...base, id: 'fraction_circle', name: 'Fraction circle', count: 24, tags: ['fraction', 'circle', 'pie', 'denominator', 'numerator', 'parts of a whole', 'slices'], effects: ['explode_parts'], grade: '3-5',
  axes: { den: ax([['d2', 'halves', 2], ['d3', 'thirds', 3], ['d4', 'quarters', 4], ['d5', 'fifths', 5], ['d6', 'sixths', 6], ['d8', 'eighths', 8], ['d10', 'tenths', 10], ['d12', 'twelfths', 12]]), mode: ax([['one', 'one slice shaded', 'one'], ['most', 'all but one shaded', 'most'], ['apart', 'slices pulled apart', 'apart']]) },
  build(b, p) {
    const n = p.den; const R = 0.06; const t = 0.012;
    const mid = b.part('mat', b.root); b.add(mid, G.cyl(R * 1.15, R * 1.15, 0.004, 40), 'plastic:#e8e4d8', { p: [0, 0.002, 0] });
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2; const mid_ = a0 + Math.PI / n;
      const shaded = p.mode === 'one' ? i === 0 : p.mode === 'most' ? i > 0 : i % 2 === 0;
      const off = p.mode === 'apart' ? 0.012 : 0.0006;
      const sl = b.part('slice', b.root, { p: [Math.sin(mid_) * off, 0.004 + t / 2, Math.cos(mid_) * off] });
      b.add(sl, new THREE.CylinderGeometry(R, R, t, 4 + Math.ceil(24 / n) * 1, 1, false, a0, (Math.PI * 2) / n - 0.01), shaded ? 'plastic:#d6453d' : 'plastic:#f4d35e');
    }
  },
};

const abacus = {
  ...base, id: 'abacus', name: 'Abacus', count: 14, tags: ['abacus', 'counting', 'place value', 'beads', 'arithmetic', 'tens', 'number'], effects: [], grade: 'K-2',
  axes: { rods: ax([['r5', '5 rods', 5], ['r7', '7 rods', 7], ['r10', '10 rods', 10]]), seed: ax([['a', 'number A', 1], ['b', 'number B', 2], ['c', 'number C', 3], ['d', 'number D', 4], ['e', 'number E', 5]]), frame: ax([['wood', 'wooden', 'wood'], ['dark', 'dark wood', 'woodDark']]) },
  build(b, p, v) {
    const rand = rng(v.id); const n = p.rods; const W = n * 0.03 + 0.04; const H = 0.2;
    const fr = b.part('frame'); b.add(fr, G.box(W, 0.012, 0.03), p.frame, { p: [0, 0.006, 0] }); b.add(fr, G.box(W, 0.012, 0.03), p.frame, { p: [0, H, 0] });
    for (const sx of [-1, 1]) b.add(fr, G.box(0.012, H, 0.03), p.frame, { p: [sx * (W / 2 - 0.006), H / 2, 0] });
    const palette = ['plastic:#d6453d', 'plastic:#3b73d1', 'plastic:#f2cf2e', 'plastic:#46a85a'];
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + 0.035 + i * 0.03; const k = Math.floor(rand() * 10);
      const rod = b.part('rod', b.root, { p: [x, 0, 0] });
      b.add(rod, G.cyl(0.0012, 0.0012, H, 5), 'steel', { p: [0, H / 2, 0] });
      const beads = [];
      for (let j = 0; j < 9; j++) { const up = j < k ? 0 : 1; const y = up ? 0.02 + j * 0.0125 : H - 0.02 - (8 - j) * 0.0125; beads.push(G.at(G.sphere(0.0072, 8, 5), { p: [0, y, 0], s: [1, 0.85, 1] })); }
      b.add(rod, G.merge(beads), palette[i % 4]);
    }
  },
};

const solid = {
  ...base, id: 'geometric_solid', name: 'Geometric solid', count: 24, tags: ['solid', 'shape', '3d', 'cube', 'cylinder', 'cone', 'sphere', 'pyramid', 'prism', 'volume'], effects: ['rotate_orbit'],
  axes: { shape: ax([['cube', 'cube', 'cube'], ['cuboid', 'cuboid', 'cuboid'], ['cylinder', 'cylinder', 'cylinder'], ['cone', 'cone', 'cone'], ['sphere', 'sphere', 'sphere'], ['pyramid', 'square pyramid', 'pyramid'], ['prism', 'triangular prism', 'prism'], ['torus', 'torus', 'torus']]), tone: ax(TONES.slice(0, 3).map(([k, l, c]) => [k, l, c])) },
  build(b, p) {
    const c = `plastic:${p.tone}`; const s = b.part('solid');
    const y = 0.0;
    switch (p.shape) {
      case 'cube': b.add(s, G.box(0.07, 0.07, 0.07), c, { p: [0, 0.035, 0] }); break;
      case 'cuboid': b.add(s, G.box(0.1, 0.05, 0.06), c, { p: [0, 0.025, 0] }); break;
      case 'cylinder': b.add(s, G.cyl(0.03, 0.03, 0.08, 28), c, { p: [0, 0.04, 0] }); break;
      case 'cone': b.add(s, G.cone(0.04, 0.09, 28), c, { p: [0, 0.045, 0] }); break;
      case 'sphere': b.add(s, G.sphere(0.04, 28, 18), c, { p: [0, 0.04, 0] }); break;
      case 'pyramid': b.add(s, G.cone(0.05, 0.08, 4), c, { p: [0, 0.04, 0], r: [0, Math.PI / 4, 0] }); break;
      case 'prism': b.add(s, G.extrude([[-0.04, 0], [0.04, 0], [0, 0.07]], 0.09), c, { p: [0, y, 0] }); break;
      default: b.add(s, G.torus(0.032, 0.014, 14, 28), c, { p: [0, 0.046, 0], r: [Math.PI / 2, 0, 0] });
    }
  },
};

const TIMES = [[12, 0], [3, 0], [6, 30], [9, 15], [2, 45], [7, 20], [10, 10], [4, 50]];
const clock = {
  ...base, id: 'clock_model', name: 'Teaching clock', count: 16, tags: ['clock', 'time', 'hour', 'minute', 'hands', 'telling time', 'analog'], effects: ['rotate_orbit'], grade: 'K-2',
  axes: { time: ax(TIMES.map(([h, m]) => [`${h}_${String(m).padStart(2, '0')}`, `${h}:${String(m).padStart(2, '0')}`, [h, m]])), dial: ax([['blue', 'blue frame', 'plastic:#3b73d1'], ['red', 'red frame', 'plastic:#d6453d']]) },
  build(b, p) {
    const [h, m] = p.time; const R = 0.08;
    b.add(b.part('frame'), G.cyl(R * 1.1, R * 1.1, 0.02, 36), p.dial, { p: [0, R * 1.1 + 0.02, 0], r: [Math.PI / 2, 0, 0] });
    b.add(b.part('face', b.root, { p: [0, R * 1.1 + 0.02, 0.0105], r: [Math.PI / 2, 0, 0] }), G.cyl(R, R, 0.002, 36), 'white');
    const marks = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; marks.push(G.at(G.box(0.004, i % 3 === 0 ? 0.014 : 0.008, 0.001), { p: [Math.sin(a) * R * 0.85, Math.cos(a) * R * 0.85, 0], r: [0, 0, -a] })); }
    b.add(b.part('marks', b.root, { p: [0, R * 1.1 + 0.02, 0.0125] }), G.merge(marks), 'black');
    const ha = -((h % 12) / 12 + m / 720) * Math.PI * 2; const ma = -(m / 60) * Math.PI * 2;
    const hand = (name, len, w, ang, col) => { const hn = b.part(name, b.root, { p: [0, R * 1.1 + 0.02, 0.0135], r: [0, 0, ang] }); b.add(hn, G.box(w, len, 0.002), col, { p: [0, len / 2, 0] }); };
    hand('hour_hand', R * 0.5, 0.006, ha, 'black'); hand('minute_hand', R * 0.75, 0.004, ma, 'plastic:#d6453d');
    b.add(b.part('stand'), G.box(0.12, 0.012, 0.05), 'iron', { p: [0, 0.006, 0] });
  },
};

export const math = [platonic, baseTen, fraction, abacus, solid, clock];
