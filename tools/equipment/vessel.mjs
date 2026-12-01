// Shared helpers for glassware: a lathe profile for the glass and a clipped copy of it for the liquid.
import { G } from './kit.mjs';

export const LIQUIDS = [
  ['water', 'water', '#8cc8ff', 'H2O'],
  ['copper_sulfate', 'copper sulfate', '#2f6fe0', 'CuSO4'],
  ['hcl', 'dilute acid', '#e8e26a', 'HCl'],
  ['naoh', 'base solution', '#b7e3e8', 'NaOH'],
  ['kmno4', 'permanganate', '#8a2fa8', 'KMnO4'],
  ['indicator', 'red indicator', '#d63a4a', 'pH'],
  ['chlorophyll', 'plant extract', '#3fa854', 'chl'],
  ['oil', 'oil', '#e9b83a', 'oil'],
];

// Keep the part of a profile below `level`, interpolating the cut so the liquid surface sits exactly at that height.
export function clipProfile(profile, level, shrink = 0.94) {
  const out = [[0, profile[0][1] + 0.001]];
  for (let i = 0; i < profile.length; i++) {
    const [r, y] = profile[i];
    if (y <= level) { if (i > 0 || r > 0) out.push([r * shrink, Math.max(y, profile[0][1] + 0.001)]); continue; }
    const [pr, py] = profile[i - 1] ?? [r, y];
    const t = (level - py) / (y - py || 1);
    out.push([(pr + (r - pr) * t) * shrink, level]);
    break;
  }
  const last = out[out.length - 1];
  if (last[1] < level) out.push([last[0], level]);
  out.push([0, level]);
  return out;
}

// Adds glass + liquid parts to `parent`. Returns the profile height used for the liquid.
export function vessel(b, parent, profile, { liquid, fill = 0.5, glass = 'glass', seg = 28 }) {
  const top = profile[profile.length - 1][1];
  const v = b.part('vessel', parent);
  b.add(v, G.lathe(profile, seg), glass);
  if (liquid && fill > 0) {
    const l = b.part('liquid', parent);
    b.add(l, G.lathe(clipProfile(profile, top * fill), seg), `liquid:${liquid}`);
  }
  return top;
}

// Short tick arcs on the front of the vessel, merged into one mesh. Long ticks every fifth mark.
export function graduations(b, parent, radius, y0, y1, n, o = {}) {
  const geos = [];
  for (let i = 0; i < n; i++) {
    const y = y0 + ((y1 - y0) * i) / Math.max(1, n - 1);
    const arc = (i % 5 === 0 ? 0.9 : 0.5);
    const t = 0.0004;
    geos.push(G.lathe([[radius, y - t], [radius * 1.012, y - t], [radius * 1.012, y + t], [radius, y + t]], 6, -arc / 2, arc));
  }
  const part = b.part('marks', parent);
  b.add(part, G.merge(geos), o.color ?? 'black');
  return part;
}
