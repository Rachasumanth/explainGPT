// Small stylised animals and plants for habitat scenes. Everything faces +x and stands on y=0 at the given point. They
// add meshes to a part; `s` scales the whole thing, so the caller decides the size in its own units.

const body = (G, rx, ry, rz, seed = 1) => G.blob(1, { seed, amp: 0.05, freq: 1.5, ws: 12, hs: 9, squash: [rx, ry, rz] });

export function tree(b, part, { x, y = 0, z, h, r, trunk = '#6d4526', leaf = '#3f9a4a', seed = 1, cone = false }) {
  const { G } = b;
  b.add(part, G.cyl(h * 0.035, h * 0.055, h * 0.55, 8), b.std(trunk, { rough: 0.9, name: 'trunk' }), { p: [x, y + h * 0.275, z] });
  if (cone) {
    for (let i = 0; i < 3; i++) b.add(part, G.cone(r * 0.65 * (1 - i * 0.25), h * 0.4, 10), b.std(leaf, { rough: 0.8, name: 'needles' }), { p: [x, y + h * (0.45 + i * 0.22), z] });
  } else {
    b.add(part, G.blob(r, { seed, amp: 0.2, ws: 10, hs: 8, squash: [1, 0.8, 1] }), b.std(leaf, { rough: 0.8, name: 'leaves' }), { p: [x, y + h * 0.72, z] });
    b.add(part, G.blob(r * 0.7, { seed: seed + 5, amp: 0.2, ws: 8, hs: 6 }), b.std(leaf, { rough: 0.8, name: 'leaves' }), { p: [x + r * 0.55, y + h * 0.6, z + r * 0.2] });
  }
}

export function fish(b, part, { p, s = 1, color = '#e8803a', stripe = null, r = [0, 0, 0] }) {
  const { G } = b;
  const m = b.std(color, { rough: 0.35, coat: 0.5, name: 'fish' });
  b.add(part, body(G, 1, 0.42, 0.22), m, { p, s: [s, s, s], r });
  const t = G.cone(0.38, 0.5, 4).rotateZ(Math.PI / 2).rotateY(Math.PI / 4).translate(-1.1, 0, 0);
  b.add(part, G.at(t, { s: [1, 1, 0.25] }), m, { p, s: [s, s, s], r });
  b.add(part, G.sphere(0.07, 6, 5), 'black', { p: [p[0] + s * 0.62, p[1] + s * 0.08, p[2] + s * 0.17], s: [s, s, s] });
  if (stripe) for (const x of [0.15, 0.55]) b.add(part, G.cyl(0.43 * (1 - x * 0.5), 0.43 * (1 - x * 0.5), 0.08, 10), b.std(stripe, { rough: 0.5, name: 'stripe' }), { p: [p[0] + x * s, p[1], p[2]], r: [Math.PI / 2, 0, Math.PI / 2], s: [s, s, s * 0.5] });
}

export function bird(b, part, { p, s = 1, color = '#7a5230', belly = '#e8d8b0', beak = '#f0b020', wings = true, r = [0, 0, 0] }) {
  const { G } = b;
  const m = b.std(color, { rough: 0.8, name: 'feathers' });
  const g = [
    G.at(body(G, 1, 0.65, 0.55), { p: [0, 0, 0] }),
    G.at(G.sphere(0.36, 10, 8), { p: [0.95, 0.35, 0] }),
    G.at(G.cone(0.42, 1.2, 4), { p: [-1.35, -0.1, 0], r: [0, 0, Math.PI / 2 + 0.15], s: [1, 1, 0.4] }),
  ];
  if (wings) for (const z of [-1, 1]) g.push(G.at(G.sphere(1, 10, 6), { p: [-0.1, 0.1, z * 0.8], s: [0.9, 0.12, 0.45], r: [z * 0.5, 0, 0.15] }));
  b.add(part, G.merge(g), m, { p, s: [s, s, s], r });
  b.add(part, G.at(G.cone(0.14, 0.45, 6), { p: [1.4, 0.32, 0], r: [0, 0, -Math.PI / 2] }), b.std(beak, { rough: 0.5, name: 'beak' }), { p, s: [s, s, s], r });
  b.add(part, G.at(body(G, 0.8, 0.35, 0.45), { p: [0.15, -0.22, 0] }), b.std(belly, { rough: 0.8, name: 'belly' }), { p, s: [s, s, s], r });
}

