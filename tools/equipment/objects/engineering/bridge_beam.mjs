import { arrow, river, truck } from '../../mech.mjs';

// Three-span concrete beam bridge, metres. A box girder deck rests on two piers and two abutments. The arrows show
// that the top of a loaded beam is squeezed and the bottom is stretched.
export const meta = {
  grade: '6-8',
  description: 'A three-span beam bridge over a river: a box-girder deck with steel reinforcing inside, two piers on footings and an abutment at each bank. A truck drives over it, and the force arrows show the top of each span squeezed and the bottom stretched.',
};

const DECK_Y = 10;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  river(b, root, { w: 80, d: 28, y: 2 });

  const abut = b.part('abutments', root, { label: 'Abutments', info: 'Heavy concrete blocks at each bank. They hold up the ends of the deck and keep the soil of the approach road in place.', fixed: true });
  for (const s of [-1, 1]) {
    b.add(abut, G.rbox(14, 10, 12, 0.4), 'concrete', { p: [s * 34, 5, 0] });
    b.add(abut, G.rbox(16, 1, 24, 0.3), b.std('#5aa84a', { rough: 1, name: 'grass' }), { p: [s * 34, 10.0, 0] });
    b.add(abut, G.rbox(4.4, 1.4, 10, 0.2), 'steel', { p: [s * 26.2, DECK_Y - 1.4, 0] });
  }

  const piers = b.part('piers', root, { label: 'Piers', info: 'Columns that carry the weight of the deck down to the river bed. The footings are wider than the columns so the load spreads over more ground.', fixed: true });
  for (const x of [-8.5, 8.5]) {
    b.add(piers, G.rbox(8, 2.6, 12, 0.4), 'concrete', { p: [x, 1.3, 0] });
    for (const z of [-3.2, 3.2]) b.add(piers, G.rcyl(1.2, 7.5, 0.2, 20), 'concrete', { p: [x, 5.5, z] });
    b.add(piers, G.rbox(3, 1.0, 10, 0.2), 'concrete', { p: [x, DECK_Y - 2.6, 0] });
    b.add(piers, G.rbox(1.4, 0.4, 2.0, 0.1), 'rubber', { p: [x, DECK_Y - 2.0, -3.2] });
    b.add(piers, G.rbox(1.4, 0.4, 2.0, 0.1), 'rubber', { p: [x, DECK_Y - 2.0, 3.2] });
  }

  const deck = b.part('deck', root, { label: 'Concrete deck', info: 'The road slab and the box girder under it. Concrete is strong when squeezed but weak when stretched, so steel is cast into the lower part.' });
  b.add(deck, G.rbox(57, 0.5, 10.6, 0.1), b.std('#8d9096', { rough: 0.9, name: 'road' }), { p: [0, DECK_Y + 0.65, 0] });
  b.add(deck, G.merge([-4.7, 4.7].map((z) => G.at(G.rbox(57, 0.9, 0.6, 0.1), { p: [0, DECK_Y + 1.2, z] }))), 'concrete');
  b.add(deck, G.merge(Array.from({ length: 22 }, (_, i) => G.at(G.box(1.6, 0.02, 0.22), { p: [-26.25 + i * 2.5, DECK_Y + 0.92, 0] }))), 'white');
  const girder = b.part('girder', root, { label: 'Box girder', info: 'A hollow concrete beam under the road. Hollow, it is nearly as stiff as a solid beam but much lighter.' });
  b.add(girder, G.rbox(57, 1.6, 9.6, 0.25), b.std('#a9acb1', { rough: 0.9, double: true, name: 'girder_concrete' }), { p: [0, DECK_Y - 0.4, 0] });
  const bars = b.part('rebar', root, { label: 'Steel reinforcing', info: 'Steel bars cast into the bottom of the concrete. The bottom of a loaded span is stretched, and the steel carries that tension.' });
  const rb = [];
  for (const z of [-4, -2.4, -0.8, 0.8, 2.4, 4]) rb.push(G.at(G.cyl(0.06, 0.06, 55, 6), { p: [0, DECK_Y - 1.0, z], r: [0, 0, Math.PI / 2] }));
  for (let x = -27; x <= 27; x += 1.2) rb.push(G.at(G.cyl(0.04, 0.04, 8.4, 5), { p: [x, DECK_Y - 0.9, 0], r: [Math.PI / 2, 0, 0] }));
  b.add(bars, G.merge(rb), b.std('#8a4a2a', { metal: 0.7, rough: 0.7, name: 'rebar' }));
  const rails = b.part('railings', root, { label: 'Railings', info: 'Barriers along both sides of the road.' });
  for (const z of [-5, 5]) {
    b.add(rails, G.rbox(57, 0.12, 0.12, 0.03), 'steel', { p: [0, DECK_Y + 2.4, z] });
    b.add(rails, G.merge(Array.from({ length: 21 }, (_, i) => G.at(G.box(0.1, 1.2, 0.1), { p: [-27 + i * 2.7, DECK_Y + 1.8, z] }))), 'steel');
  }

  const tr = truck(b, root, 'truck');
  tr.pivot.setTranslation([-30, DECK_Y + 0.9, 0]);
  const forces = b.group('pivot_forces', root, { p: [0, DECK_Y, 0], s: [0.001, 0.001, 0.001] });
  const fp = b.part('force_arrows', forces, { label: 'Force arrows', info: 'Red arrows show compression (squeezing), blue arrows show tension (stretching). Under a load each span bends a little: its top is squeezed and its bottom is stretched.' });
  for (const cx of [-17, 0, 17]) {
    b.add(fp, G.merge([[-3.2, 0], [3.2, 0]].map(([x]) => arrow([cx + x * 1, 1.0, -5.7], [cx + (x > 0 ? 0.3 : -0.3) * 1, 1.0, -5.7], 0.12))), b.std('#d6453d', { emissive: '#7a1a14', rough: 0.4, name: 'compression' }));
    b.add(fp, G.merge([[-3.2, 0], [3.2, 0]].map(([x]) => arrow([cx + (x > 0 ? 0.3 : -0.3), -1.2, -5.7], [cx + x * 1.0 + (x > 0 ? 3 : -3), -1.2, -5.7], 0.12))), b.std('#3b73d1', { emissive: '#14327a', rough: 0.4, name: 'tension' }));
  }

  b.clip('drive', [{ node: tr.pivot, move: [[0, [0, 0, 0]], [7, [60, 0, 0]]] }]);
  b.clip('show_forces', [{ node: forces, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

const shell = ['part_deck', 'part_girder'];

export const actions = [
  { id: 'drive', label: 'Drive a truck across', description: 'A truck crosses the bridge from one bank to the other. The load moves from span to span, and the piers and abutments pass it down to the ground.', parts: ['part_truck', 'part_deck', 'part_piers'], durationSec: 7, loop: true, reversible: true },
  { id: 'show_forces', label: 'Show tension and compression', description: 'Red arrows squeeze the top of each span together and blue arrows pull the bottom apart. That is why the steel sits in the bottom of the beam.', parts: ['part_force_arrows', 'part_rebar', 'part_girder'], durationSec: 0.8, loop: false, reversible: true },
  { id: 'highlight_steel', label: 'Show the steel', description: 'The reinforcing bars glow inside the concrete.', parts: ['part_rebar'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_rebar' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the deck and girder open to show the hollow box and the steel bars in the concrete.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
