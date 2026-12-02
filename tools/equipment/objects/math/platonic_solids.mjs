import * as THREE from 'three';
import { rodGeo } from '../../chem.mjs';

// The five Platonic solids on plinths, metres. Each is a translucent shell with its edges and corners, and its dual
// solid sits inside it: the corners of the dual are the centres of the faces of the outer solid.
export const meta = {
  grade: '9-12',
  description: 'The five regular solids: tetrahedron, cube, octahedron, dodecahedron and icosahedron, each with its faces, edges and corners picked out, and its dual solid hiding inside. Cut them open to see the duals and read V - E + F = 2 off the plinths.',
};

const R = 0.075;
const PHI = (1 + Math.sqrt(5)) / 2;
const SPECS = [
  { id: 'tetrahedron', name: 'Tetrahedron', color: '#d6453d', geo: () => new THREE.TetrahedronGeometry(1), inr: 1 / 3, dual: 'tetrahedron', F: 4, V: 4, E: 6, info: 'Four triangles. It is the simplest solid, and the only one that is its own dual.' },
  { id: 'cube', name: 'Cube', color: '#3b73d1', geo: () => new THREE.BoxGeometry(2 / Math.sqrt(3), 2 / Math.sqrt(3), 2 / Math.sqrt(3)), inr: 1 / Math.sqrt(3), dual: 'octahedron', F: 6, V: 8, E: 12, info: 'Six squares, three meeting at every corner.' },
  { id: 'octahedron', name: 'Octahedron', color: '#46a85a', geo: () => new THREE.OctahedronGeometry(1), inr: 1 / Math.sqrt(3), dual: 'cube', F: 8, V: 6, E: 12, info: 'Eight triangles, four meeting at every corner. It looks like two square pyramids joined at their bases.' },
  { id: 'dodecahedron', name: 'Dodecahedron', color: '#9a5fd0', geo: () => new THREE.DodecahedronGeometry(1), inr: 0.7947, dual: 'icosahedron', F: 12, V: 20, E: 30, info: 'Twelve pentagons, three meeting at every corner.' },
  { id: 'icosahedron', name: 'Icosahedron', color: '#f0902b', geo: () => new THREE.IcosahedronGeometry(1), inr: 0.7947, dual: 'dodecahedron', F: 20, V: 12, E: 30, info: 'Twenty triangles, five meeting at every corner.' },
];
const SPEC = Object.fromEntries(SPECS.map((s) => [s.id, s]));

const key = (v) => `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`;

// Real edges (between faces that are not flat with each other), corners and one centre per face.
function analyse(geo0) {
  const geo = geo0.index ? geo0.toNonIndexed() : geo0;
  const p = geo.attributes.position;
  const tris = [];
  for (let i = 0; i < p.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(p, i);
    const c = new THREE.Vector3().fromBufferAttribute(p, i + 1);
    const d = new THREE.Vector3().fromBufferAttribute(p, i + 2);
    const n = c.clone().sub(a).cross(d.clone().sub(a)).normalize();
    tris.push({ v: [a, c, d], n });
  }
  const edgeMap = new Map();
  const verts = new Map();
  for (const t of tris) {
    t.v.forEach((v) => verts.set(key(v), v));
    for (let k = 0; k < 3; k++) {
      const a = t.v[k];
      const c = t.v[(k + 1) % 3];
      const ka = key(a);
      const kc = key(c);
      const ek = ka < kc ? `${ka}|${kc}` : `${kc}|${ka}`;
      if (!edgeMap.has(ek)) edgeMap.set(ek, { a, c, ns: [] });
      edgeMap.get(ek).ns.push(t.n);
    }
  }
  const edges = [...edgeMap.values()].filter((e) => e.ns.length < 2 || e.ns[0].dot(e.ns[1]) < 0.999);
  const planes = new Map();
  for (const t of tris) {
    const d = t.n.dot(t.v[0]);
    const k = `${Math.round(t.n.x * 500)},${Math.round(t.n.y * 500)},${Math.round(t.n.z * 500)},${Math.round(d * 500)}`;
    if (!planes.has(k)) planes.set(k, { n: t.n, d });
  }
  return { verts: [...verts.values()], edges, faces: [...planes.values()] };
}

