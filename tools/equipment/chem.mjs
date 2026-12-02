import * as THREE from 'three';
import { G } from './kit.mjs';

// Ball-and-stick molecules and crystals, written in angstroms (unit 1e-10). Used by the chemistry objects that are
// just atoms and bonds; the glassware objects are written by hand.

export const ELEMENTS = {
  H: { name: 'Hydrogen', r: 0.34, vdw: 1.2, color: '#f4f4f2' },
  C: { name: 'Carbon', r: 0.5, vdw: 1.7, color: '#34363c' },
  N: { name: 'Nitrogen', r: 0.48, vdw: 1.55, color: '#3b5fd1' },
  O: { name: 'Oxygen', r: 0.46, vdw: 1.52, color: '#d6322d' },
  Na: { name: 'Sodium', r: 0.7, vdw: 2.3, color: '#8a63c8' },
  Cl: { name: 'Chlorine', r: 0.9, vdw: 1.75, color: '#3fb560' },
};

const V = (a) => new THREE.Vector3(...a);

/** Cylinder between two points, already positioned so it can be merged. */
export function rodGeo(a, c, r, seg = 10) {
  const d = V(c).sub(V(a));
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return G.at(G.cyl(r, r, len, seg), { p: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], r: [e.x, e.y, e.z] });
}

/** Geometry for one bond of order 1 to 3, as parallel sticks. */
export function bondGeo(a, c, order = 1, r = 0.1) {
  if (order === 1) return [rodGeo(a, c, r)];
  const d = V(c).sub(V(a)).normalize();
  const side = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const off = d.clone().cross(side).normalize().multiplyScalar(order === 2 ? 0.13 : 0.18);
  const rr = r * 0.72;
  const shifts = order === 2 ? [-1, 1] : [-1, 0, 1];
  return shifts.map((s) => rodGeo([a[0] + off.x * s, a[1] + off.y * s, a[2] + off.z * s], [c[0] + off.x * s, c[1] + off.y * s, c[2] + off.z * s], rr));
}

const sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
const len = (a) => Math.hypot(...a);

/**
 * Builds a molecule on a display stand. spec: { atoms: [[el, x, y, z]], bonds: [[i, j, order]], names?: string[] }.
 * Every atom is a moving part (pivot at its centre) so it can vibrate along its bond.
 * Returns what a custom object needs to add more.
 */
