
// A small printed circuit board with parts on it, one unit is a millimetre: 100 mm by 70 mm and 1.6 mm thick, which is the standard
// thickness. Layers are shown in a stack: silkscreen printing, solder mask, top copper, the fibreglass core, bottom copper. Copper is 35
// micrometres thick (1 ounce), drawn about 3 times thicker, and the stack is pulled apart when you ask for it.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'A printed circuit board: fibreglass core, copper tracks on the top and bottom, green solder mask, white silkscreen printing, holes joined through the board by vias, and parts soldered on: a chip, resistors, capacitors and a connector. Pull the layers apart to see how it is built.',
};

const BW = 100;
const BD = 70;
const T = 1.6;
const Y0 = 6;
const pads = [[-30, 18], [-14, 18], [2, 18], [18, 18], [34, 18], [-30, -18], [-14, -18], [2, -18], [18, -18], [34, -18], [-38, 0], [40, 0]];
const tracks = [[[-30, 18], [-30, 8], [-14, 8], [-14, 18]], [[-14, -18], [-14, -8], [2, -8], [2, -18]], [[2, 18], [2, 8], [18, 8], [18, 18]], [[18, -18], [18, -8], [34, -8], [34, -18]], [[-38, 0], [-22, 0], [-22, 8]], [[40, 0], [26, 0], [26, 8], [34, 18]], [[-30, -18], [-30, -4], [-8, -4]], [[-8, -4], [-8, 4]]];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const sPe = b.part('standoffs', root, { label: 'Spacers', info: 'Four plastic spacers that hold the board off the bench so the under side can be seen.', fixed: true });
  for (const [x, z] of [[-45, -30], [45, -30], [-45, 30], [45, 30]]) b.add(sPe, G.cyl(2.2, 2.2, Y0 + 0.2, 8), 'white', { p: [x, (Y0 + 0.2) / 2 - 0.1, z] });

  const lay = (name, y, d, render) => { const g = b.group(`pivot_${name}`, root, { p: [0, 0, 0] }); const part = b.part(name, g, render); return { g, part }; };
  const sk = lay('layer_silkscreen', 0, 0, { label: 'Silkscreen', info: 'White paint printed over the mask. It carries the names of the parts, the outlines of where they go and the markings of pin 1. It is only for people, and does not do anything electrically.' });
  const parts = lay('layer_components', 0, 0, { label: 'Components', info: 'The parts soldered to the board: a chip with gull-wing legs, resistors and capacitors that are tiny blocks with metal ends and a connector. Parts like these are placed by machines at thousands an hour, and the solder is melted in an oven.' });
  const mk = lay('layer_mask', 0, 0, { label: 'Solder mask', info: 'A thin layer of green lacquer over the copper. It keeps solder off the tracks, so it only sticks to the bare pads, and it guards the copper from damp and from short circuits. Green is the usual colour for historical reasons, and boards are also made in other colours.' });
  const tc = lay('layer_top_copper', 0, 0, { label: 'Top copper', info: 'The copper tracks and pads on the top. The tracks are the wires of the circuit. They are made by covering the whole board in copper and etching away everything except the pattern with acid.' });
  const co = lay('layer_core', 0, 0, { label: 'Fibreglass core', info: 'The base: woven glass fibre soaked in epoxy resin, called FR-4. It is stiff, does not conduct and withstands the heat of soldering. A board with only two copper layers has this one layer between them.' });
  const bc = lay('layer_bottom_copper', 0, 0, { label: 'Bottom copper', info: 'The copper tracks of the other side. Where a signal has to cross another track it goes to the other side through a via. Complex boards have many layers in a stack, 8 or more for a computer.' });

  b.add(co.part, G.box(BW, T - 0.7, BD), b.std('#c8b878', { rough: 0.8, name: 'fr4' }), { p: [0, Y0 + 0.35 + (T - 0.7) / 2, 0] });
  const cuMat = b.std('#d8923a', { metal: 1, rough: 0.35, name: 'copper' });
  const tg = () => G.merge(tracks.flatMap((pl) => pl.slice(1).map((p, i) => { const a = pl[i]; const len = Math.hypot(p[0] - a[0], p[1] - a[1]); return G.at(G.box(len + 1.0, 0.1, 1.0), { p: [(a[0] + p[0]) / 2, 0, (a[1] + p[1]) / 2], r: [0, -Math.atan2(p[1] - a[1], p[0] - a[0]), 0] }); })));
  b.add(tc.part, tg(), cuMat, { p: [0, Y0 + T - 0.3, 0] });
  b.add(tc.part, G.merge(pads.map(([x, z]) => G.cyl(2.0, 2.0, 0.1, 14).translate(x, 0, z))), cuMat, { p: [0, Y0 + T - 0.3, 0] });
  b.add(bc.part, G.merge(tracks.map((pl) => pl.map((p) => [p[0], -p[1]])).flatMap((pl) => pl.slice(1).map((p, i) => { const a = pl[i]; const len = Math.hypot(p[0] - a[0], p[1] - a[1]); return G.at(G.box(len + 1.0, 0.1, 1.0), { p: [(a[0] + p[0]) / 2, 0, (a[1] + p[1]) / 2], r: [0, -Math.atan2(p[1] - a[1], p[0] - a[0]), 0] }); }))), cuMat, { p: [0, Y0 + 0.2, 0] });
  b.add(bc.part, G.merge(pads.map(([x, z]) => G.cyl(2.0, 2.0, 0.1, 14).translate(x, 0, -z))), cuMat, { p: [0, Y0 + 0.2, 0] });

  const maskMat = b.std('#1f8a4a', { rough: 0.35, coat: 0.6, alpha: 0.82, double: true, name: 'mask' });
  const mg = [G.box(BW, 0.18, BD)];
  b.add(mk.part, mg[0], maskMat, { p: [0, Y0 + T - 0.12, 0] });
  b.add(mk.part, G.box(BW, 0.18, BD), maskMat, { p: [0, Y0 + 0.04, 0] });
  b.add(mk.part, G.merge(pads.map(([x, z]) => G.cyl(2.3, 2.3, 0.22, 14).translate(x, 0, z))), b.std('#c9ccd0', { metal: 1, rough: 0.25, name: 'solder_pad' }), { p: [0, Y0 + T - 0.08, 0] });

  const vias = b.part('vias', root, { label: 'Vias', info: 'Small holes through the board with a plated copper tube inside. They join a track on the top to one on the bottom. A via is made by drilling the board and plating the walls of the hole with copper. Some boards have thousands.' });
  for (const [x, z] of [[-22, 8], [26, 8], [-8, 4], [-14, 8], [18, 8], [2, -8]]) {
    b.add(vias, G.merge([G.profile([[1.1, 0], [1.1, T]], { seg: 10 }).translate(0, 0, 0)]), b.std('#e8a860', { metal: 1, rough: 0.3, double: true, name: 'via' }), { p: [x, Y0, z] });
    b.add(vias, G.cyl(1.9, 1.9, 0.12, 12), cuMat, { p: [x, Y0 + T + 0.0, z] });
  }
  const mh = b.part('mounting_holes', root, { label: 'Mounting holes', info: 'Four large holes in the corners for screws. A ring of bare copper round each is joined to ground and makes the electrical link to the case.', fixed: true });
  for (const [x, z] of [[-45, -30], [45, -30], [-45, 30], [45, 30]]) b.add(mh, G.profile([[3.2, 0], [3.2, T], [2.3, T], [2.3, 0]], { seg: 14 }), b.std('#c9ccd0', { metal: 1, rough: 0.3, double: true, name: 'plated_hole' }), { p: [x, Y0, z] });

  const top = Y0 + T + 0.1;
  const ch = b.std('#1c1c1e', { rough: 0.4, name: 'ic' });
  b.add(parts.part, G.rbox(14, 2.2, 14, 0.4), ch, { p: [-4, top + 1.1, 0] });
  b.add(parts.part, G.merge(Array.from({ length: 32 }, (_, i) => { const side = Math.floor(i / 8); const k = i % 8; const o = (k - 3.5) * 1.6; const r = 8.2; const p = side === 0 ? [o, -r] : side === 1 ? [r, o] : side === 2 ? [o, r] : [-r, o]; return G.box(side % 2 ? 2.2 : 0.4, 0.2, side % 2 ? 0.4 : 2.2).translate(p[0] - 4, top + 0.2, p[1]); })), 'steel');
  [[-30, 18], [-14, 18], [2, 18], [18, 18], [34, 18]].forEach(([x, z], i) => { b.add(parts.part, G.box(3.2, 0.6, 1.6), b.std(i % 2 ? '#1c1c1e' : '#6a4a2a', { rough: 0.5, name: 'smd_body' }), { p: [x, top + 0.3, z] }); b.add(parts.part, G.merge([-1.6, 1.6].map((dx) => G.box(0.5, 0.65, 1.7).translate(dx, 0, 0))), 'steel', { p: [x, top + 0.32, z] }); });
  b.add(parts.part, G.merge([-30, -14, 2, 18, 34].map((x) => G.cyl(3.2, 3.2, 8, 12).translate(x, 0, 0))), b.std('#2a2a2e', { rough: 0.5, name: 'capacitor' }), { p: [0, top + 4, -18] });
  b.add(parts.part, G.merge([-30, -14, 2, 18, 34].map((x) => G.cyl(3.0, 3.0, 0.6, 12).translate(x, 3.9, 0))), b.std('#c9ccd0', { metal: 1, rough: 0.4, name: 'cap_top' }), { p: [0, top + 4, -18] });
  b.add(parts.part, G.rbox(8, 10, 40, 0.4), b.std('#2a5a9a', { rough: 0.5, name: 'connector' }), { p: [43, top + 5, 0] });
  b.add(sk.part, G.merge([['R1', -30, 13], ['R2', -14, 13], ['R3', 2, 13], ['C1', -30, -12], ['U1', -4, -9.5], ['J1', 36, 24]].map(([t, x, z]) => G.text(t, { size: 2.4, depth: 0.05, weight: 0.3 }).rotateX(-Math.PI / 2).translate(x, 0, z))), b.std('#f0f0ea', { rough: 0.6, name: 'silk' }), { p: [0, top + 0.05, 0] });
  b.add(sk.part, G.merge([[-4, 0, 16, 16], [-30, 18, 5, 3], [-14, 18, 5, 3], [2, 18, 5, 3]].map(([x, z, w, d]) => G.box(w, 0.04, 0.35).translate(x, 0, z + d / 2 + 0.4))), b.std('#f0f0ea', { rough: 0.6, name: 'silk' }), { p: [0, top + 0.03, 0] });

  b.clip('pull_layers', [
    { node: sk.g, move: [[0, [0, 0, 0]], [1.5, [0, 36, 0]], [3, [0, 36, 0]]] },
    { node: parts.g, move: [[0, [0, 0, 0]], [1.5, [0, 36, 0]], [3, [0, 36, 0]]] },
    { node: mk.g, move: [[0, [0, 0, 0]], [1.5, [0, 24, 0]], [3, [0, 24, 0]]] },
    { node: tc.g, move: [[0, [0, 0, 0]], [1.5, [0, 12, 0]], [3, [0, 12, 0]]] },
    { node: bc.g, move: [[0, [0, 0, 0]], [1.5, [0, -12, 0]], [3, [0, -12, 0]]] },
  ]);
}

export const actions = [
  { id: 'pull_layers', label: 'Pull the layers apart', description: 'The silkscreen with the parts, the solder mask and the top copper lift one by one while the bottom copper drops, leaving the fibreglass core in the middle.', parts: ['part_layer_silkscreen', 'part_layer_components', 'part_layer_mask', 'part_layer_top_copper', 'part_layer_core', 'part_layer_bottom_copper'], durationSec: 3, loop: false, reversible: true },
  { id: 'signal', label: 'Follow a signal', description: 'A signal runs along a track from one pad to another, goes through a via to the other side of the board and comes back up.', parts: ['part_layer_top_copper', 'part_layer_bottom_copper', 'part_vias'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_layer_top_copper', params: { path: [[-30, 7.6, 18], [-30, 7.6, 8], [-14, 7.6, 8], [-14, 7.6, 18]], speed: 20 } }, { id: 'glow_pulse', part: 'part_vias' }] },
  { id: 'warm', label: 'Components glow', description: 'The parts on the board glow as they would when working.', parts: ['part_layer_components'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_layer_components' }] },
];
