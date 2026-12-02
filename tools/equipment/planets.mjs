import * as THREE from 'three';
import { noise3 } from './kit.mjs';
import { splitGeo } from './anatomy.mjs';
import { grid } from './shapes.mjs';

// Shared builder for the planets. One unit is a thousand kilometres (meta.unit 1e6), so every planet is at true size. Sizes of
// features are true as well, except where an info text says a feature is drawn taller than it is. The planet sits on a
// small stand, tilted by its real axis tilt, with the layers inside it so a cutaway can open it.

export const orient = (n) => [Math.atan2(n[2], n[1]), 0, -Math.asin(n[0])];
export const dirOf = (lon, lat) => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
export const mixc = (a, c, t) => a.map((v, i) => v + (c[i] - v) * Math.min(1, Math.max(0, t)));
export const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
export const hexRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** Colour bands by latitude: stops are [sinLat, [r,g,b]], blended smoothly. */
export function bandColor(stops, s) {
  if (s <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (s <= stops[i][0]) return mixc(stops[i - 1][1], stops[i][1], smooth(stops[i - 1][0], stops[i][0], s));
  return stops.at(-1)[1];
}

export function buildPlanet(b, o) {
  const { G } = b;
  const R = o.R;
  const flat = o.flat ?? 1;
  const nz = noise3(o.seed ?? 3);
  const rootNode = b.root;
  const baseT = R * 0.08;
  const rod = o.rod ?? R * 0.45;
  const Y = baseT + rod + R * flat;
  const stand = b.part('stand', rootNode, { label: 'Stand', info: 'A base and a post with a ring cradle that hold the planet at its real axis tilt. Planets float in space and are held by nothing.', fixed: true });
  b.add(stand, G.rcyl(R * 0.85, baseT, baseT * 0.3, 40), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, baseT / 2, 0] });
  b.add(stand, G.cyl(R * 0.045, R * 0.06, rod + 0.02 * R, 14), 'steel', { p: [0, baseT + rod / 2, 0] });
  b.add(stand, G.torus(R * 0.3, R * 0.035, 8, 28), 'steel', { p: [0, baseT + rod, 0], r: [Math.PI / 2, 0, 0] });

  const tilt = b.group('pivot_tilt', rootNode, { p: [0, Y, 0], r: [o.tiltX ?? 0, o.yaw ?? 0, o.tilt] });
  const spin = b.group('pivot_spin', tilt, {});
  const s3 = [1, flat, 1];
  const body = (r, seg = [64, 44], opt = {}) => G.blob(r, { seed: o.seed ?? 3, amp: opt.amp ?? 0, freq: 2, ws: seg[0], hs: seg[1], squash: s3 });

  // Outer surface, optionally cut into belts and zones that can slide past each other.
  const surfaceNode = o.bands ? null : b.part(o.surface.id ?? 'surface', spin, { label: o.surface.label, info: o.surface.info });
  const sg = body(R, [72, 48], { amp: o.surface.amp ?? 0.002 });
  G.paint(sg, (x, y, z) => o.surface.paint(x, y, z, nz));
  const surfMat = b.std('#ffffff', { rough: o.surface.rough ?? 0.6, coat: o.surface.coat, double: true, name: o.surface.name ?? 'planet_surface' });
  const moversA = [];
  if (o.bands) {
    const parts = splitGeo(sg, 2, (x, y, z) => { const s = y / (R * flat); return o.bands.isBelt(s) ? 0 : 1; });
    const mk = (i, spec) => {
      const mv = b.moving(spec.id, spin, { at: [0, 0, 0], label: spec.label, info: spec.info });
      b.add(mv.part, parts[i], surfMat);
      moversA.push(mv.pivot);
    };
    mk(0, o.bands.belt);
    mk(1, o.bands.zone);
  } else b.add(surfaceNode, sg, surfMat);

  const shell = o.bands ? [`part_${o.bands.belt.id}`, `part_${o.bands.zone.id}`] : [`part_${o.surface.id ?? 'surface'}`];
  const spinParts = [...shell];
  const extra = o.features ? o.features({ b, G, spin, tilt, R, flat, nz, Y, body, shell, spinParts, movers: moversA }) : {};

  // Layers inside, outer to inner. The innermost stays whole in a cutaway.
  o.layers.forEach((l, i) => {
    const node = b.part(l.id, spin, { label: l.label, info: l.info });
    b.add(node, G.sphere(R * l.r, 40, 28), b.std(l.color, { rough: l.rough ?? 0.55, emissive: l.emissive, coat: l.coat, alpha: l.alpha, double: true, name: `layer_${l.id}` }), { s: s3 });
    if (i < o.layers.length - 1) shell.push(`part_${l.id}`);
    spinParts.push(`part_${l.id}`);
  });

  let atm = null;
  if (o.atmosphere) {
    const a = o.atmosphere;
    atm = { id: a.id ?? 'atmosphere' };
    const holder = a.spin ? b.group('pivot_haze', tilt, {}) : tilt;
    const node = b.part(atm.id, holder, { label: a.label, info: a.info });
    const g = G.sphere(R * (a.scale ?? 1.03), 44, 30);
    if (a.paint) G.paint(g, (x, y, z) => a.paint(x, y, z, nz));
    b.add(node, g, b.std(a.paint ? '#ffffff' : a.color, { rough: 0.3, alpha: a.alpha ?? 0.2, double: true, name: 'haze' }), { s: s3 });
    shell.push(`part_${atm.id}`);
    atm.pivot = a.spin ? holder : null;
  }

  const axisPv = b.moving('axis', tilt, { at: [0, 0, 0], label: 'Axis', info: `The line the planet spins on. ${o.axisInfo ?? ''}`.trim() });
  b.add(axisPv.part, G.cyl(R * 0.02, R * 0.02, R * flat * 2.8, 8), b.std('#f2cf2e', { emissive: '#d6a010', name: 'axis' }));
  b.add(axisPv.part, G.cone(R * 0.06, R * 0.16, 10), b.std('#f2cf2e', { emissive: '#d6a010', name: 'axis' }), { p: [0, R * flat * 1.46, 0] });
  b.place(axisPv.pivot, { p: [0, 0, 0], s: 0.001 });

  const T = o.spinSec ?? 9;
  const dir = o.spinDir ?? 1;
  const turns = o.turns ?? 1;
  const k = 6;
  b.clip('spin', [
    { node: spin, rotate: Array.from({ length: k + 1 }, (_, i) => [(T * i) / k, [0, dir * turns * Math.PI * 2 * (i / k), 0]]) },
    ...(o.spinExtra?.(atm) ?? []),
  ]);
  b.clip('show_axis', [{ node: axisPv.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
  if (o.bands) {
    const amp = o.bands.amp ?? 0.25;
    const wob = (sg2) => Array.from({ length: 9 }, (_, i) => [i * 0.75, [0, sg2 * amp * Math.sin((i * Math.PI) / 2), 0]]);
    b.clip('bands_flow', [{ node: moversA[0], rotate: wob(1) }, { node: moversA[1], rotate: wob(-1) }]);
  }
  return { tilt, spin, Y, shell, spinParts, atm, axisPv, movers: moversA, extra, T };
}

/** The three actions every planet has. `extra` are appended. */
export function planetActions(o) {
  const shell = o.shell;
  return [
    { id: 'spin', label: o.spinLabel ?? 'Spin', description: o.spinText, parts: o.spinParts, durationSec: o.T ?? 9, loop: true, reversible: true },
    { id: 'cutaway', label: o.cutLabel ?? 'Open the planet', description: o.cutText, parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
    { id: 'show_axis', label: 'Show axis', description: o.axisText, parts: ['part_axis'], durationSec: 0.8, loop: true, reversible: true, params: { clipLoop: false } },
    ...(o.extra ?? []),
  ];
}

/** Craters as a dark floor cap and a raised rim, laid on the surface along a golden spiral. Returns { floors, rims }. */
export function craters(G, R, { n = 40, min = 0.02, spread = 0.07, seed = 1 } = {}) {
  const floors = [];
  const rims = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + seed;
    const y = 1 - (i + 0.5) / (n / 2);
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    const nn = [Math.cos(a) * rr, y, Math.sin(a) * rr];
    const ang = min + (((i * 7 + seed) % 5) / 5) * spread;
    const size = R * Math.sin(ang);
    floors.push(G.at(new THREE.SphereGeometry(R * 1.003, 16, 3, 0, Math.PI * 2, 0, ang), { r: orient(nn) }));
    rims.push(G.at(G.at(G.torus(size, size * 0.12, 5, 18), { r: [Math.PI / 2, 0, 0] }), { p: nn.map((v) => v * R * Math.cos(ang) * 1.003), r: orient(nn) }));
  }
  return { floors: G.merge(floors), rims: G.merge(rims) };
}

/**
 * An oval patch lying on the planet's surface at lon/lat, `a` units wide east-west and `c` units tall north-south (half
 * axes). `colorAt(rho, theta)` gives the colour, rho 0 at the centre and 1 at the edge. `flat` squashes the poles.
 */
export function spotPatch(G, R, flat, lon, lat, a, c, colorAt, { lift = 1.003, nu = 40, nv = 8 } = {}) {
  const n = dirOf(lon, lat);
  const e = [Math.cos(lon), 0, -Math.sin(lon)];
  const nr = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
  const g = grid(nu, nv, (u, v) => {
    const th = u * Math.PI * 2;
    const rho = v;
    const p = [0, 1, 2].map((k) => n[k] + e[k] * (a / R) * rho * Math.cos(th) + nr[k] * (c / R) * rho * Math.sin(th));
    const l = Math.hypot(...p);
    return [(p[0] / l) * R * lift, (p[1] / l) * R * lift * flat, (p[2] / l) * R * lift];
  });
  const col = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) col.push(...colorAt(j / nv, (i / nu) * Math.PI * 2));
  const cc = new THREE.Color();
  const out = new Float32Array(col.length);
  for (let k = 0; k < col.length; k += 3) { cc.setRGB(col[k], col[k + 1], col[k + 2], THREE.SRGBColorSpace); out.set([cc.r, cc.g, cc.b], k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

/** Flat ring from r0 to r1 in the XZ plane. `colorAt(r, angle)` gives rgb. Use a double sided material. */
export function ringDisc(G, r0, r1, colorAt, { nu = 96, nv = 8 } = {}) {
  const g = grid(nu, nv, (u, v) => { const r = r0 + (r1 - r0) * v; const a = u * Math.PI * 2; return [Math.cos(a) * r, 0, Math.sin(a) * r]; });
  G.paint(g, (x, y, z) => colorAt(Math.hypot(x, z), Math.atan2(z, x)));
  return g;
}

/** Rod through the centre of `parent` that starts hidden (scale 0.001) and grows with the clip `show_axis`. */
export function axisRod(b, parent, half, info) {
  const { G } = b;
  const ax = b.moving('axis', parent, { at: [0, 0, 0], label: 'Axis', info });
  b.add(ax.part, G.cyl(half * 0.012, half * 0.012, half * 2, 8), b.std('#f2cf2e', { emissive: '#d6a010', name: 'axis' }));
  b.add(ax.part, G.cone(half * 0.04, half * 0.1, 10), b.std('#f2cf2e', { emissive: '#d6a010', name: 'axis' }), { p: [0, half, 0] });
  b.place(ax.pivot, { p: [0, 0, 0], s: 0.001 });
  b.clip('show_axis', [{ node: ax.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
  return ax;
}
export const SHOW_AXIS = (text) => ({ id: 'show_axis', label: 'Show axis', description: text, parts: ['part_axis'], durationSec: 0.8, loop: true, reversible: true, params: { clipLoop: false } });