export function buildMolecule(b, spec, o = {}) {
  const { atoms, bonds } = spec;
  const cen = atoms.reduce((s, a) => [s[0] + a[1], s[1] + a[2], s[2] + a[3]], [0, 0, 0]).map((v) => v / atoms.length);
  const pos = atoms.map((a) => [a[1] - cen[0], a[2] - cen[1], a[3] - cen[2]]);
  const ext = Math.max(...pos.map((p, i) => len(p) + ELEMENTS[atoms[i][0]].r));
  const baseR = Math.max(1.6, ext * 0.85);
  const Y = ext + 0.9;
  const at = pos.map((p) => [p[0], p[1] + Y, p[2]]);
  const root = b.root;

  const stand = b.part('stand', root, { label: 'Stand', info: 'A base that holds the model up. A real molecule has no stand and is far too small to see.', fixed: true });
  b.add(stand, G.rcyl(baseR, 0.2, 0.05, 40), 'iron', { p: [0, 0.1, 0] });
  // The rod ends in the atom nearest the middle of the lowest layer, so the model looks held and not floating.
  const low = Math.min(...at.map((p) => p[1]));
  const hold = at.filter((p) => p[1] < low + 1.2).sort((a, c) => Math.hypot(a[0], a[2]) - Math.hypot(c[0], c[2]))[0];
  b.add(stand, G.cyl(0.07, 0.07, hold[1] - 0.1, 10), 'steel', { p: [hold[0], (hold[1] - 0.1) / 2 + 0.1, hold[2]] });

  const bondPart = b.part('bonds', root, { label: o.bondLabel ?? 'Bonds', info: o.bondInfo ?? 'The sticks are covalent bonds, where two atoms share electrons. A double stick is a double bond.' });
  const sticks = [];
  for (const [i, j, order = 1] of bonds) sticks.push(...bondGeo(at[i], at[j], order));
  if (sticks.length) b.add(bondPart, G.merge(sticks), b.std('#b9bec6', { rough: 0.35, metal: 0.4, name: 'bond' }));

  const counts = {};
  const pivots = [];
  atoms.forEach(([el], i) => {
    const E = ELEMENTS[el];
    counts[el] = (counts[el] ?? 0) + 1;
    const same = atoms.filter((a) => a[0] === el).length;
    const nm = spec.names?.[i] ?? `${E.name.toLowerCase()}${same > 1 ? '_' + counts[el] : ''}`;
    const label = spec.labels?.[i] ?? `${E.name} atom${same > 1 ? ' ' + counts[el] : ''}`;
    const info = spec.infos?.[el] ?? `${E.name}, symbol ${el}.`;
    const m = b.moving(nm, root, { at: at[i], label, info });
    b.add(m.part, G.sphere(E.r, 28, 18), b.std(E.color, { rough: 0.3, coat: 0.6, name: `atom_${el}` }), { p: at[i] });
    pivots.push(m.pivot);
  });

  // Space-filling shell, hidden until asked for.
  let cloud = null;
  if (o.cloud !== false) {
    const pv = b.group('pivot_cloud', root, { p: [0, Y, 0], s: 0.001 });
    const part = b.part('electron_cloud', pv, { label: 'Electron cloud', info: 'The space the electrons fill. The atoms are not hard balls: their clouds overlap where they are bonded, and this shape is what other molecules actually feel.' });
    b.add(part, G.merge(at.map((p, i) => G.at(G.sphere(ELEMENTS[atoms[i][0]].vdw * 0.82, 28, 18), { p: [p[0], p[1] - Y, p[2]] }))), b.std('#7fb8ff', { alpha: 0.38, rough: 0.2, double: true, name: 'cloud' }));
    cloud = { pivot: pv, part };
    b.clip('show_cloud', [{ node: pv, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
  }

  // Each atom swings along the line from the centre, the lightest ones furthest.
  const tracks = pivots.map((pv, i) => {
    const d = pos[i];
    const l = len(d) || 1;
    const amp = (atoms[i][0] === 'H' ? 0.16 : 0.07) * (len(d) < 0.01 ? 0 : 1);
    const dir = len(d) < 0.01 ? [0, 0, 0] : d.map((v) => (v / l) * amp);
    const keys = [0, 0.15, 0.3, 0.45, 0.6].map((t, k) => [t, k % 2 === 0 ? [0, 0, 0] : dir.map((v) => v * (k === 1 ? 1 : -1))]);
    keys[4] = [0.6, [0, 0, 0]];
    return { node: pv, move: keys };
  });
  b.clip('vibrate', tracks);
  return { at, pos, Y, ext, pivots, bondPart, cloud, atoms, stand };
}

export const vibrateAction = { id: 'vibrate', label: 'Vibrate', description: 'The atoms move back and forth along their bonds. Bonds are more like springs than rigid sticks, and they always vibrate.', durationSec: 0.6, loop: true, reversible: true };
export const cloudAction = { id: 'show_cloud', label: 'Electron cloud', description: 'A translucent shell grows round the atoms to show the space their electrons fill.', parts: ['part_electron_cloud'], durationSec: 0.8, loop: false, reversible: true };

/** A complete object from one spec: meta, build and actions. */
export function moleculeObject(spec) {
  return {
    meta: { grade: spec.grade ?? '6-8', unit: 1e-10, description: spec.description },
    async build(b) { buildMolecule(b, spec); },
    actions: [
      { ...vibrateAction, parts: [] },
      cloudAction,
      ...(spec.extraActions ?? []),
    ].map((a) => (a.id === 'vibrate' ? { ...a, parts: spec.vibrateParts ?? ['part_bonds'] } : a)),
  };
}

// Nearest-neighbour bonds for a list of points: every pair closer than `max`.
export function neighbourBonds(points, max, order = 1) {
  const out = [];
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) if (len(sub(points[i], points[j])) < max) out.push([i, j, typeof order === 'function' ? order(i, j) : order]);
  return out;
}

/** Arrow along +Y from the origin as one geometry. */
export function arrowGeo(len, r = 0.004) {
  const head = Math.min(len * 0.35, r * 6);
  return G.merge([G.at(G.cyl(r, r, len - head, 8), { p: [0, (len - head) / 2, 0] }), G.at(G.cone(r * 2.2, head, 10), { p: [0, len - head / 2, 0] })]);
}

/**
 * Centres a network of atoms on a display stand and returns where they ended up. `points` are [x, y, z] in angstroms.
 * The caller adds the atoms and bonds as parts, because each network groups them differently.
 */
export function networkStand(b, points, { gap = 0.9 } = {}) {
  const cen = [0, 1, 2].map((k) => (Math.max(...points.map((p) => p[k])) + Math.min(...points.map((p) => p[k]))) / 2);
  const rel = points.map((p) => [p[0] - cen[0], p[1] - cen[1], p[2] - cen[2]]);
  const lowest = Math.min(...rel.map((p) => p[1]));
  const lift = 0.4 + gap - lowest;
  const at = rel.map((p) => [p[0], p[1] + lift, p[2]]);
  const ext = Math.max(...rel.map((p) => Math.hypot(p[0], p[2])));
  const stand = b.part('stand', b.root, { label: 'Stand', info: 'A base that holds the model up. The real thing has no stand and is far too small to see.', fixed: true });
  b.add(stand, G.rcyl(Math.max(1.8, ext * 0.8), 0.4, 0.08, 40), 'iron', { p: [0, 0.2, 0] });
  b.add(stand, G.cyl(0.08, 0.08, gap + 0.2, 10), 'steel', { p: [0, 0.4 + (gap + 0.2) / 2 - 0.1, 0] });
  return { at, lift, stand, top: Math.max(...at.map((p) => p[1])), ext };
}

export const atomMat = (b, el = 'C') => b.std(ELEMENTS[el].color, { rough: 0.3, coat: 0.6, name: `atom_${el}` });
export const stickMat = (b) => b.std('#b9bec6', { rough: 0.35, metal: 0.4, name: 'bond' });
