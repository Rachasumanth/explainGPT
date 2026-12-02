// Flowering plant in a clay pot, metres. The pot and soil are the cutaway shell, so the roots show.
export const meta = {
  grade: '3-5',
  description: 'A flowering plant in a pot with roots, stem, leaves and a flower. Make it grow, water it, watch the leaves work in the light and cut the pot open to see the roots.',
};

const leafGeo = (G, len, wid, curl = 0.25) => {
  const outline = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; outline.push([t * len, Math.pow(Math.sin(Math.PI * t), 0.85) * wid]); }
  for (let i = 14; i >= 0; i--) { const t = i / 14; outline.push([t * len, -Math.pow(Math.sin(Math.PI * t), 0.85) * wid]); }
  const g = G.extrudeB(outline.slice(0, -1), 0.0025, { bevel: 0.0008 });
  g.deleteAttribute('uv');
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.abs(p.getY(i)) * 0.5 * (1 + curl) - (p.getX(i) / len) ** 2 * len * curl * 0.5);
  g.computeVertexNormals();
  g.rotateX(-Math.PI / 2);
  G.paint(g, (x, y, z) => { const vein = Math.abs(z) < 0.0012 ? 0.18 : 0; return [0.18 + vein * 0.5, 0.52 + vein, 0.2 + vein * 0.3 + (x / len) * 0.05]; });
  return g;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const POT_H = 0.15;
  const pot = b.part('pot', root, { label: 'Pot', info: 'A clay pot with a hole in the bottom, so extra water can drain away and the roots do not rot.' });
  b.add(pot, G.profile([[0.0, 0.0], [0.05, 0.0], [0.058, 0.01], [0.075, POT_H - 0.02], [0.086, POT_H - 0.014], [0.086, POT_H], [0.078, POT_H]], { seg: 40 }), b.std('#c4673f', { rough: 0.85, double: true, name: 'terracotta' }));
  b.add(pot, G.torus(0.082, 0.008, 6, 40), b.std('#c4673f', { rough: 0.85, name: 'terracotta' }), { p: [0, POT_H - 0.006, 0], r: [Math.PI / 2, 0, 0] });
  const soil = b.part('soil', root, { label: 'Soil', info: 'A mix of crumbled rock and rotted plants. It holds water and the minerals that roots take up.' });
  const sg = G.profile([[0.0, 0.03], [0.052, 0.03], [0.07, POT_H - 0.04], [0.077, POT_H - 0.022], [0.0, POT_H - 0.022]], { seg: 32 });
  G.paint(sg, (x, y, z) => (Math.sin(x * 400) * Math.cos(z * 330 + y * 90) > 0.6 ? [0.3, 0.2, 0.14] : [0.2, 0.13, 0.09]));
  b.add(soil, sg, b.std('#ffffff', { rough: 1, double: true, name: 'soil' }));
  const roots = b.part('roots', root, { label: 'Roots', info: 'Roots hold the plant in place and soak up water and minerals. Thin root hairs give them a big surface to drink with.' });
  const rootMat = b.std('#e8dcc0', { rough: 0.8, name: 'root' });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = 0.012 + (i % 2) * 0.018;
    b.add(roots, G.sweep([[0, POT_H - 0.02, 0], [Math.cos(a) * r, POT_H - 0.05, Math.sin(a) * r], [Math.cos(a) * r * 1.7, 0.075 + (i % 3) * 0.012, Math.sin(a) * r * 1.7], [Math.cos(a) * r * 2.1, 0.055 + (i % 3) * 0.01, Math.sin(a) * r * 2.1]], (t) => 0.004 * (1 - t * 0.85), { seg: 14, radial: 6 }), rootMat);
  }

  const growth = b.group('pivot_growth', root, { p: [0, POT_H - 0.022, 0] });
  const stem = b.part('stem', growth, { label: 'Stem', info: 'The stem carries water up from the roots and sugar down from the leaves, and holds the leaves up to the light.' });
  b.add(stem, G.sweep([[0, 0, 0], [0.006, 0.07, 0.004], [-0.004, 0.16, -0.003], [0.004, 0.25, 0.002]], 0.0065, { seg: 20, radial: 8 }), b.std('#4f9a3a', { rough: 0.6, name: 'stem' }));
  const leaves = b.part('leaves', growth, { label: 'Leaves', info: 'Leaves catch sunlight. Inside, chlorophyll uses light to turn water and carbon dioxide into sugar and oxygen. This is photosynthesis.' });
  const spots = [[0.04, 0.0, 0.14], [0.085, 2.4, 0.13], [0.12, 4.0, 0.12], [0.16, 5.4, 0.1], [0.2, 0.9, 0.085], [0.225, 3.1, 0.07]];
  spots.forEach(([y, a, len]) => b.add(leaves, leafGeo(G, len, len * 0.3), b.std('#ffffff', { rough: 0.55, double: true, name: 'leaf' }), { p: [0, y, 0], r: [0, a, -0.3] }));
  const flower = b.part('flower', growth, { label: 'Flower', info: 'The flower makes seeds. Bright petals and sweet nectar call insects, which carry pollen from flower to flower.' });
  const petals = [];
  for (let i = 0; i < 9; i++) petals.push(G.at(G.blob(1, { seed: i, amp: 0.02, ws: 14, hs: 10, squash: [0.032, 0.004, 0.011] }), { p: [Math.cos((i / 9) * Math.PI * 2) * 0.034, 0.262, Math.sin((i / 9) * Math.PI * 2) * 0.034], r: [0, -(i / 9) * Math.PI * 2, 0.15] }));
  b.add(flower, G.merge(petals), b.std('#f08fb4', { rough: 0.45, coat: 0.25, double: true, name: 'petal' }));
  b.add(flower, G.sphere(0.014, 16, 12), b.std('#f2cf2e', { rough: 0.6, name: 'centre' }), { p: [0, 0.265, 0], s: [1, 0.6, 1] });

  b.clip('grow', [{ node: growth, scale: [[0, [0.45, 0.45, 0.45]], [2.5, [1, 1, 1]]] }]);
}

const shell = ['part_pot', 'part_soil'];
export const actions = [
  { id: 'grow', label: 'Grow', description: 'The stem lengthens, the leaves open and the flower appears, over a few seconds.', parts: ['part_stem', 'part_leaves', 'part_flower'], durationSec: 2.5, loop: false, reversible: true },
  { id: 'photosynthesis', label: 'Photosynthesis', description: 'The leaves glow as they use light, and bubbles of oxygen leave them.', parts: ['part_leaves'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_leaves' }, { id: 'bubble_rise', part: 'part_leaves', params: { scale: 0.4 } }] },
  { id: 'water_plant', label: 'Water', description: 'Rain falls on the plant and soaks into the soil.', parts: ['part_leaves', 'part_soil'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'rain_streaks', part: 'part_leaves', params: { scale: 0.7 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the pot and the soil to show the roots.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
