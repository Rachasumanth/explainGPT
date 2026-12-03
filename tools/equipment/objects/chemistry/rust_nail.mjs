import { noise3 } from '../../kit.mjs';

// Three iron nails in test tubes on a small stand, one unit is a centimetre: one in dry air with a drying agent, one in water, one in salt water. After a
// few days the second is rusty and the third is much rustier. The rust is a set of scaled pivots, which grow in the 'rust' clip.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'Three test tubes on a wooden stand, each with an iron nail: one dry with a drying agent, one in tap water and one in salt water. Fast-forward the days and the dry nail stays bright, the wet one rusts and the salty one rusts most. Cut a tube open to see the flaking rust.',
};

const TUBES = [
  { id: 'dry', x: -7, name: 'Dry air', liquid: null, rust: 0, info: 'A nail in dry air, with a pinch of drying agent at the bottom. Rusting needs both oxygen and water. With no water, the nail stays bright for years.' },
  { id: 'water', x: 0, name: 'Tap water', liquid: '#9fd0ee', rust: 1, info: 'A nail in ordinary water. Oxygen dissolved in the water and the water itself let the iron change to iron oxide, which is rust. It takes some days.' },
  { id: 'salt', x: 7, name: 'Salt water', liquid: '#b6d8c8', rust: 2, info: 'A nail in salty water. The dissolved salt helps electric charge move between the places where the iron is rusting, so the rusting is much faster. This is why cars rust faster near the sea and on salted winter roads.' },
];

