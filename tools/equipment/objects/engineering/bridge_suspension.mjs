import { arrow, bar, river, rod, truck } from '../../mech.mjs';

// Suspension bridge, metres. Two main cables hang over saddles on the towers and are fixed in concrete anchorages.
// Vertical hangers carry the truss deck from the cables.
export const meta = {
  grade: '9-12',
  description: 'A suspension bridge: two towers, two main cables, vertical hangers, a stiffened truss deck and a concrete anchorage on each bank. The arrows show the cables in tension and the towers squeezed. Cut the anchorages open to see how the cable strands are held.',
};

const TX = 20; // tower position
const TOP = 34;
const DECK = 10;
const ANCH = 35; // face of the anchorage
const SAG = 14; // cable height at mid-span
const ZC = 5.4;

const cableY = (x) => {
  const ax = Math.abs(x);
  if (ax <= TX) return SAG + (TOP - SAG) * (ax / TX) ** 2;
  return 12 + (TOP - 12) * ((ANCH - ax) / (ANCH - TX)) ** 1.25;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  river(b, root, { w: 90, d: 24, y: 1.6 });
  const steel = b.std('#c9ccd0', { metal: 0.8, rough: 0.35, name: 'cable_steel' });
  const paint = b.std('#c4402f', { rough: 0.4, coat: 0.6, name: 'bridge_red' });

  const towers = b.part('towers', root, { label: 'Towers', info: 'Tall steel towers that lift the cables high above the deck. They carry the whole weight of the bridge as compression straight down to their foundations.', fixed: true });
  for (const sx of [-1, 1]) {
    b.add(towers, G.rbox(12, 3, 12, 0.4), 'concrete', { p: [sx * TX, 1.5, 0] });
    for (const z of [-ZC, ZC]) {
      b.add(towers, G.at(G.extrudeB([[-1.5, 0], [1.5, 0], [1.0, TOP - 1], [-1.0, TOP - 1]], 2.4, { bevel: 0.3 }), { p: [sx * TX, 2.8, z] }), paint);
      b.add(towers, G.rbox(3.4, 0.8, 3, 0.2), 'steel', { p: [sx * TX, TOP + 0.4 - 1, z] });
    }
    for (const y of [16, 26, TOP - 2.5]) b.add(towers, G.rbox(1.6, 1.8, 2 * ZC, 0.3), paint, { p: [sx * TX, y, 0] });
    b.add(towers, G.merge([[-1, 1], [1, -1]].map(([a, c]) => bar([sx * TX, 17, -ZC * a], [sx * TX, 25, -ZC * c], 0.6, 0.5))), paint);
  }
  const saddles = b.part('saddles', root, { label: 'Saddles', info: 'Curved steel shoes on top of the towers. The cable rests in them and slides over smoothly instead of kinking.', fixed: true });
  for (const sx of [-1, 1]) for (const z of [-ZC, ZC]) b.add(saddles, G.rbox(3, 0.9, 2.2, 0.35), 'iron', { p: [sx * TX, TOP + 0.9, z] });

  const cab = b.part('main_cables', root, { label: 'Main cables', info: 'Each is thousands of steel wires bundled together. A hanging cable takes a curve called a parabola, and it is pulled tight by the deck it supports.' });
  for (const z of [-ZC, ZC]) {
    const xs = [];
    for (let x = -ANCH; x <= ANCH + 1e-6; x += 2) xs.push(x);
    b.add(cab, G.sweep(xs.map((x) => [x, cableY(x) + 0.5, z]), 0.38, { seg: xs.length * 3, radial: 10 }), steel);
  }
  const hang = b.part('hangers', root, { label: 'Hangers', info: 'Vertical ropes that hang from the main cable and hold up the deck at every few metres. They are in tension.' });
  const hs = [];
  for (let x = -18; x <= 18.01; x += 3) for (const z of [-ZC, ZC]) hs.push(rod([x, DECK + 1.3, z], [x, cableY(x) + 0.4, z], 0.07, 5));
  b.add(hang, G.merge(hs), 'steel');

  const sway = b.group('pivot_deck', root);
  const deck = b.part('deck', sway, { label: 'Truss deck', info: 'The road rests on a stiff steel truss. The truss spreads a heavy load over many hangers and keeps the road from rippling in the wind.' });
  b.add(deck, G.rbox(80, 0.7, 12.4, 0.15), b.std('#7e7e82', { rough: 0.95, name: 'asphalt' }), { p: [0, DECK + 0.55, 0] });
  b.add(deck, G.merge(Array.from({ length: 20 }, (_, i) => G.at(G.box(2, 0.02, 0.24), { p: [-38 + i * 4, DECK + 0.91, 0] }))), 'white');
  const tr = [];
  for (const z of [-ZC - 0.3, ZC + 0.3]) {
    tr.push(G.at(G.box(80, 0.3, 0.3), { p: [0, DECK + 1.2, z] }), G.at(G.box(80, 0.3, 0.3), { p: [0, DECK - 1.0, z] }));
    for (let x = -40; x < 40; x += 4) { tr.push(G.at(G.box(0.18, 2.2, 0.18), { p: [x, DECK + 0.1, z] })); tr.push(bar([x, (x / 4) % 2 ? DECK - 1 : DECK + 1.2, z], [x + 4, (x / 4) % 2 ? DECK + 1.2 : DECK - 1, z], 0.14, 0.14)); }
  }
  b.add(deck, G.merge(tr), b.std('#8a909a', { metal: 0.7, rough: 0.5, name: 'truss' }));
  const cross = [];
  for (let x = -40; x <= 40; x += 4) cross.push(G.at(G.box(0.2, 0.3, 12.8), { p: [x, DECK - 1.0, 0] }));
  b.add(deck, G.merge(cross), b.std('#8a909a', { metal: 0.7, rough: 0.5, name: 'truss' }));

  const anch = b.part('anchorages', root, { label: 'Anchorages', info: 'Massive blocks of concrete on each bank. The cables pull on them with enormous force, and the weight of the concrete holds the whole bridge in place.', fixed: true });
  const strands = b.part('anchor_strands', root, { label: 'Cable strands', info: 'Inside the anchorage the main cable splays out into separate strands. Each one wraps round a steel eyebar set deep in the concrete.', fixed: true });
  for (const sx of [-1, 1]) {
    b.add(anch, G.rbox(12, 13, 16, 0.5), b.std('#9a9a96', { rough: 0.95, double: true, name: 'anchor_concrete' }), { p: [sx * (ANCH + 5), 6.5, 0] });
    b.add(anch, G.rbox(16, 0.5, 20, 0.2), b.std('#5aa84a', { rough: 1, name: 'grass' }), { p: [sx * (ANCH + 5), 13.2, 0] });
    b.add(anch, G.rbox(20, 12, 20, 0.3), b.std('#7d6f58', { rough: 1, name: 'earth' }), { p: [sx * (ANCH + 14) , 6, 0] });
    const sp = [];
    for (const z of [-ZC, ZC]) for (let k = -2; k <= 2; k++) sp.push(rod([sx * ANCH, 12, z], [sx * (ANCH + 9), 6 + k * 1.1, z + k * 0.9], 0.12, 6), G.at(G.rcyl(0.35, 0.6, 0.1, 10), { p: [sx * (ANCH + 9.2), 6 + k * 1.1, z + k * 0.9], r: [0, 0, Math.PI / 2] }));
    b.add(strands, G.merge(sp), steel);
  }

  const truckObj = truck(b, sway, 'truck');
  truckObj.pivot.setTranslation([-37, DECK + 0.9, 0]);
  const fo = b.group('pivot_forces', root, { s: [0.001, 0.001, 0.001] });
  const fp = b.part('force_arrows', fo, { label: 'Force arrows', info: 'Blue arrows: the cables are in tension, pulled along their length. Red arrows: the towers are in compression, squeezed downward by the cables. Yellow: the weight of the deck.' });
  const blue = b.std('#3b73d1', { emissive: '#14327a', rough: 0.4, name: 'tension' });
  const red = b.std('#d6453d', { emissive: '#7a1a14', rough: 0.4, name: 'compression' });
  for (const sx of [-1, 1]) {
    b.add(fp, arrow([sx * 4, cableY(4) + 2.2, -ZC - 1.4], [sx * 13, cableY(13) + 2.2, -ZC - 1.4], 0.25), blue);
    b.add(fp, arrow([sx * 28, cableY(28) + 2.2, -ZC - 1.4], [sx * 33, cableY(33) + 2.2, -ZC - 1.4], 0.25), blue);
    b.add(fp, arrow([sx * TX, 31, -ZC - 2.2], [sx * TX, 17, -ZC - 2.2], 0.3), red);
  }
  b.add(fp, arrow([0, DECK + 6, ZC + 1.4], [0, DECK + 1.6, ZC + 1.4], 0.3), b.std('#f2cf2e', { emissive: '#7a6500', rough: 0.4, name: 'load' }));

  b.clip('drive', [{ node: truckObj.pivot, move: [[0, [0, 0, 0]], [7, [74, 0, 0]]] }]);
  b.clip('show_forces', [{ node: fo, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
  const s = 4;
  b.clip('wind_sway', [{ node: sway, move: Array.from({ length: 17 }, (_, k) => [(k / 16) * s, [0, 0.45 * Math.sin((k / 16) * Math.PI * 4), 0]]), rotate: Array.from({ length: 17 }, (_, k) => [(k / 16) * s, [0.04 * Math.sin((k / 16) * Math.PI * 4 + 1), 0, 0]]) }]);
}

const shell = ['part_anchorages'];

export const actions = [
  { id: 'drive', label: 'Drive across', description: 'A truck crosses. The extra weight goes through the hangers into the cables, and the cables pass it to the towers and anchorages.', parts: ['part_truck', 'part_deck', 'part_hangers', 'part_main_cables'], durationSec: 7, loop: true, reversible: true },
  { id: 'show_forces', label: 'Show tension and compression', description: 'Blue arrows follow the cables in tension, red arrows push down the towers in compression, and a yellow arrow marks the weight of the deck.', parts: ['part_force_arrows', 'part_main_cables', 'part_towers'], durationSec: 0.8, loop: false, reversible: true },
  { id: 'wind_sway', label: 'Wind sway', description: 'Gusts make the deck heave and twist slightly. The stiff truss and the way the deck is shaped keep this movement small.', parts: ['part_deck', 'part_hangers'], durationSec: 4, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the concrete anchorages to show the cable strands and eyebars inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
