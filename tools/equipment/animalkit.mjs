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
