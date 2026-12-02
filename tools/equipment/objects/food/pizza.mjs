import { noise3 } from '../../kit.mjs';
import { mixc } from '../../animalkit.mjs';

// A round pizza on a metal tray, one unit is a centimetre: 30 cm across. One eighth is a separate part so a slice can be lifted. The
// toppings are 14 pepperoni slices, 10 olive rings and 7 basil leaves.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A baked pizza on a tray, with a puffy golden crust, red tomato sauce, melted cheese with brown patches, pepperoni, olives and basil, and one slice that can be lifted. Lift the slice and watch the steam rise.',
};

const W = Math.PI / 4;
const inWedge = (x, z) => { const a = (Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2); return a < W; };

export async function build(b) {
  const { G } = b;
  const nz = noise3(67);
  const tray = b.part('tray', b.root, { label: 'Tray', info: 'A round metal baking tray. Metal spreads heat quickly and evenly, so the base cooks and crisps from underneath.', fixed: true });
  b.add(tray, G.rcyl(17.5, 0.7, 0.2, 48), 'aluminium', { p: [0, 0.35, 0] });
  const top = b.group('', b.root, { p: [0, 0.7, 0] });
  const layers = (a0, a1, mk) => {
    const seg = Math.max(8, Math.round(((a1 - a0) / (Math.PI * 2)) * 64));
    const crust = G.profile([[0, 0], [13.2, 0], [14.5, 0.3], [15.2, 1.3], [15.2, 2.2], [14.6, 2.7], [13.6, 2.3], [13.0, 1.3], [0, 1.1]], { seg, smooth: 2, phiStart: a0, phiLen: a1 - a0 });
    G.paint(crust, (x, y, z) => mixc([0.9, 0.7, 0.4], [0.7, 0.4, 0.14], Math.min(1, Math.max(0, (Math.hypot(x, z) - 12.5) / 2.5) * 0.7 + nz(x * 0.8, y, z * 0.8) * 0.3 + 0.2)));
    const sauce = G.profile([[0, 1.15], [13, 1.25]], { seg, phiStart: a0, phiLen: a1 - a0 });
    const cheese = G.displace(G.profile([[0, 1.45], [12.4, 1.45], [12.9, 1.3]], { seg, smooth: 2, phiStart: a0, phiLen: a1 - a0 }), (x, y, z) => 0.22 * nz(x * 0.7, 0, z * 0.7));
    G.paint(cheese, (x, y, z) => (nz(x * 0.5 + 9, 0, z * 0.5) > 0.2 ? [0.78, 0.5, 0.15] : mixc([0.98, 0.84, 0.46], [0.96, 0.76, 0.3], 0.5 + nz(x * 1.4, 0, z * 1.4) * 0.5)));
    const pep = [];
    const oli = [];
    const bas = [];
    for (let i = 0; i < 14; i++) { const r = 3.6 + ((i * 5) % 14) * 0.6; const a = i * 2.4; const x = Math.sin(a) * r; const z = Math.cos(a) * r; if (mk(x, z)) pep.push(G.cyl(1.75, 1.75, 0.4, 18).translate(x, 1.85, z)); }
    for (let i = 0; i < 10; i++) { const r = 2.5 + ((i * 7) % 10) * 0.95; const a = i * 3.1 + 0.7; const x = Math.sin(a) * r; const z = Math.cos(a) * r; if (mk(x, z)) oli.push(G.torus(0.62, 0.24, 6, 14).rotateX(Math.PI / 2).translate(x, 1.8, z)); }
    for (let i = 0; i < 7; i++) { const r = 4 + ((i * 3) % 7) * 1.2; const a = i * 2.9 + 1.3; const x = Math.sin(a) * r; const z = Math.cos(a) * r; if (mk(x, z)) bas.push(G.at(G.blob(1, { seed: i, amp: 0.1, ws: 8, hs: 6, squash: [1.3, 0.12, 0.8] }), { p: [x, 1.75, z], r: [0, a, 0] })); }
    return { crust, sauce, cheese, pep, oli, bas };
  };
  const mats = {
    crust: b.std('#ffffff', { rough: 0.85, double: true, name: 'pizza_crust' }), sauce: b.std('#c4301c', { rough: 0.6, double: true, name: 'tomato_sauce' }), cheese: b.std('#ffffff', { rough: 0.6, double: true, name: 'melted_cheese' }),
    pep: b.std('#b3261e', { rough: 0.6, name: 'pepperoni' }), oli: b.std('#2c2c24', { rough: 0.6, name: 'olive' }), bas: b.std('#2f7a2f', { rough: 0.7, double: true, name: 'basil' }),
  };
  const info = {
    crust: ['Crust', 'The edge and base, made of flour, water, yeast and salt. Yeast makes bubbles of gas that puff the dough, and the oven bakes it golden and crisp.'],
    sauce: ['Tomato sauce', 'Cooked tomato with garlic and herbs, spread thin. It is sharp and sweet, and its water turns to steam in the oven, which helps cook the toppings.'],
    cheese: ['Cheese', 'Mozzarella melts into a stretchy layer when it is hot, since the milk proteins hold the fat and water in a net. The brown patches are cheese that has dried and browned.'],
    toppings: ['Toppings', 'Slices of pepperoni, which is a spicy cured sausage, rings of olive and leaves of basil. Each cooks differently, and the pepperoni gives off red oil.'],
  };
  const build = (parent, a0, a1, mk, flat) => {
    const L = layers(a0, a1, mk);
    const mkp = (key, label, text) => b.part(key, parent, { label, info: text });
    if (!flat) {
      b.add(mkp('crust', ...info.crust), L.crust, mats.crust);
      b.add(mkp('sauce', ...info.sauce), L.sauce, mats.sauce);
      b.add(mkp('cheese', ...info.cheese), L.cheese, mats.cheese);
      const tp = mkp('toppings', ...info.toppings);
      if (L.pep.length) b.add(tp, G.merge(L.pep), mats.pep);
      if (L.oli.length) b.add(tp, G.merge(L.oli), mats.oli);
      if (L.bas.length) b.add(tp, G.merge(L.bas), mats.bas);
    } else {
      b.add(parent, L.crust, mats.crust);
      b.add(parent, L.sauce, mats.sauce);
      b.add(parent, L.cheese, mats.cheese);
      if (L.pep.length) b.add(parent, G.merge(L.pep), mats.pep);
      if (L.oli.length) b.add(parent, G.merge(L.oli), mats.oli);
      if (L.bas.length) b.add(parent, G.merge(L.bas), mats.bas);
    }
  };
  build(top, W, Math.PI * 2, (x, z) => !inWedge(x, z));
  const sl = b.moving('slice', top, { at: [0, 0, 0], label: 'Slice', info: 'One eighth of the pizza. A pizza of this size is cut into eight equal wedges, each with its own piece of crust, sauce, cheese and toppings.' });
  build(sl.part, 0, W, (x, z) => inWedge(x, z), true);
  const rise = Math.sin(W / 2) * 8;
  b.clip('lift_slice', [{ node: sl.pivot, move: [[0, [0, 0, 0]], [1.6, [rise, 4.5, Math.cos(W / 2) * 8]], [2.8, [rise, 4.5, Math.cos(W / 2) * 8]]], rotate: [[0, [0, 0, 0]], [1.6, [0.35, 0.2, 0]], [2.8, [0.35, 0.2, 0]]] }]);
}

export const actions = [
  { id: 'lift_slice', label: 'Lift a slice', description: 'One eighth of the pizza lifts up and out of the pie, tilted, as you take a slice, and shows the layers of crust, sauce and cheese on its cut edge.', parts: ['part_slice'], durationSec: 2.8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'steam', label: 'Steam rises', description: 'Steam rises from the hot cheese, the water that was in the sauce and the dough turning to vapour in the oven.', parts: ['part_cheese'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_cheese' }] },
];
