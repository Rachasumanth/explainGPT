// Shared pieces for machines and structures: struts between two points, gears, springs, rings of bolts and the
// slider-crank maths. They only call the kit, so an object file stays about the object.
import * as THREE from 'three';
import { G } from './kit.mjs';

const Y = new THREE.Vector3(0, 1, 0);

/** Placement (position and euler) that stands a Y-axis shape of length |b - a| on the segment a..b. */
export function along(a, b) {
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize());
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return { len, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [e.x, e.y, e.z] };
}

/** Round rod from a to b. */
export function rod(a, b, r, seg = 8) {
  const t = along(a, b);
  return G.at(G.cyl(r, r, t.len, seg), { p: t.p, r: t.r });
}

/** Rectangular bar from a to b, `w` wide in x and `h` deep in z before it is turned. */
export function bar(a, b, w, h) {
  const t = along(a, b);
  return G.at(G.box(w, t.len, h), { p: t.p, r: t.r });
}

/** Spur gear, axis along Y, centred. `ro` is the tip radius, tooth depth is a fifth of it. */
export function gear(teeth, ro, w, { hole = 0, bevel = Math.min(w * 0.15, ro * 0.02), web = 0 } = {}) {
  const ri = ro * 0.82;
  const pitch = (Math.PI * 2) / teeth;
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * pitch;
    for (const [da, r] of [[0, ri], [0.14, ro], [0.44, ro], [0.58, ri]]) pts.push([Math.cos(a + da * pitch) * r, Math.sin(a + da * pitch) * r]);
  }
  const holes = [];
  if (hole) holes.push(Array.from({ length: 14 }, (_, k) => [Math.cos(-(k / 14) * Math.PI * 2) * hole, Math.sin(-(k / 14) * Math.PI * 2) * hole]));
  // Spokes or lightening holes: `web` holes on a circle between hub and rim
  for (let k = 0; k < web; k++) {
    const a = (k / web) * Math.PI * 2;
    const c = (hole + ri) / 2;
    const hr = (ri - hole) * 0.28;
    holes.push(Array.from({ length: 10 }, (_, j) => [Math.cos(a) * c + Math.cos(-(j / 10) * Math.PI * 2) * hr, Math.sin(a) * c + Math.sin(-(j / 10) * Math.PI * 2) * hr]));
  }
  return G.at(G.extrudeB(pts, w, { bevel, holes }), { r: [Math.PI / 2, 0, 0] });
}

/** Coil spring along Y from y=0 to y=h. */
export function coil(r, h, turns, wire, { seg = 8 } = {}) {
  const n = Math.max(24, Math.round(turns * 14));
  const pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [Math.cos(t * turns * Math.PI * 2) * r, t * h, Math.sin(t * turns * Math.PI * 2) * r]; });
  return G.sweep(pts, wire, { seg: n * 2, radial: seg, caps: true });
}

/** Points of a helix around Y, for tubes and windings. */
export function helix(r, h, turns, y0 = 0, perTurn = 14) {
  const n = Math.round(turns * perTurn);
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [Math.cos(t * turns * Math.PI * 2) * r, y0 + t * h, Math.sin(t * turns * Math.PI * 2) * r]; });
}

/** `n` copies of a geometry made by fn(angle, index) around the Y axis. */
export function ringOf(n, fn) {
  return G.merge(Array.from({ length: n }, (_, i) => fn((i / n) * Math.PI * 2, i)));
}

/** Hex bolt heads on a circle of radius R at height y, axis along Y. */
export function boltCircle(n, R, y, r = 0.01, h = 0.006) {
  return ringOf(n, (a) => G.at(G.cyl(r, r, h, 6), { p: [Math.cos(a) * R, y, Math.sin(a) * R] }));
}

/** Slider-crank: crank radius cr, rod length L, crank angle th. Offset of the slider from where it is at th=0, along the axis. */
export function sliderOffset(cr, L, th) {
  return cr * (Math.cos(th) - 1) - (Math.sqrt(L * L - cr * cr * Math.sin(th) ** 2) - L);
}
/** Tilt of the connecting rod at crank angle th. */
export function rodTilt(cr, L, th) {
  return Math.asin((cr * Math.sin(th)) / L);
}

/** Keyframes [time, value] for `steps` samples of one cycle of length T, fn(angle) gives the value. */
export function cycle(T, steps, fn, turns = 1) {
  return Array.from({ length: steps + 1 }, (_, k) => [(k / steps) * T, fn((k / steps) * turns * Math.PI * 2)]);
}

/** Steady rotation about one axis (0 x, 1 y, 2 z) by `turns` full turns in T seconds. */
export function spin(T, axis, turns = 1, dir = 1, steps = 8) {
  return cycle(T, steps, (a) => { const v = [0, 0, 0]; v[axis] = dir * a; return v; }, turns);
}

/** Straight pipe through a list of waypoints with rounded corners (spline). */
export function pipe(points, r, { seg = 24, radial = 12 } = {}) {
  return G.sweep(points, r, { seg, radial });
}

/** Arrow from a to b as one merged geometry: shaft plus cone head. */
export function arrow(a, b, r = 0.12) {
  const t = along(a, b);
  const head = Math.min(t.len * 0.4, r * 6);
  const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
  const mid = (len, off) => [a[0] + dir.x * off, a[1] + dir.y * off, a[2] + dir.z * off];
  const shaft = rod(a, mid(0, t.len - head), r, 8);
  const tip = along(mid(0, t.len - head), b);
  return G.merge([shaft, G.at(G.cone(r * 2.4, head, 12), { p: tip.p, r: tip.r })]);
}

/** Water surface and river bed in a box, centred on x=0. Returns the part. */
export function river(b, parent, { w, d, y = 2, bed = 0 }) {
  const part = b.part('river', parent, { label: 'River', info: 'Water the bridge crosses. The span has to clear it so boats can pass and floods do not touch the deck.', fixed: true });
  b.add(part, G.box(w, y - bed, d), b.std('#6f5a3f', { rough: 1, name: 'river_bed' }), { p: [0, (y + bed) / 2 - 0.05, 0] });
  b.add(part, G.box(w, 0.1, d), b.mat('water'), { p: [0, y, 0] });
  return part;
}

/** A box truck, 8 m long, driving along +X, wheels on y=0 of the returned pivot. */
export function truck(b, parent, name = 'truck', color = '#d6453d') {
  const piv = b.group(`pivot_${name}`, parent);
  const part = b.part(name, piv, { label: 'Truck', info: 'A heavy truck. The load of a moving vehicle is what the bridge is designed for.' });
  b.add(part, G.rbox(5.2, 2.6, 2.5, 0.15), b.std('#f2f2f0', { rough: 0.5, name: 'cargo' }), { p: [-0.9, 2.2, 0] });
  b.add(part, G.rbox(2.1, 2.1, 2.5, 0.25), b.std(color, { rough: 0.35, coat: 0.7, name: 'cab' }), { p: [2.8, 1.95, 0] });
  b.add(part, G.rbox(0.1, 0.9, 2.0, 0.05), b.mat('glass'), { p: [3.85, 2.6, 0] });
  b.add(part, G.rbox(8.0, 0.3, 2.3, 0.1), 'iron', { p: [0.3, 0.75, 0] });
  b.add(part, G.merge([-2.8, -1.4, 2.8].flatMap((x) => [-1.2, 1.2].map((z) => G.at(G.rcyl(0.55, 0.4, 0.1, 16), { p: [x, 0.55, z], r: [Math.PI / 2, 0, 0] })))), 'rubber');
  return { pivot: piv, part };
}
