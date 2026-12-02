import { G } from './kit.mjs';

/**
 * Flaps of a skin that open like a peel, round a vertical axis (Y). The skin is a lathe profile [[r, y], ...] cut into `n` wedges
 * from `hingeY` upwards. Each wedge is its own part on its own pivot, hinged on the tangent line at `hingeY`, so a clip that
 * rotates the pivot about X folds the wedge outwards. `bend(geo)` and `bendPoint(p)` bend the whole skin the same way (a banana).
 * Returns { pivots, parts }.
 */
export function peelFlaps(b, parent, { n = 3, profile, hingeY, material, name = 'peel_flap', label = 'Peel flap', info, seg = 24, gap = 0.04, offset = 0, bend = null, bendPoint = (p) => p, smooth = 2 }) {
  const pivots = [];
  const parts = [];
  const rHinge = (() => { const pts = profile; for (let i = 1; i < pts.length; i++) if (pts[i][1] >= hingeY) { const [r0, y0] = pts[i - 1]; const [r1, y1] = pts[i]; return r0 + ((r1 - r0) * (hingeY - y0)) / Math.max(1e-6, y1 - y0); } return pts.at(-1)[0]; })();
  const top = profile.filter(([, y]) => y > hingeY);
  const start = [[rHinge, hingeY], ...top];
  for (let i = 0; i < n; i++) {
    const w = (Math.PI * 2) / n;
    const phi0 = offset + i * w + gap / 2;
    const phic = phi0 + (w - gap) / 2;
    let geo = G.profile(start, { seg, smooth, phiStart: phi0, phiLen: w - gap });
    if (bend) bend(geo);
    // Hinge point on the skin, in the bent skin's space.
    const hp = bendPoint([rHinge * Math.sin(phic), hingeY, rHinge * Math.cos(phic)]);
    const pivot = b.group(`pivot_${name}_${i + 1}`, parent, { p: hp, r: [0, phic, 0] });
    // Put the geometry in the pivot's own frame: undo the translation and the turn about Y.
    geo.translate(-hp[0], -hp[1], -hp[2]);
    geo.rotateY(-phic);
    geo.computeVertexNormals();
    const part = b.part(`${name}_${i + 1}`, pivot, { label: `${label} ${i + 1}`, info });
    b.add(part, geo, material);
    pivots.push(pivot);
    parts.push(`part_${name}_${i + 1}`);
  }
  return { pivots, parts };
}

/** Keys that open flaps one after another and hold them open: pivots turn about X by `angle`. */
export const openKeys = (angle, T = 2, stagger = 0.15, i = 0) => [[0, [0, 0, 0]], [Math.min(T - 0.5, 0.4 + i * stagger), [0, 0, 0]], [T, [angle, 0, 0]]];
