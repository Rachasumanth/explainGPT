import { noise3 } from '../../kit.mjs';

// A fly agaric toadstool in a block of woodland soil, one unit is a centimetre: cap 15 cm across, 13.5 cm tall. The cap, gills, ring and stem are one
// 'fruiting body' pivot that the grow clip scales up from the ground. The soil block is the cutaway shell and holds the white threads of the mycelium.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A red toadstool with white spots, a ring on a pale stem and gills under the cap, growing from a block of soil full of fine white threads. Watch it grow, drift spores out of the gills, or cut the soil open to see the hidden mycelium.',
};

const CAP = (r) => 14 - 0.1 * r * r;

export async function build(b) {
  const { G } = b;
  const nz = noise3(11);
  const soil = b.part('soil', b.root, { label: 'Woodland soil', info: 'Soil and fallen leaves. The mushroom feeds on dead leaves and also swaps nutrients with tree roots, so it grows best near trees.', fixed: true });
  const sg = G.profile([[0, 0], [11, 0], [11.4, 0.3, 1], [11.4, 4.6], [10.6, 5.2, 1], [0, 5.2]], { seg: 40, smooth: 1 });
  G.paint(sg, (x, y, z) => { const n = 0.8 + 0.4 * nz(x * 0.4, y * 0.4, z * 0.4); return y > 4.7 ? [0.16 * n, 0.3 * n, 0.1 * n] : [0.24 * n, 0.16 * n, 0.1 * n]; });
  b.add(soil, sg, b.std('#ffffff', { rough: 1, double: true, name: 'forest_soil' }));
  const myc = b.part('mycelium', b.root, { label: 'Mycelium', info: 'A web of very thin white threads, called hyphae, which is the real body of the fungus. It spreads through the soil, digests dead matter and takes up water. What we call the mushroom is only the fruit that grows from it to spread spores. One mycelium can spread for kilometres.', fixed: true });
  const th = [];
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    th.push(G.sweep([[0, 4.9, 0], [Math.cos(a) * 3, 3.9 - (i % 3) * 0.4, Math.sin(a) * 3], [Math.cos(a + 0.5) * 6.5, 3.2 - (i % 4) * 0.5, Math.sin(a + 0.5) * 6.5], [Math.cos(a + 0.7) * 9.5, 2.6 - (i % 3) * 0.3, Math.sin(a + 0.7) * 9.5]], 0.09, { seg: 12, radial: 5 }));
  }
  b.add(myc, G.merge(th), b.std('#f4f1e6', { rough: 1, name: 'hyphae' }));

  const top = b.moving('fruiting_body', b.root, { at: [0, 5.2, 0], label: 'Fruiting body', info: 'The part we call the mushroom. It pops up in a night by filling with water, and it exists only to make and scatter spores.' });
  const Y = 5.2;
  const stem = b.part('stem', top.part, { label: 'Stem', info: 'The stalk that lifts the cap off the ground so that the spores can fall and be blown away by the wind. It is made of tightly packed threads of the fungus.' });
  b.add(stem, G.profile([[0, Y], [2.5, Y], [2.7, Y + 0.9], [1.9, Y + 2.2], [1.5, Y + 5], [1.35, Y + 9], [0, Y + 9]], { seg: 28, smooth: 3 }), b.std('#ddd4ba', { rough: 0.8, double: true, name: 'mushroom_stem' }));
  b.add(stem, G.merge([0, 1, 2].map((k) => G.torus(2.3 - k * 0.1, 0.22, 6, 24).rotateX(Math.PI / 2).translate(0, Y + 0.7 + k * 0.7, 0))), b.std('#cfc6a8', { rough: 0.9, name: 'volva' }));
  const ring = b.part('ring', top.part, { label: 'Ring', info: 'A skirt of thin tissue round the stem. It is the torn rest of the veil, a membrane that covered the gills while the mushroom was young.' });
  b.add(ring, G.profile([[1.4, Y + 8.1], [2.6, Y + 7.2], [3.5, Y + 6.2], [3.7, Y + 6.0], [3.3, Y + 6.1], [2.3, Y + 7.0], [1.4, Y + 7.9]], { seg: 28, smooth: 2 }), b.std('#dcd3b8', { rough: 0.8, double: true, name: 'mushroom_ring' }));
  const gills = b.part('gills', top.part, { label: 'Gills', info: 'Thin plates like the pages of a book under the cap. Millions of spores form on them and fall out. The many plates give a huge surface from a small cap.' });
  const gl = [];
  for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; const len = 4.0 + 0.3 * ((i * 7) % 3); gl.push(G.at(G.box(len, 1.0, 0.06), { p: [Math.cos(a) * (1.6 + len / 2), Y + 7.6, Math.sin(a) * (1.6 + len / 2)], r: [0, -a, 0] })); }
  b.add(gills, G.merge(gl), b.std('#e6d9b8', { rough: 0.9, name: 'mushroom_gills' }));
  const cap = b.part('cap', top.part, { label: 'Cap', info: 'The red umbrella of the toadstool. The red skin is a warning colour: this fly agaric is poisonous, and so are many others. Never eat a mushroom unless an expert has identified it.' });
  b.add(cap, G.profile([0, 1.5, 3, 4.5, 6, 7.2, 7.7].map((r) => [r, Y + CAP(r) - 0.0 - (r > 7 ? 1 : 0)]).map(([r, y], i, a) => (i === a.length - 1 ? [r, y - 0.1] : [r, y])), { seg: 40, smooth: 4 }), b.std('#c9302a', { rough: 0.55, coat: 0.2, double: true, name: 'agaric_cap' }));
  const spots = [];
  for (let i = 0; i < 24; i++) {
    const r = 0.6 + ((i * 53) % 100) / 100 * 6.1;
    const a = i * 2.4 + (i % 3);
    const s = 0.35 + 0.3 * ((i * 17) % 5) / 5;
    const g = G.sphere(1, 8, 6);
    g.scale(s, s * 0.4, s);
    g.rotateZ(Math.atan(0.2 * r) * 0);
    spots.push(G.at(g, { p: [Math.cos(a) * r, Y + CAP(r) + 0.02, Math.sin(a) * r] }));
  }
  const sp = b.part('spots', top.part, { label: 'White spots', info: 'Flakes of the white veil that covered the whole young mushroom like a coat. They are scraps that the cap carries as it grows, and the rain washes them away in time.' });
  b.add(sp, G.merge(spots), b.std('#e8e1cc', { rough: 0.8, name: 'agaric_spot' }));
  const cloud = b.moving('spores', b.root, { at: [0, Y + 8, 0], label: 'Spores', info: 'Spores are the fungus equivalent of seeds, but they are far smaller: about 10 micrometres across, a hundred of them side by side across a full stop. A single toadstool can release billions.' });
  const dots = [];
  for (let i = 0; i < 40; i++) { const a = i * 2.4; const r = 2 + ((i * 29) % 100) / 100 * 5; dots.push(G.at(G.sphere(0.14, 5, 4), { p: [Math.cos(a) * r, Y + 7.6 - (i % 7) * 0.7, Math.sin(a) * r] })); }
  b.add(cloud.part, G.merge(dots), b.std('#d9c9a0', { rough: 1, name: 'spore' }));
  cloud.pivot.setScale([0.001, 0.001, 0.001]);

  b.clip('grow', [{ node: top.pivot, scale: [[0, [0.12, 0.12, 0.12]], [4, [1, 1, 1]]] }]);
  b.clip('release', [{ node: cloud.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.3, [1, 1, 1]], [2.6, [1, 1, 1]], [3, [0.001, 0.001, 0.001]]], move: [[0, [0, 0, 0]], [3, [0, -6, 0]]] }]);
}

const shell = ['part_soil'];
export const actions = [
  { id: 'grow', label: 'Grow overnight', description: 'The toadstool swells up from a tiny button to its full size, filling with water as it grows.', parts: ['part_fruiting_body', 'part_cap', 'part_stem'], durationSec: 4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'release', label: 'Release spores', description: 'A cloud of tiny spores drops from the gills and drifts away. A single mushroom makes billions.', parts: ['part_spores', 'part_gills'], durationSec: 3, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the soil open', description: 'Cuts the block of soil in half to show the mycelium, the fine white threads that are the main body of the fungus.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
