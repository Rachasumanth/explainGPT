// Reusable compound shapes shared by several families.
import * as THREE from 'three';
import { G } from './kit.mjs';

// Arrow along +Y from the origin, as one merged geometry.
export function arrowGeo(len, r = 0.004) {
  const head = Math.min(len * 0.35, r * 6);
  return G.merge([G.at(G.cyl(r, r, len - head, 8), { p: [0, (len - head) / 2, 0] }), G.at(G.cone(r * 2.2, head, 10), { p: [0, len - head / 2, 0] })]);
}

// Arrow pointing from `from` towards `to`.
export function arrowBetween(b, parent, from, to, color = 'red', r = 0.004) {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const len = Math.hypot(...d);
  const ang = Math.atan2(d[0], d[1]);
  return b.add(parent, arrowGeo(len, r), color, { p: from, r: [0, 0, -ang + (d[2] ? 0 : 0)] });
}

export function helixPoints(radius, pitch, turns, perTurn = 14, y0 = 0) {
  const pts = [];
  const n = Math.round(turns * perTurn);
  for (let i = 0; i <= n; i++) { const a = (i / perTurn) * Math.PI * 2; pts.push([Math.cos(a) * radius, y0 + (i / n) * pitch * turns, Math.sin(a) * radius]); }
  return pts;
}

// Gear outline in XY with `teeth` teeth, extruded to `thick`.
export function gearGeo(teeth, ro, ri, thick) {
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2; const w = (Math.PI * 2) / teeth;
    for (const [da, r] of [[0.0, ri], [0.15, ro], [0.5, ro], [0.65, ri]]) pts.push([Math.cos(a + da * w) * r, Math.sin(a + da * w) * r]);
  }
  return G.extrude(pts, thick);
}

// Lens as a lathe profile (axis along Y). back/front are the sag of each face at the centre, positive bulging outward.
export function lensGeo(radius, front, back, rim = 0.002, steps = 8, seg = 28) {
  const sag = (c, r) => c * (1 - (r / radius) ** 2);
  const pts = [];
  for (let i = 0; i <= steps; i++) { const r = (radius * i) / steps; pts.push([r, -rim - sag(back, r)]); }
  pts.push([radius, rim]);
  for (let i = steps; i >= 0; i--) { const r = (radius * i) / steps; pts.push([r, rim + sag(front, r)]); }
  return G.lathe(pts, seg);
}

// Spherical patch around +Y, used for continents on a globe.
export function capGeo(r, halfAngle, ws = 10, hs = 4) {
  return new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, halfAngle);
}

// Points of a closed ellipse in the XY plane.
export function ellipse(rx, ry, n = 20) {
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * rx, Math.sin(a) * ry, 0]; });
}
