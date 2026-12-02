// A block of crust cut along a strike-slip fault, one unit is a kilometre: 30 km wide, 18 km long and 12 km deep. The
// rupture starts at the focus, 6 km down. The houses are drawn about 50 times life size, otherwise they would be too small
// to see, and the real slip in a big earthquake is a few metres, not the 2.5 km the block moves here.
export const meta = {
  grade: '6-8',
  unit: 1000,
  description: 'A block of the Earth\'s crust split by a fault, with a road and houses on top and a focus 6 km down. Let the fault slip and the road breaks, send out the surface waves, shake the ground, and cut the block open to find the focus. Slip and houses are exaggerated.',
};

const W = 15;
const D = 9;
const H = 12;
const STRATA = [['#4b3b2f', 'deep_rock'], ['#8d7f77', 'granite'], ['#b49a72', 'sandstone'], ['#5a7a3c', 'soil']];

function house(G, x, z) {
  return G.merge([G.box(1.3, 0.9, 1.1).translate(0, 0.45, 0), G.cone(1.05, 0.7, 4).rotateY(Math.PI / 4).translate(0, 1.25, 0)]).translate(x, H, z);
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const wall = (c, n) => b.std(c, { rough: 0.95, double: true, name: n });

  const sides = [
    ['left_block', 'Western block', -1, [[-8, -5], [-11.5, 3], [-5, 5.5]], 'One side of the fault. The crust here is hard layered rock under a thin layer of soil. Before the earthquake, the road crosses the fault in a straight line. Each earthquake moves the two sides a little further apart, in opposite directions.'],
    ['right_block', 'Eastern block', 1, [[7, -4.5], [11, 2], [5, 6]], 'The other side. In a strike-slip fault like the San Andreas, the two blocks slide past each other sideways. Over time stress builds as the blocks stay locked, then the fault slips in seconds and the road is cut in two.'],
  ];
  const pivots = {};
  for (const [id, label, s, hs, info] of sides) {
    const m = b.moving(id, root, { at: [s * W / 2, H / 2, 0], label, info });
    pivots[id] = m.pivot;
    const x0 = s > 0 ? 0.06 : -W;
    STRATA.forEach(([c, n], i) => b.add(m.part, G.box(W - 0.06, H / 4, 2 * D), wall(c, n), { p: [x0 + (W - 0.06) / 2, (H / 4) * (i + 0.5), 0] }));
    b.add(m.part, G.box(W - 0.06, 0.05, 0.7), b.std('#2a2d34', { rough: 0.8, name: 'road' }), { p: [x0 + (W - 0.06) / 2, H + 0.02, 0] });
    b.add(m.part, G.merge(hs.map(([x, z]) => house(G, x, z))), b.std('#e0735a', { rough: 0.7, name: 'house' }));
  }

  const fp = b.part('fault_plane', root, { label: 'Fault', info: 'The fault: a crack in the rock where the two blocks meet. Most earthquakes happen on faults like this one, where the plates of the crust push past each other and the rock can be locked together for a hundred years or more.' });
  b.add(fp, G.box(0.12, H, 2 * D - 0.1), b.std('#2b1c10', { rough: 1, name: 'fault' }), { p: [0, H / 2, 0] });

  const focus = b.part('focus', root, { label: 'Focus', info: 'The point underground where the rock first breaks, also called the hypocentre. Here it is 6 kilometres down. The rupture spreads from it along the fault at about 3 kilometres a second, and shaking waves leave in every direction.' });
  b.add(focus, G.sphere(0.6, 16, 12), b.std('#ff2a2a', { emissive: '#ff0000', rough: 0.5, name: 'focus' }), { p: [0, 6, 0] });
  const epi = b.part('epicentre', root, { label: 'Epicentre', info: 'The spot on the ground directly above the focus. It is usually where the shaking is worst, and it is where news reports locate an earthquake.' });
  b.add(epi, G.torus(1.0, 0.1, 6, 32), b.std('#ff2a2a', { emissive: '#ff0000', rough: 0.5, name: 'epicentre' }), { p: [0, H + 0.08, 0], r: [Math.PI / 2, 0, 0] });
  b.add(epi, G.cyl(0.04, 0.04, 6, 6), b.std('#ff2a2a', { alpha: 0.5, emissive: '#ff0000', rough: 0.5, name: 'epicentre_line' }), { p: [0, H - 3, 0] });

  const scale = b.part('depth_scale', root, { label: 'Depth scale', info: 'A ruler down the edge of the block, in kilometres. Most earthquakes start within the top 20 kilometres of the crust. The deepest, in sinking plates, reach 700 kilometres.', fixed: true });
  b.add(scale, G.box(0.1, H, 0.06), 'white', { p: [-W - 0.2, H / 2, D + 0.05] });
  for (const d of [0, 4, 8, 12]) {
    b.add(scale, G.box(0.7, 0.08, 0.06), 'white', { p: [-W + 0.15, H - d, D + 0.05] });
    b.add(scale, G.text(`${d} KM`, { size: 0.9, depth: 0.05, weight: 0.12, align: 'right' }), 'white', { p: [-W - 0.55, Math.max(H - d - 0.3, 0.1), D + 0.05] });
  }

  const waves = [];
  for (let i = 0; i < 3; i++) {
    const w = b.moving('surface_wave_' + (i + 1), root, { at: [0, H + 0.05, 0], label: `Surface wave ${i + 1}`, info: 'Ripples that spread over the ground from the epicentre, like ripples on a pond but through solid rock. These surface waves travel slowest, about 3 kilometres a second, and shake the ground side to side and up and down. They do the most damage.' });
    b.add(w.part, G.torus(1, 0.04, 6, 64), b.std('#ffcf40', { emissive: '#ffb81c', alpha: 0.8, rough: 0.5, name: 'wave' }), { p: [0, H + 0.05, 0], r: [Math.PI / 2, 0, 0] });
    b.place(w.pivot, { p: [0, H + 0.05, 0], s: 0.01 });
    waves.push(w.pivot);
  }

  const L = pivots.left_block;
  const R = pivots.right_block;
  const jit = (amp, n, step, seed) => Array.from({ length: n }, (_, i) => [i * step, i === n - 1 ? [0, 0, 0] : [Math.sin(i * 7.7 + seed) * amp * (1 - i / n), Math.sin(i * 5.3 + seed) * amp * 0.6 * (1 - i / n), Math.cos(i * 6.1 + seed) * amp * (1 - i / n)]]);
  b.clip('shake', [{ node: L, move: jit(0.16, 25, 0.08, 0) }, { node: R, move: jit(0.16, 25, 0.08, 2) }]);
  b.clip('slip', [{ node: R, move: [[0, [0, 0, 0]], [0.5, [0, 0, 0]], [0.9, [0, 0, 2.5]], [2.5, [0, 0, 2.5]]] }, { node: L, move: [[0, [0, 0, 0]], [0.5, [0, 0, 0]], [0.9, [0, 0, -1.0]], [2.5, [0, 0, -1.0]]] }]);
  b.clip('waves', waves.map((pv, i) => ({ node: pv, scale: [[0, [0.01, 0.01, 0.01]], [i * 0.6, [0.01, 0.01, 0.01]], [i * 0.6 + 3, [8, 8, 8]], [4.6, [8, 8, 8]]] })));
}

const shell = ['part_left_block', 'part_right_block'];
export const actions = [
  { id: 'slip', label: 'Fault slips', description: 'The locked fault gives way. The two blocks jump past each other and the road across the fault is cut in two.', parts: ['part_left_block', 'part_right_block', 'part_fault_plane'], durationSec: 2.5, loop: false, reversible: true },
  { id: 'waves', label: 'Waves spread', description: 'Rings of shaking spread over the ground from the epicentre, three in a row.', parts: ['part_surface_wave_1', 'part_surface_wave_2', 'part_surface_wave_3', 'part_epicentre'], durationSec: 4.6, loop: false, reversible: true },
  { id: 'shake', label: 'Shake the ground', description: 'The ground shakes and the houses rock, strongly at first and then dying away.', parts: ['part_left_block', 'part_right_block'], durationSec: 2, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cut the block open', description: 'A slice through the block shows the focus deep in the rock along the fault.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
