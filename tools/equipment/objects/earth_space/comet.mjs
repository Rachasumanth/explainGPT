import { rng, noise3 } from '../../kit.mjs';
import { displayStand } from '../../anatomy.mjs';
import { axisRod, SHOW_AXIS, hexRGB, mixc, orient } from '../../planets.mjs';

// A comet drawn schematically, in kilometres. The nucleus is true size for a comet like 67P (4 km across). The coma and the
// tails are not: a real coma is about 100,000 km across and a tail can be 10 to 100 million km long, so here the coma is
// 50 km and the tails 120 km, otherwise the nucleus would be a dot. The Sun is on the -x side.
export const meta = {
  grade: '6-8',
  unit: 1000,
  description: 'A comet on a stand: the dark nucleus of ice and dust, the fuzzy coma, gas jets, a straight blue ion tail and a curved yellow dust tail, both pointing away from the Sun. Make the jets erupt or the tails glow. Nucleus is true size, coma and tails are shrunk.',
};

const CY = 32;

export async function build(b) {
  const { G } = b;
  const rand = rng('comet');
  const nz = noise3(23);
  displayStand(b, { radius: 30, top: CY - 3, x: 0, label: 'Stand', info: 'A base and a post that hold the model so the tails can be seen from the side. A comet is not held by anything, it falls in an orbit round the Sun.' });
  const nuc = b.group('pivot_comet', b.root, { p: [0, CY, 0] });
  const tilt = b.group('pivot_tilt', nuc, { r: [0, 0, 0.3] });
  const spin = b.group('pivot_spin', tilt, {});

  const cr = b.part('nucleus', spin, { label: 'Nucleus', info: 'The solid core of the comet: a "dirty snowball" of frozen water, frozen carbon dioxide and dust, as dark as coal. This one is 4 km across and drawn at true size, which is why it looks tiny beside the coma. It spins every few hours.' });
  const ng = G.blob(2.2, { seed: 5, amp: 0.22, freq: 1.4, ws: 40, hs: 28, squash: [1.25, 0.85, 0.9] });
  G.paint(ng, (x, y, z) => mixc(hexRGB('#2c2724'), hexRGB('#5c544a'), 0.5 + nz(x * 0.6, y * 0.6, z * 0.6) * 0.6));
  b.add(cr, ng, b.std('#ffffff', { rough: 0.95, name: 'comet_nucleus' }));

  const ice = b.part('ice_patches', spin, { label: 'Bright ice patches', info: 'Spots where fresh ice is bare, because dust has blown away. They are brighter than the black crust. Sunlight turns the ice straight from solid to gas, which is called sublimation, and that is what makes the coma and tails.' });
  const iceG = [];
  for (let i = 0; i < 9; i++) { const a = rand() * 6.28; const u = rand() * 1.6 - 0.8; const s = Math.sqrt(1 - u * u); const n = [Math.cos(a) * s, u, Math.sin(a) * s]; iceG.push(G.at(G.sphere(0.3 + rand() * 0.3, 8, 6), { p: n.map((v, k) => v * [2.75, 1.9, 2.0][k] * 0.97), s: [1, 0.5, 1], r: orient(n) })); }
  b.add(ice, G.merge(iceG), b.std('#c8d0d6', { rough: 0.6, coat: 0.3, name: 'bare_ice' }));

  // Jets point towards the Sun side, -x, where the ice is warm.
  const jets = b.moving('jets', spin, { at: [-1.5, 0.6, 0.3], label: 'Gas jets', info: 'Streams of gas and dust that burst from cracks in the crust on the side that faces the Sun. They carry dust out into the coma. Each jet can be a kilometre wide and the force of them can change the comet\'s spin.' });
  for (const [ang, sp] of [[0.1, 0], [0.5, 0.7], [-0.4, -0.6]]) b.add(jets.part, G.cone(0.5, 11, 10), b.std('#d9ecff', { alpha: 0.45, rough: 0.5, emissive: '#7aa8d8', double: true, name: 'jet' }), { p: [-1.5 - 5.5 * Math.cos(ang), 0.6 + 5.5 * Math.sin(ang), 0.3 + sp * 2], r: [0, 0, Math.PI / 2 + ang] });
  b.place(jets.pivot, { p: [-1.5, 0.6, 0.3], s: 0.001 });

  const coma = b.part('coma', nuc, { label: 'Coma', info: 'A huge glowing cloud of gas and dust round the nucleus, made as the ice turns to gas near the Sun. A real coma can be 100,000 km across, bigger than Jupiter. It is drawn much smaller here. It is so thin that it is almost empty.' });
  for (const [r, a] of [[25, 0.08], [17, 0.12], [10, 0.2], [5, 0.3]]) b.add(coma, G.sphere(r, 28, 18), b.std('#a8d8f8', { alpha: a, rough: 1, emissive: '#4a88c0', double: true, name: 'coma' }), { s: [1.1, 0.95, 0.95] });

  const ion = b.part('ion_tail', nuc, { label: 'Ion tail', info: 'A straight, thin, blue tail of gas that has been charged by sunlight and swept away by the solar wind. It always points directly away from the Sun, even when the comet is moving away from the Sun, and it can be hundreds of millions of km long.' });
  b.add(ion, G.sweep([[8, 0, 0], [40, 0.5, 0], [80, 1, 0], [120, 1.5, 0]], (t) => 0.5 + t * 4.2, { seg: 30, radial: 10 }), b.std('#6ab0ff', { alpha: 0.5, rough: 0.8, emissive: '#2a68d0', double: true, name: 'ion_tail' }));
  const dust = b.part('dust_tail', nuc, { label: 'Dust tail', info: 'A broad, curved, yellow-white tail of dust grains pushed off by the light of the Sun. Heavy grains lag behind, so the tail bends along the comet\'s orbit. We see it by the sunlight the grains reflect. It is the part you can see best from Earth.' });
  b.add(dust, G.sweep([[6, 0, 0], [30, -1, 2], [60, -4, 10], [100, -9, 28]], (t) => 1.2 + t * 9, { seg: 30, radial: 12 }), b.std('#ece0b0', { alpha: 0.4, rough: 1, emissive: '#8a7a40', double: true, name: 'dust_tail' }));
  const sun = b.part('sun_direction', b.root, { label: 'Direction of the Sun', info: 'An arrow pointing towards the Sun. Both tails point the opposite way, because sunlight and the solar wind push them away.' });
  b.add(sun, G.cyl(0.6, 0.6, 30, 10), b.std('#f2cf2e', { emissive: '#d6a010', name: 'sun_arrow' }), { p: [-38, 3, 0], r: [0, 0, Math.PI / 2] });
  b.add(sun, G.cone(2.4, 8, 14), b.std('#f2cf2e', { emissive: '#d6a010', name: 'sun_arrow' }), { p: [-57, 3, 0], r: [0, 0, Math.PI / 2] });

  axisRod(b, tilt, 6, 'The line the nucleus spins on. Comet nuclei turn once every few hours to a day.');
  b.clip('spin', [{ node: spin, rotate: Array.from({ length: 5 }, (_, i) => [i * 2, [0, i * Math.PI / 2, 0]]) }]);
  b.clip('erupt', [{ node: jets.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.6, [1, 1, 1]], [1.4, [1.15, 1.3, 1.15]], [2, [1, 1, 1]], [2.6, [0.001, 0.001, 0.001]]] }]);
}

export const actions = [
  { id: 'erupt', label: 'Jets erupt', description: 'Jets of gas and dust burst from the sunlit side of the nucleus, grow for a moment and fade, as they do when the ice is heated.', parts: ['part_jets', 'part_nucleus'], durationSec: 2.6, loop: true, reversible: true },
  { id: 'tails_glow', label: 'Tails glow', description: 'The blue ion tail brightens and dims, as the solar wind changes in strength and speed.', parts: ['part_ion_tail', 'part_dust_tail', 'part_coma'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_ion_tail' }] },
  { id: 'spin', label: 'Nucleus spins', description: 'The nucleus turns about its axis, and as it does the jets sweep round and the comet\'s brightness changes.', parts: ['part_nucleus', 'part_ice_patches', 'part_jets'], durationSec: 8, loop: true, reversible: true },
  SHOW_AXIS('A rod shows the line the nucleus spins on.'),
  { id: 'cutaway', label: 'Open the coma', description: 'Cuts the gas coma and both tails in half, so the dark nucleus and the jets can be seen in the middle.', parts: ['part_coma', 'part_ion_tail', 'part_dust_tail'], params: { shell: ['part_coma', 'part_ion_tail', 'part_dust_tail'], axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