export async function build(b) {
  const { G } = b;
  const nz = noise3(4);
  const stand = b.part('stand', b.root, { label: 'Stand', info: 'A wooden rack that holds the three tubes upright so they can sit for several days.', fixed: true });
  b.add(stand, G.rbox(26, 1.2, 8, 0.3), 'wood', { p: [0, 0.6, 0] });
  b.add(stand, G.rbox(26, 11, 1.2, 0.3), 'wood', { p: [0, 6.6, -3.4] });
  b.add(stand, G.merge(TUBES.map((t) => G.torus(2.45, 0.35, 8, 24).rotateX(Math.PI / 2).translate(t.x, 8.5, 0))), b.std('#4a4f55', { metal: 0.6, rough: 0.5, name: 'ring_clamp' }));
  b.add(stand, G.merge(TUBES.map((t) => G.box(0.5, 0.5, 1.6).translate(t.x, 8.5, -2.6))), b.std('#4a4f55', { metal: 0.6, rough: 0.5, name: 'ring_clamp' }));
  const rustPivots = [];
  TUBES.forEach((t) => {
    const tube = b.part(`tube_${t.id}`, b.root, { label: `Tube: ${t.name}`, info: t.info });
    b.add(tube, G.profile([[0, 1.4], [1.85, 1.4], [2.1, 2, 1], [2.1, 14], [2.3, 14.4]], { seg: 24, smooth: 1 }), b.std('#d8ecff', { alpha: 0.22, rough: 0.05, coat: 0.5, double: true, name: 'test_tube_glass' }), { p: [t.x, 0, 0] });
    if (t.liquid) b.add(tube, G.cyl(1.9, 1.9, 8.5, 22), b.std(t.liquid, { alpha: 0.4, rough: 0.1, double: true, name: `liquid_${t.id}` }), { p: [t.x, 6.2, 0] });
    else b.add(tube, G.merge(Array.from({ length: 12 }, (_, i) => G.sphere(0.4, 6, 5).translate(Math.cos(i * 2.4) * (0.4 + (i % 4) * 0.35), 1.9 + (i % 3) * 0.2, Math.sin(i * 2.4) * (0.4 + (i % 4) * 0.35)))), b.std('#e8e4d4', { rough: 1, name: 'desiccant' }), { p: [t.x, 0, 0] });
    const nail = b.part(`nail_${t.id}`, b.root, { label: `Nail: ${t.name}`, info: 'An iron nail. Iron is a grey metal and 7 per cent of the Earth\'s crust is iron, but it rusts, so most iron is protected by paint or zinc.' });
    b.add(nail, G.cyl(0.3, 0.26, 9.5, 8), b.std('#8d949c', { metal: 0.9, rough: 0.4, name: 'bright_iron' }), { p: [t.x + 0.1, 6.8, 0], r: [0, 0, 0.04] });
    b.add(nail, G.cyl(0.8, 0.8, 0.26, 12), b.std('#8d949c', { metal: 0.9, rough: 0.4, name: 'bright_iron' }), { p: [t.x + 0.4, 11.6, 0] });
    b.add(nail, G.cone(0.26, 0.7, 8).rotateX(Math.PI), b.std('#8d949c', { metal: 0.9, rough: 0.4, name: 'bright_iron' }), { p: [t.x - 0.1, 1.8, 0] });
    if (t.rust) {
      const r = b.moving(`rust_${t.id}`, b.root, { at: [t.x, 6.8, 0], label: `Rust: ${t.name}`, info: 'Rust is iron oxide, a flaky orange-brown powder that forms when iron meets water and oxygen. It is weaker than iron and crumbles away, so the nail slowly wastes away. Rust also swells and cracks the surface so that more iron is exposed.' });
      const blobs = [];
      const n = t.rust === 2 ? 26 : 12;
      for (let i = 0; i < n; i++) {
        const y = 2.5 + ((i * 37) % 100) / 100 * (t.rust === 2 ? 9 : 5.5);
        blobs.push(G.at(G.blob(1, { seed: i, amp: 0.25, ws: 8, hs: 6 }), { p: [t.x + 0.1 + Math.cos(i * 2.1) * 0.22, y, Math.sin(i * 2.1) * 0.22], s: [0.35 + 0.15 * nz(i, y, 1), 0.4 + 0.5 * nz(y, i, 2), 0.35 + 0.15 * nz(i, 2, y)] }));
      }
      b.add(r.part, G.merge(blobs), b.std(t.rust === 2 ? '#8a3f1a' : '#b8622b', { rough: 1, name: `rust_${t.id}` }));
      r.pivot.setScale([0.001, 0.001, 0.001]);
      if (t.rust === 2) b.add(tube, G.merge(Array.from({ length: 10 }, (_, i) => G.at(G.blob(1, { seed: 20 + i, amp: 0.3, ws: 8, hs: 6 }), { p: [t.x + Math.cos(i * 1.9) * 0.9, 1.8 + (i % 3) * 0.25, Math.sin(i * 1.9) * 0.9], s: [0.35, 0.18, 0.35] }))), b.std('#6a2f12', { rough: 1, name: 'rust_flakes' }));
      rustPivots.push([r.pivot, t.rust]);
    }
  });
  const T = 6;
  b.clip('rust', rustPivots.map(([p, k]) => ({ node: p, scale: [[0, [0.001, 0.001, 0.001]], [k === 1 ? 4.5 : 2.5, [0.2, 0.2, 0.2]], [T, k === 1 ? [0.55, 0.65, 0.55] : [1, 1, 1]]] })));
}

const shell = ['part_tube_dry', 'part_tube_water', 'part_tube_salt'];
export const actions = [
  { id: 'rust', label: 'Fast-forward the days', description: 'Over about a week: the dry nail stays bright, the nail in tap water grows a patchy orange-brown rust and the nail in salt water is covered with dark rust that flakes into the water.', parts: ['part_rust_water', 'part_rust_salt', 'part_nail_water', 'part_nail_salt', 'part_nail_dry'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'bubbles', label: 'Salt speeds it up', description: 'Small bubbles collect round the nail in the salt water, where the iron is reacting fastest.', parts: ['part_tube_salt', 'part_nail_salt'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'bubble_rise', part: 'part_tube_salt' }] },
  { id: 'cutaway', label: 'Cut the tubes open', description: 'Cuts the three tubes in half to show the dry nail and the flaking rust at the bottom of the salt-water tube.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
