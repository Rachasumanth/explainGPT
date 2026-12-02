import { rng } from './kit.mjs';

// Shared pieces for the biology, human body and animal objects: a display stand, colour mixing and a branching tree
// generator for airways, vessels, roots, dendrites and coral.

export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function rotateAbout(v, axis, ang) {
  const k = norm(axis);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
}

/**
 * A branching tree of tubes as geometries to merge. Each branch splits into `kids` children turned by `spread` radians
 * about a random axis, shorter by `shrink`, thinner by `thin`. `pull` bends every branch towards a direction (gravity,
 * light), `wobble` adds a sideways kink.
 */
export function branchTree(G, { from, dir, len: L, r, depth, spread = 0.6, shrink = 0.72, thin = 0.68, kids = 2, seed = 1, pull, pullK = 0.2, wobble = 0.15, radial = 6, seg = 6, minR = 0.02 }) {
  const rand = rng(`tree-${seed}`);
  const out = [];
  const grow = (p, d, l, rr, level) => {
    const side = norm(cross(d, [rand() - 0.5, rand() - 0.5, rand() - 0.5]));
    const mid = add(add(p, mul(d, l * 0.5)), mul(side, l * wobble * (rand() - 0.5) * 2));
    let end = add(p, mul(d, l));
    if (pull) end = add(end, mul(norm(pull), l * pullK));
    const rEnd = Math.max(minR, rr * thin);
    out.push(G.sweep([p, mid, end], (t) => rr + (rEnd - rr) * t, { seg, radial, caps: false }));
    if (level <= 0) return;
    const nd = norm(sub(end, p));
    const axis0 = norm(cross(nd, [rand() - 0.5, rand() - 0.5 + 0.2, rand() - 0.5]));
    for (let i = 0; i < kids; i++) {
      const ang = kids === 1 ? (rand() - 0.5) * spread : spread * (i / (kids - 1) - 0.5) * 2;
      const roll = (i * Math.PI * 2) / kids;
      grow(end, norm(rotateAbout(nd, rotateAbout(axis0, nd, roll + rand() * 0.6), ang)), l * shrink * (0.85 + rand() * 0.3), rEnd, level - 1);
    }
  };
  grow(from, norm(dir), L, r, depth);
  return out;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Round base and a post, for models that sit on a stand. The post is at `x`, `z`, the arm top at `top`. */
export function displayStand(b, { radius = 8, top = 5, x = 0, z = 0, color = '#2f3540', label = 'Stand', info = 'A base that holds the model so every side can be seen.' } = {}) {
  const { G } = b;
  const stand = b.part('stand', b.root, { label, info, fixed: true });
  const t = radius * 0.12;
  b.add(stand, G.rcyl(radius, t, t * 0.3, 40), b.std(color, { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, t / 2, 0] });
  b.add(stand, G.cyl(radius * 0.11, radius * 0.16, top - t, 16), 'steel', { p: [x, t + (top - t) / 2, z] });
  b.add(stand, G.rcyl(radius * 0.28, radius * 0.07, radius * 0.02, 24), 'steel', { p: [x, top, z] });
  return stand;
}

/** Pivot that scales about a centre. Parts go in `inner`, which holds them in the parent's coordinates. */
export function pivotAt(b, parent, name, c) {
  const pivot = b.group(`pivot_${name}`, parent, { p: c });
  return { pivot, inner: b.group('', pivot, { p: c.map((v) => 0 - v) }) };
}

/** Smooth ellipsoid, centred on the origin, `s` the three half-axes. */
export const ovoid = (G, s, o = {}) => G.blob(1, { amp: 0, ws: o.ws ?? 28, hs: o.hs ?? 20, squash: s, ...o });

/**
 * Splits one indexed geometry into `n` geometries by a function of each triangle's centre, keeping the shared normals and
 * colours so the seams stay smooth. Used to cut one folded surface into named lobes.
 */
export function splitGeo(geo, n, classify) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const col = geo.attributes.color;
  const idx = geo.index.array;
  const groups = Array.from({ length: n }, () => ({ map: new Map(), p: [], n: [], c: [], i: [] }));
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]; const b2 = idx[t + 1]; const c = idx[t + 2];
    const k = classify((pos.getX(a) + pos.getX(b2) + pos.getX(c)) / 3, (pos.getY(a) + pos.getY(b2) + pos.getY(c)) / 3, (pos.getZ(a) + pos.getZ(b2) + pos.getZ(c)) / 3);
    const g = groups[k];
    for (const v of [a, b2, c]) {
      if (!g.map.has(v)) {
        g.map.set(v, g.p.length / 3);
        g.p.push(pos.getX(v), pos.getY(v), pos.getZ(v));
        g.n.push(nor.getX(v), nor.getY(v), nor.getZ(v));
        if (col) g.c.push(col.getX(v), col.getY(v), col.getZ(v));
      }
      g.i.push(g.map.get(v));
    }
  }
  const Cls = geo.constructor;
  return groups.map((g) => {
    const out = new Cls();
    out.setAttribute('position', new pos.constructor(new Float32Array(g.p), 3));
    out.setAttribute('normal', new pos.constructor(new Float32Array(g.n), 3));
    if (col) out.setAttribute('color', new pos.constructor(new Float32Array(g.c), 3));
    out.setIndex(g.i);
    return out;
  });
}

export const smoothstep = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
