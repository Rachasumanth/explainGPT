import { G } from './kit.mjs';
import { rod } from './mech.mjs';

/**
 * A hydraulic ram in a plane (x, y) that swings about the z axis. The barrel is fixed to `A` on one body, the rod ends at `B0` on a body
 * that turns about `P` (both in the parent's frame). `pose(delta)` gives the clip tracks that keep the ram joined while that body turns
 * by `delta` radians. Geometry is written along +Y in the barrel's own frame.
 */
export function addRam(b, parent, name, { A, B0, P, r = 0.07, z = 0, label, info, color = '#2a2d31' }) {
  const L0 = Math.hypot(B0[0] - A[0], B0[1] - A[1]);
  const ang = (a, c) => Math.atan2(-(c[0] - a[0]), c[1] - a[1]);
  const phi0 = ang(A, B0);
  const cyl = b.group(`pivot_${name}_barrel`, parent, { p: [A[0], A[1], z], r: [0, 0, phi0] });
  const rodG = b.group(`pivot_${name}_rod`, cyl, {});
  const part = b.part(name, cyl, { label, info });
  b.add(part, G.cyl(r * 1.5, r * 1.5, L0 * 0.55, 14), b.std(color, { metal: 0.5, rough: 0.5, name: 'ram_barrel' }), { p: [0, L0 * 0.275, 0] });
  const rp = b.part(`${name}_rod`, rodG, { label: `${label} rod`, info: 'The shiny rod that slides out of the barrel. Oil pumped into one end pushes it out and oil into the other end pulls it back. The rod is chrome plated so the seals slide on it.' });
  b.add(rp, G.cyl(r * 0.8, r * 0.8, L0 * 0.6, 12), b.std('#d0d4da', { metal: 0.8, rough: 0.35, name: 'ram_rod' }), { p: [0, L0 * 0.7, 0] });
  const tracks = (poses) => {
    const rot = [];
    const mov = [];
    for (const [t, d] of poses) {
      const c = Math.cos(d);
      const s = Math.sin(d);
      const dx = B0[0] - P[0];
      const dy = B0[1] - P[1];
      const B = [P[0] + dx * c - dy * s, P[1] + dx * s + dy * c];
      rot.push([t, [0, 0, ang(A, B) - phi0]]);
      mov.push([t, [0, Math.hypot(B[0] - A[0], B[1] - A[1]) - L0, 0]]);
    }
    return [{ node: cyl, rotate: rot }, { node: rodG, move: mov }];
  };
  return { tracks, parts: [`part_${name}`, `part_${name}_rod`] };
}

/** Arrow-free helper for a pin joint: a short cylinder along Z. */
export const pin = (p, r = 0.1, len = 0.4) => G.cyl(r, r, len, 10).rotateX(Math.PI / 2).translate(...p);
export { rod };