const near = (list, v) => Math.min(...list.map((u) => u.distanceTo(v)));

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const info = SPECS.map((s) => ({ s, a: analyse(s.geo()) }));
  const byId = Object.fromEntries(info.map((i) => [i.s.id, i]));

  const plinth = b.part('plinths', root, { label: 'Plinths', info: 'Five stands, each with the number of faces, vertices (corners) and edges of its solid. For every one of them, vertices minus edges plus faces equals two, which is Euler\'s formula.', fixed: true });
  b.add(plinth, G.rbox(1.0, 0.014, 0.3, 0.004), 'iron', { p: [0, 0.007, 0] });
  const pivots = [];
  info.forEach(({ s, a }, i) => {
    const x = (i - 2) * 0.2;
    b.add(plinth, G.rbox(0.17, 0.034, 0.17, 0.006), b.std('#2f3540', { rough: 0.5, coat: 0.4, name: 'plinth' }), { p: [x, 0.031, 0] });
    b.add(plinth, G.text(s.name.toUpperCase(), { size: 0.0105, depth: 0.0008, weight: 0.0015 }), 'white', { p: [x, 0.036, 0.0855] });
    b.add(plinth, G.text(`F${s.F} V${s.V} E${s.E}`, { size: 0.0095, depth: 0.0008, weight: 0.0014 }), b.std('#9fd0ff', { emissive: '#5aa0e0', rough: 0.5, name: 'plinth_text' }), { p: [x, 0.019, 0.0855] });

    // Rest the solid on one face: rotate that face's normal to point down.
    const face = a.faces[0];
    const q = new THREE.Quaternion().setFromUnitVectors(face.n.clone().normalize(), new THREE.Vector3(0, -1, 0));
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
    const rot = (v) => v.clone().applyMatrix4(m).multiplyScalar(R);
    const rise = 0.048 + s.inr * R;
    const pv = b.group(`pivot_${s.id}`, root, { p: [x, rise, 0] });
    pivots.push(pv);

    const faces = b.part(`${s.id}_faces`, pv, { label: `${s.name} faces`, info: `${s.info} It has ${s.F} faces.` });
    const geo = s.geo();
    geo.deleteAttribute('uv');
    geo.applyMatrix4(m);
    geo.scale(R, R, R);
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.computeVertexNormals();
    b.add(faces, g, b.std(s.color, { alpha: 0.5, rough: 0.2, coat: 0.6, double: true, name: `${s.id}_glass` }));

    const edges = b.part(`${s.id}_edges`, pv, { label: `${s.name} edges`, info: `The ${s.E} edges, where two faces meet.` });
    b.add(edges, G.merge(a.edges.map((e) => rodGeo(rot(e.a).toArray(), rot(e.c).toArray(), 0.0017, 6))), 'white');
    const verts = b.part(`${s.id}_vertices`, pv, { label: `${s.name} corners`, info: `The ${s.V} vertices, or corners, where edges meet.` });
    b.add(verts, G.merge(a.verts.map((v) => G.at(G.sphere(0.0036, 10, 8), { p: rot(v).toArray() }))), b.std('#f2cf2e', { rough: 0.3, coat: 0.6, name: 'corner' }));

    // Dual inside: its corners sit at the centres of this solid's faces
    const d = SPEC[s.dual];
    const dgeo = d.geo();
    const targets = a.faces.map((f) => f.n.clone().normalize().multiplyScalar(s.inr));
    let best = null;
    for (const [axis, ang] of [[[0, 0, 1], 0], [[0, 0, 1], Math.PI / 2], [[0, 0, 1], -Math.PI / 2], [[0, 1, 0], Math.PI / 2], [[1, 0, 0], Math.PI / 2]]) {
      const rm = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...axis), ang);
      const dv = analyse(d.geo()).verts.map((v) => v.clone().applyMatrix4(rm).multiplyScalar(s.inr));
      const err = Math.max(...dv.map((v) => near(targets, v)));
      if (!best || err < best.err) best = { err, rm };
    }
    dgeo.deleteAttribute('uv');
    dgeo.applyMatrix4(best.rm);
    dgeo.scale(s.inr * R, s.inr * R, s.inr * R);
    dgeo.applyMatrix4(m);
    const dg = dgeo.index ? dgeo.toNonIndexed() : dgeo;
    dg.computeVertexNormals();
    const dual = b.part(`${s.id}_dual`, pv, { label: `${s.name}'s dual`, info: `The ${d.name} that fits inside. Put a point at the centre of every face of the ${s.name.toLowerCase()} and join neighbours: you get a ${d.name.toLowerCase()}. Faces and corners swap places between a solid and its dual.` });
    b.add(dual, dg, b.std(d.color, { rough: 0.35, coat: 0.5, name: `${d.id}_dual` }));
  });

  const board = b.part('euler_board', root, { label: 'Euler\'s formula', info: 'Vertices minus edges plus faces is always 2 for these solids: for the cube, 8 - 12 + 6 = 2. Count any of the five and you get the same answer.', fixed: true });
  b.add(board, G.rbox(0.5, 0.07, 0.008, 0.002), b.std('#14181f', { rough: 0.6, name: 'board' }), { p: [0, 0.19, -0.13] });
  b.add(board, G.text('V - E + F = 2', { size: 0.036, depth: 0.003, weight: 0.0055 }), b.std('#f2cf2e', { emissive: '#c09a10', rough: 0.5, name: 'euler_text' }), { p: [0, 0.172, -0.124] });
  b.add(board, G.cyl(0.004, 0.004, 0.16, 8), 'steel', { p: [-0.2, 0.09, -0.13] });
  b.add(board, G.cyl(0.004, 0.004, 0.16, 8), 'steel', { p: [0.2, 0.09, -0.13] });

  b.clip('spin', pivots.map((node, i) => ({ node, rotate: Array.from({ length: 9 }, (_, k) => [(k / 8) * 8, [0, (k / 8) * Math.PI * 2 * (i % 2 ? -1 : 1), 0]]) })));
}

