import * as THREE from 'three';

// Bone shapes shared by the skeleton, spine, rib cage, skull, hand, knee and the animal skeletons. Everything is
// built in the object's own unit, with the bone material from the kit palette.

/** Long bone along +Y from 0 to L: knobbly ends, a narrower shaft with a slight waist. */
export function longBone(G, L, rs, re, { seg = 10, smooth = 1 } = {}) {
  const k = Math.min(re, L * 0.25);
  const pts = [[0, 0], [re * 0.55, 0.02 * L], [re, k * 0.55], [re * 0.9, k * 1.3], [rs * 1.5, L * 0.17], [rs * 1.05, L * 0.34], [rs, L * 0.5], [rs * 1.05, L * 0.66], [rs * 1.5, L * 0.83], [re * 0.9, L - k * 1.3], [re, L - k * 0.55], [re * 0.55, 0.98 * L], [0, L]];
  return G.profile(smooth ? pts : [pts[0], pts[2], pts[5], pts[6], pts[7], pts[10], pts[12]], { seg, smooth });
}

/** Moves and turns a geometry that stands on +Y so it runs from `a` to `b`. */
export function between(G, geo, a, b, roll = 0) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return G.at(geo, { p: a, r: [e.x, e.y + roll, e.z] });
}
export const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** A bone of length L from a to b as ready geometry. */
export const boneBetween = (G, a, b, rs, re) => between(G, re < 0.8 ? longBone(G, dist(a, b), rs, re, { seg: 6, smooth: 0 }) : longBone(G, dist(a, b), rs, re), a, b);

/** Skull facing +Z with the centre of the cranium at the origin, 17 cm tall. Returns geometries by part. */
export function skullGeos(G) {
  const cranium = G.blob(1, { seed: 4, amp: 0.012, ws: 26, hs: 18, squash: [6.9, 6.2, 8.4] });
  const face = [];
  const add = (g, t) => face.push(G.at(g, t));
  add(G.rbox(7.6, 5.4, 5.0, 1.2, 2), { p: [0, -4.6, 6.0] });
  add(G.rbox(5.6, 4.0, 3.0, 1.0, 2), { p: [0, -2.5, 6.9] });
  for (const s of [-1, 1]) {
    add(G.torus(2.1, 0.5, 8, 22), { p: [s * 2.9, 0.2, 7.0], r: [0, 0.2 * s, 0] });
    add(G.sweep([[s * 5.0, -2.2, 6.0], [s * 6.6, -1.8, 3], [s * 7.0, -1.2, -0.5]], 0.45, { seg: 8, radial: 6 }), {});
    add(G.rbox(1.6, 1.4, 1.2, 0.4, 1), { p: [s * 5.5, -3.6, 5.2] });
  }
  return { cranium, face: G.merge(face) };
}

export function mandibleGeo(G) {
  const pts = [];
  for (const s of [-1, 1]) {
    const side = [[s * 6.2, 0.2, -1.2], [s * 6.0, -3.5, -1.0], [s * 5.0, -7.2, 0.2], [s * 3.8, -8.4, 3.6], [s * 1.8, -8.6, 6.0]];
    pts.push(G.sweep(side, (t) => 0.8 - 0.2 * t, { seg: 18, radial: 8 }));
    pts.push(G.at(G.rbox(1.0, 1.8, 0.7, 0.2, 1), { p: [s * 6.4, 1.2, -1.2] }));
  }
  pts.push(G.sweep([[-1.8, -8.6, 6.0], [0, -8.9, 6.6], [1.8, -8.6, 6.0]], 0.8, { seg: 6, radial: 8 }));
  return G.merge(pts);
}

/** Row of teeth along an arch, merged. `y` is the height of the biting edge, `up` -1 for the lower row. */
export function teethGeo(G, { y, r = 3.4, zc = 4.0, up = 1, n = 8 }) {
  const teeth = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n - 0.5) * 2.5;
    const front = Math.abs(i - (n - 1) / 2) < 2;
    teeth.push(G.at(G.rbox(front ? 0.75 : 1.0, 1.1, front ? 0.7 : 1.0, 0.18, 1), { p: [Math.sin(a) * r, y + up * 0.5, zc + Math.cos(a) * r * 0.95 + (r - 3.4) * 0.3], r: [0, a, 0] }));
  }
  return G.merge(teeth);
}

/** One vertebra: body, arch with a spinous process and two side processes. Faces +Z, body at the front. Size by `s`. */
export function vertebraGeo(G, s = 1, { spine = 1, wide = 1 } = {}) {
  const parts = [];
  parts.push(G.at(G.rcyl(1.55 * s * wide, 1.2 * s, 0.35 * s, 12), { p: [0, 0, 0.7 * s] }));
  parts.push(G.at(G.torus(0.85 * s, 0.28 * s, 5, 10, Math.PI * 1.55), { p: [0, 0, -0.4 * s], r: [Math.PI / 2, 0, Math.PI * 1.22] }));
  parts.push(G.at(G.cone(0.32 * s, 2.1 * s * spine, 6), { p: [0, -0.2 * s, -2.1 * s * spine / 1.2 - 0.6 * s], r: [-Math.PI / 2 - 0.35, 0, 0] }));
  for (const sd of [-1, 1]) parts.push(G.at(G.rbox(1.4 * s * wide, 0.5 * s, 0.5 * s, 0.15 * s, 1), { p: [sd * 1.9 * s * wide, 0, -0.8 * s], r: [0, sd * 0.4, 0] }));
  return G.merge(parts);
}

