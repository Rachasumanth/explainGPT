import { grid } from './shapes.mjs';
import { mixc, smooth, hexRGB } from './planets.mjs';

// Small helpers shared by the animal objects.

/** Smooth ellipsoid with half axes rx, ry, rz centred on the origin. */
export const ell = (G, rx, ry, rz, o = {}) => G.blob(1, { amp: o.amp ?? 0, seed: o.seed ?? 1, freq: o.freq ?? 2, ws: o.ws ?? 20, hs: o.hs ?? 14, squash: [rx, ry, rz] });

/** A tube through points whose radius runs from r0 to r1. */
export const limb = (G, pts, r0, r1 = r0, o = {}) => G.sweep(pts, (t) => r0 + (r1 - r0) * t, { seg: o.seg ?? 10, radial: o.radial ?? 6, caps: true });

/** Piecewise smooth radius R(theta) from knots [[deg, R], ...]. */
export function radial(knots) {
  return (th) => {
    const d = (th * 180) / Math.PI;
    if (d <= knots[0][0]) return knots[0][1];
    for (let i = 1; i < knots.length; i++) if (d <= knots[i][0]) { const [a0, r0] = knots[i - 1]; const [a1, r1] = knots[i]; const t = (d - a0) / (a1 - a0); return r0 + (r1 - r0) * (t * t * (3 - 2 * t)); }
    return knots.at(-1)[1];
  };
}

/**
 * A thin fan-shaped wing lying in the XZ plane (x out, z forward) from a base point, between angles th0 and th1 (radians, from +x
 * towards +z), with outline radius R(theta). `colorAt(rho, theta)` gives rgb with rho the fraction of the radius.
 */
export function wingFan(G, { base = [0, 0], th0, th1, R, side = 1, colorAt, lift = 0, nu = 40, nv = 14 }) {
  const g = grid(nu, nv, (u, v) => {
    const th = th0 + (th1 - th0) * u;
    const r = R(th) * v;
    return [base[0] + side * Math.cos(th) * r, lift * v * v * R(th), base[1] + Math.sin(th) * r];
  });
  G.paint(g, (x, y, z) => {
    const px = side * (x - base[0]);
    const pz = z - base[1];
    const th = Math.atan2(pz, px);
    const rho = Math.min(1, Math.hypot(px, pz) / Math.max(1e-6, R(th)));
    return colorAt(rho, th);
  });
  return g;
}

export { mixc, smooth, hexRGB };

import * as THREE from 'three';

/** Value of a smooth envelope from knots [[t, v], ...], t in 0..1. */
export const envelope = (knots) => (t) => {
  for (let i = 1; i < knots.length; i++) if (t <= knots[i][0]) { const [t0, v0] = knots[i - 1]; const [t1, v1] = knots[i]; const u = (t - t0) / (t1 - t0); return v0 + (v1 - v0) * u * u * (3 - 2 * u); }
  return knots.at(-1)[1];
};

/**
 * Skin of a streamlined animal lying along X with its nose at +L/2, centred on y = cy. `env(t)` is the size from 0 at the nose to 1 at
 * the deepest point, `hh` the half height above the axis, `belly` the ratio below it, `hw` the half width. `paint(x, y, z, t, u)` gives
 * the colour with u from -1 (belly) to 1 (back).
 */
export function streamBody(G, { L, cy, env, hh, hw, belly = 0.88, ns = 64, nr = 24, paint }) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= ns; i++) {
    const t = i / ns;
    const e = Math.max(env(t), 0.0001);
    for (let k = 0; k < nr; k++) {
      const a = (k / nr) * Math.PI * 2;
      const s = Math.sin(a);
      pos.push(L / 2 - L * t, cy + (s > 0 ? hh : hh * belly) * e * s, hw * e * Math.cos(a));
    }
  }
  for (let i = 0; i < ns; i++) for (let k = 0; k < nr; k++) { const a = i * nr + k; const c = i * nr + ((k + 1) % nr); idx.push(a, a + nr, c, c, a + nr, c + nr); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (paint) G.paint(g, (x, y, z) => { const t = (L / 2 - x) / L; const e = Math.max(env(t), 0.05); const u = Math.max(-1, Math.min(1, (y - cy) / (hh * e * ((y - cy) > 0 ? 1 : belly)))); return paint(x, y, z, t, u); });
  return g;
}

/** A thin fin or fluke from a 2D outline in the XY plane, thickness `d`, bevelled. */
export const fin = (G, outline, d = 0.3) => G.extrudeB(outline, d, { bevel: d * 0.3 });