const faces = SPECS.map((s) => `part_${s.id}_faces`);
const duals = SPECS.map((s) => `part_${s.id}_dual`);
const edges = SPECS.map((s) => `part_${s.id}_edges`);
export const actions = [
  { id: 'spin', label: 'Turn them', description: 'All five solids turn on their plinths so every face and corner can be seen.', parts: faces, durationSec: 8, loop: true, reversible: true },
  { id: 'show_duals', label: 'Show the duals', description: 'Outlines the solid inside each one. The cube holds an octahedron, the dodecahedron an icosahedron, and the tetrahedron holds a smaller upside-down tetrahedron.', parts: duals, durationSec: 2, loop: true, reversible: true, effects: duals.map((part) => ({ id: 'highlight_outline', part })) },
  { id: 'count_edges', label: 'Count the edges', description: 'Points out the edges of each solid in turn: 6, 12, 12, 30 and 30.', parts: edges, durationSec: 2.5, loop: false, reversible: true, effects: edges.map((part) => ({ id: 'label_pop', part })) },
  { id: 'euler', label: 'Euler\'s formula', description: 'Points at the plinths and the board: vertices minus edges plus faces is 2 for every one of the five.', parts: ['part_plinths', 'part_euler_board'], durationSec: 2, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_euler_board' }, { id: 'glow_pulse', part: 'part_euler_board' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices every solid in half so that the dual hiding inside each one is clear.', parts: [...faces, ...duals], params: { shell: faces, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