/** Rib i of 12 on the +X side as geometry. `scale` sizes the whole cage. */
export function ribGeo(G, i, s = 1) {
  const bell = 0.62 + 0.38 * Math.sin(((i + 0.8) / 12) * Math.PI);
  const w = 8 * bell * s;
  const d = 6.2 * (0.7 + 0.3 * bell) * s;
  const y = -i * 1.75 * s;
  const drop = (2.2 + i * 0.35) * s;
  const pts = [[0.9 * s, y + 0.4 * s, -d * 0.82], [w * 0.55, y, -d * 0.7], [w, y - drop * 0.25, -d * 0.1], [w * 0.88, y - drop * 0.6, d * 0.55], [w * 0.5, y - drop, d * 0.95]];
  const geo = G.sweep(pts, (t) => 0.34 * s * (1 - 0.25 * t), { seg: 9, radial: 5 });
  const cart = i < 10 ? G.sweep([pts[4], [w * 0.26, y - drop - 0.6 * s, d * 1.02], [0.9 * s, y - drop * 0.8 - 0.9 * s - (i > 6 ? i * 0.12 * s : 0), d * 1.02]], 0.2 * s, { seg: 4, radial: 4 }) : null;
  return { rib: geo, cartilage: cart };
}

/** Pelvis seen from the front, centred, width about 28 cm at s=1. Returns { hips, sacrum, pubis }. */
export function pelvisGeos(G, s = 1) {
  const wing = [[0.7, -6.5], [2.6, -7.5], [5.2, -6], [8.2, -1.2], [10.6, 3], [10.8, 6.2], [8.4, 8.4], [5.6, 6.8], [3.2, 3.8], [1.4, 1.2], [0.7, -2]].map(([x, y]) => [x * s, y * s]);
  const hips = [];
  for (const sd of [-1, 1]) {
    const w = G.extrudeB(wing, 2.0 * s, { bevel: 0.55 * s });
    hips.push(G.at(w, { s: [sd, 1, 1], r: [0, sd * -0.55, 0], p: [sd * 3.3 * s, 0, 0.5 * s] }));
    hips.push(G.at(G.torus(1.9 * s, 0.55 * s, 6, 16), { p: [sd * 8.6 * s, -3.4 * s, 1.2 * s], r: [0, sd * Math.PI / 2, 0] }));
  }
  const sacrum = G.at(G.extrudeB([[-3.4, 4], [3.4, 4], [2.2, -3], [0, -8], [-2.2, -3]].map(([x, y]) => [x * s, y * s]), 2.4 * s, { bevel: 0.7 * s }), { p: [0, 0, -3.4 * s], r: [-0.25, 0, 0] });
  const pubis = [];
  for (const sd of [-1, 1]) pubis.push(G.sweep([[sd * 3.6 * s, -5.8 * s, 3.8 * s], [sd * 4.6 * s, -9.4 * s, 4.6 * s], [sd * 0.7 * s, -10.6 * s, 6.6 * s]], 0.9 * s, { seg: 8, radial: 8 }));
  return { hips: G.merge(hips), sacrum, pubis: G.merge(pubis) };
}

/** Hand bones as separate lists so a caller can build a posable hand or a static one. Wrist at the origin, fingers point down -Y, palm faces +Z. Sizes in cm for an adult hand times `s`. */
export const FINGERS = [
  // x of the knuckle, length of the metacarpal, then the three phalanges
  { name: 'thumb', x: 3.1, z: 0.9, meta: 4.4, ph: [3.2, 2.5, 0], tilt: 0.55 },
  { name: 'index', x: 2.1, z: 0, meta: 6.6, ph: [3.9, 2.3, 1.7], tilt: 0.06 },
  { name: 'middle', x: 0.5, z: 0, meta: 6.4, ph: [4.4, 2.8, 1.9], tilt: 0 },
  { name: 'ring', x: -1.0, z: 0, meta: 5.9, ph: [4.1, 2.6, 1.8], tilt: -0.05 },
  { name: 'little', x: -2.3, z: 0, meta: 5.3, ph: [3.1, 1.8, 1.6], tilt: -0.12 },
];

export function carpalsGeo(G, s = 1) {
  const c = [];
  const spots = [[-1.9, -0.9, 0], [-0.6, -0.8, 0.2], [0.7, -0.9, 0.2], [2.0, -0.7, 0.1], [-1.4, -2.1, 0], [0, -2.2, 0], [1.4, -2.0, 0.1], [2.6, -1.8, 0.8]];
  spots.forEach(([x, y, z], i) => c.push(G.at(G.blob(0.9 * s, { seed: i + 3, amp: 0.1, ws: 10, hs: 8, squash: [1, 0.85, 0.8] }), { p: [x * s, y * s, z * s] })));
  return G.merge(c);
}

/** Static hand: carpals, metacarpals and the fingers straight down with a slight curl. */
export function handGeo(G, s = 1, curl = 0.15) {
  const out = [carpalsGeo(G, s)];
  for (const f of FINGERS) {
    let p = [f.x * s, -2.6 * s, f.z * s];
    let a = f.tilt;
    const len = [f.meta, ...f.ph.filter(Boolean)];
    len.forEach((l, i) => {
      const q = [p[0] + Math.sin(a) * l * s, p[1] - Math.cos(a) * l * s, p[2] + (i ? curl * l * s * i * 0.4 : 0)];
      out.push(boneBetween(G, p, q, (i ? 0.28 : 0.4) * s, (i ? 0.4 : 0.52) * s));
      p = q;
      if (i) a += 0;
    });
  }
  return G.merge(out);
}
