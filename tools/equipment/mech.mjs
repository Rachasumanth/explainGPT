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