export function frog(b, part, { p, s = 1, color = '#4aa04a' }) {
  const { G } = b;
  const m = b.std(color, { rough: 0.45, coat: 0.3, name: 'frog' });
  b.add(part, G.merge([G.at(body(G, 1, 0.7, 0.8), { p: [0, 0.5, 0] }), G.at(G.sphere(0.5, 10, 8), { p: [0.95, 0.65, 0] }), ...[-1, 1].map((z) => G.at(body(G, 0.7, 0.3, 0.3), { p: [-0.5, 0.25, z * 0.85], r: [0, z * 0.4, 0] })), ...[-1, 1].map((z) => G.at(G.sphere(0.17, 6, 5), { p: [1.05, 1.05, z * 0.28] }))]), m, { p, s: [s, s, s] });
  b.add(part, G.merge([-1, 1].map((z) => G.at(G.sphere(0.07, 6, 5), { p: [1.15, 1.1, z * 0.3] }))), 'black', { p, s: [s, s, s] });
}

export function rabbit(b, part, { p, s = 1, color = '#b9a58a', r = [0, 0, 0] }) {
  const { G } = b;
  const m = b.std(color, { rough: 1, name: 'fur' });
  b.add(part, G.merge([G.at(body(G, 1, 0.8, 0.7), { p: [0, 0.8, 0] }), G.at(G.sphere(0.5, 10, 8), { p: [1.0, 1.15, 0] }), ...[-1, 1].map((z) => G.at(body(G, 0.18, 0.7, 0.1), { p: [0.9, 1.9, z * 0.2], r: [z * 0.2, 0, -0.2] })), G.at(G.sphere(0.26, 8, 6), { p: [-1.0, 0.8, 0] })]), m, { p, s: [s, s, s], r });
}

export function fox(b, part, { p, s = 1, color = '#d9692b', r = [0, 0, 0] }) {
  const { G } = b;
  const m = b.std(color, { rough: 1, name: 'fox' });
  const g = [G.at(body(G, 1.3, 0.55, 0.5), { p: [0, 1.0, 0] }), G.at(body(G, 0.55, 0.45, 0.4), { p: [1.35, 1.35, 0] }), G.at(G.cone(0.2, 0.55, 6), { p: [1.9, 1.3, 0], r: [0, 0, -Math.PI / 2] }), G.at(body(G, 1.0, 0.3, 0.3), { p: [-1.9, 1.0, 0], r: [0, 0, 0.3] })];
  for (const [x, z] of [[0.8, 0.28], [0.8, -0.28], [-0.8, 0.28], [-0.8, -0.28]]) g.push(G.at(G.cyl(0.1, 0.08, 0.9, 6), { p: [x, 0.45, z] }));
  for (const z of [-1, 1]) g.push(G.at(G.cone(0.17, 0.35, 4), { p: [1.25, 1.85, z * 0.2] }));
  b.add(part, G.merge(g), m, { p, s: [s, s, s], r });
  b.add(part, G.at(body(G, 0.4, 0.2, 0.2), { p: [-2.7, 1.2, 0] }), 'white', { p, s: [s, s, s], r });
}

export function deer(b, part, { p, s = 1, color = '#9a6a3c', r = [0, 0, 0] }) {
  const { G } = b;
  const m = b.std(color, { rough: 1, name: 'deer' });
  const g = [G.at(body(G, 1.3, 0.6, 0.5), { p: [0, 2.3, 0] }), G.at(G.cyl(0.18, 0.28, 1.1, 8), { p: [1.2, 2.9, 0], r: [0, 0, -0.5] }), G.at(body(G, 0.55, 0.35, 0.3), { p: [1.95, 3.35, 0] })];
  for (const [x, z] of [[0.8, 0.28], [0.8, -0.28], [-0.8, 0.28], [-0.8, -0.28]]) g.push(G.at(G.cyl(0.08, 0.06, 1.8, 6), { p: [x, 0.9, z] }));
  b.add(part, G.merge(g), m, { p, s: [s, s, s], r });
  for (const z of [-0.12, 0.12]) b.add(part, G.sweep([[1.9, 3.55, z], [1.8, 4.1, z * 3], [1.7, 4.5, z * 5]], 0.04, { seg: 4, radial: 4 }), 'woodDark', { p, s: [s, s, s], r });
}

