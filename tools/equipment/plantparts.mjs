// Plant pieces shared by the leaf, flower and seedling objects.

/** Pointed leaf outline along +Y from the base to the tip, `wid` wide at the widest. */
export function leafOutline(len, wid, { n = 14, belly = 0.4, point = 0.85 } = {}) {
  const half = (t) => (wid / 2) * Math.sin(Math.PI * Math.pow(t, 1 - belly * 0.8)) ** point;
  const left = [];
  const right = [];
  for (let i = 0; i <= n; i++) { const t = i / n; left.push([-half(t), t * len]); right.push([half(t), t * len]); }
  return [...left, ...right.reverse().slice(1, -1)];
}

/** Blade lying flat (normal +Y), base at the origin, tip along +Z. */
export function bladeGeo(G, len, wid, thick = 0.12, o = {}) {
  const geo = G.extrudeB(leafOutline(len, wid, o), thick, { bevel: thick * 0.3, segs: 1 });
  return G.at(geo, { r: [Math.PI / 2, 0, 0], s: [1, 1, 1] });
}

/** Midrib and side veins as thin tubes on the upper face of a blade made by bladeGeo. */
export function veinsGeo(G, len, wid, thick = 0.12, n = 7) {
  const y = thick / 2 + 0.01;
  const out = [G.sweep([[0, y, 0], [0, y, len * 0.5], [0, y, len * 0.93]], (t) => 0.1 * (1 - 0.75 * t) + 0.015, { seg: 10, radial: 6 })];
  for (let i = 1; i <= n; i++) {
    const t = 0.08 + (i / (n + 1)) * 0.78;
    const hw = (wid / 2) * 0.8 * Math.sin(Math.PI * Math.pow(t + 0.1, 0.65)) ** 0.85;
    for (const s of [-1, 1]) out.push(G.sweep([[0, y, t * len], [s * hw * 0.5, y, (t + 0.07) * len], [s * hw, y, (t + 0.17) * len]], 0.04, { seg: 5, radial: 4 }));
  }
  return G.merge(out);
}

/** A chloroplast at p: lens-shaped envelope with stacks of thylakoid discs inside. Scale s. */
export function addChloroplast(b, parent, p, s = 1, rot = [0, 0, 0]) {
  const { G } = b;
  const g = b.group('', parent, { p, s, r: rot });
  b.add(g, G.sphere(1, 22, 14), b.std('#5dbb5a', { alpha: 0.35, rough: 0.2, coat: 0.5, double: true, name: 'chloroplast' }), { s: [1.7, 1, 1] });
  const discs = [];
  for (const [x, z] of [[-0.8, 0.2], [-0.2, -0.3], [0.4, 0.25], [0.95, -0.1], [0.1, 0.4]]) for (let k = 0; k < 5; k++) discs.push(G.at(G.rcyl(0.2, 0.06, 0.02, 12), { p: [x, -0.2 + k * 0.1, z] }));
  b.add(g, G.merge(discs), b.std('#2f8a3a', { rough: 0.4, coat: 0.3, name: 'thylakoid' }));
  b.add(g, G.sweep([[-0.8, 0, 0.2], [-0.2, 0.05, -0.3], [0.4, 0, 0.25], [0.95, 0.05, -0.1]], 0.025, { seg: 10, radial: 4 }), b.std('#7bd070', { rough: 0.4, name: 'lamella' }));
  return g;
}