export function insect(b, part, { p, s = 1, color = '#6a9a2a', r = [0, 0, 0], legs = true }) {
  const { G } = b;
  const g = [G.at(body(G, 1.2, 0.4, 0.4), { p: [0, 0.5, 0] }), G.at(G.sphere(0.32, 8, 6), { p: [1.3, 0.65, 0] })];
  if (legs) for (const z of [-1, 1]) for (const x of [-0.5, 0.2, 0.8]) g.push(G.at(G.cyl(0.04, 0.04, 0.6, 4), { p: [x, 0.25, z * 0.35], r: [z * 0.5, 0, 0] }));
  b.add(part, G.merge(g), b.std(color, { rough: 0.5, name: 'bug' }), { p, s: [s, s, s], r });
}

export function tuft(b, part, { x, y = 0, z, h = 0.1, n = 6, color = '#5aa84a', seed = 1 }) {
  const { G } = b;
  const gs = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + seed; return G.at(G.cone(h * 0.07, h * (0.8 + 0.4 * ((i * 7) % 3) / 3), 4), { p: [x + Math.cos(a) * h * 0.25, y + h * 0.45, z + Math.sin(a) * h * 0.25], r: [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25] }); });
  b.add(part, G.merge(gs), b.std(color, { rough: 0.9, double: true, name: 'grass' }));
}

export function mushroom(b, part, { x, y = 0, z, h = 0.05, color = '#d6453d' }) {
  const { G } = b;
  b.add(part, G.cyl(h * 0.18, h * 0.22, h, 8), 'white', { p: [x, y + h / 2, z] });
  b.add(part, G.hemi(h * 0.6, 12, 6), b.std(color, { rough: 0.6, name: 'cap' }), { p: [x, y + h * 0.95, z], s: [1, 0.7, 1] });
}

/** Ant facing +x, body 3 units long. */
export function ant(b, part, { p, s = 1, color = '#2a1a12', r = [0, 0, 0] }) {
  const { G } = b;
  const g = [G.at(body(G, 0.7, 0.55, 0.5), { p: [-1.1, 0.1, 0] }), G.at(G.sphere(0.32, 8, 6), { p: [-0.2, 0.05, 0] }), G.at(G.sphere(0.4, 8, 6), { p: [0.5, 0.1, 0] })];
  for (const z of [-1, 1]) for (const x of [-0.3, -0.05, 0.2]) g.push(G.at(G.cyl(0.04, 0.04, 0.9, 4), { p: [x, -0.25, z * 0.42], r: [z * 0.9, 0, 0.3 * (x > 0 ? 1 : -1)] }));
  for (const z of [-1, 1]) g.push(G.at(G.cyl(0.03, 0.03, 0.55, 4), { p: [0.9, 0.35, z * 0.2], r: [z * 0.3, 0, -0.8] }));
  b.add(part, G.merge(g), b.std(color, { rough: 0.5, name: 'ant' }), { p, s: [s, s, s], r });
}

/** Honey bee facing +x, body 2.4 units long. */
export function bee(b, part, { p, s = 1, r = [0, 0, 0], wings = true }) {
  const { G } = b;
  b.add(part, G.merge([G.at(body(G, 0.55, 0.42, 0.42), { p: [0.5, 0, 0] }), G.at(body(G, 0.9, 0.5, 0.5), { p: [-0.7, 0, 0] })]), b.std('#e0a82a', { rough: 0.7, name: 'bee_body' }), { p, s: [s, s, s], r });
  b.add(part, G.merge([-1.1, -0.65, -0.2].map((x) => G.at(G.cyl(0.5, 0.5, 0.18, 10), { p: [x, 0, 0], r: [0, 0, Math.PI / 2] }))), b.std('#2a2018', { rough: 0.8, name: 'bee_stripe' }), { p, s: [s * 0.85, s * 0.9, s * 0.85], r });
  if (wings) b.add(part, G.merge([-1, 1].map((z) => G.at(G.sphere(1, 8, 4), { p: [0.1, 0.45, z * 0.7], s: [0.8, 0.04, 0.35], r: [z * 0.4, 0, 0] }))), b.std('#e8f2ff', { alpha: 0.5, rough: 0.2, double: true, name: 'bee_wing' }), { p, s: [s, s, s], r });
}
