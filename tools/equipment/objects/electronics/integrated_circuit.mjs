
// A 14-pin dual in-line integrated circuit (like a 74HC00 with four NAND gates), one unit is a millimetre: 19.2 mm by 6.4 mm by 3.3 mm
// package. The silicon die inside is only about 1.5 mm across. A magnified stack of the layers of a few transistors stands next to it, drawn
// about 100 times larger than the real layers, with the real thickness of the die in the layers much smaller than a hair.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'A 14-pin integrated circuit chip: black plastic package, metal lead frame and pins, the silicon die and the thin bond wires that join it to the pins. Next to it stands a magnified stack of the chip\'s layers. Cut the package open, follow the signal from pin to die, or pull the layers apart.',
};

const PL = 19.2;
const PW = 6.4;
const PH = 3.3;
const LEG = 3.4;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const Y0 = 3.5;
  const IC = [-14, 0];
  const pk = b.part('package', root, { label: 'Plastic package', info: 'Black epoxy plastic moulded round the chip. It protects the silicon from water, dirt and light, which can upset a transistor, and spreads the heat. A dot or a notch at one end marks pin 1. The package is a tiny fraction of the size of the chip it holds.' });
  b.add(pk, G.rbox(PL, PH, PW, 0.5), b.std('#1c1c1e', { rough: 0.4, coat: 0.4, double: true, name: 'package' }), { p: [IC[0], Y0 + PH / 2, 0] });
  b.add(pk, G.cyl(0.6, 0.6, 0.1, 12), b.std('#4a4a4e', { rough: 0.6, name: 'dot' }), { p: [IC[0] - PL / 2 + 1.8, Y0 + PH + 0.04, 1.8] });
  b.add(pk, G.cyl(1.4, 1.4, 0.15, 14, true), b.std('#0e0e10', { rough: 0.5, name: 'notch' }), { p: [IC[0] - PL / 2 + 0.2, Y0 + PH - 0.1, 0], r: [0, 0, 0] });
  b.add(pk, G.text('74HC00', { size: 1.5, depth: 0.05, weight: 0.2 }), b.std('#d8d8d8', { rough: 0.5, name: 'marking' }), { p: [IC[0], Y0 + PH + 0.03, -0.8], r: [-Math.PI / 2, 0, 0] });

  const pn = b.part('pins', root, { label: 'Pins', info: 'Fourteen metal legs, seven down each side, 2.54 millimetres apart so that they plug into a socket or a breadboard. Pin 7 is ground and pin 14 is the supply. The others are the inputs and outputs of the four gates. Pins are numbered anticlockwise from the dot.' });
  const pg = [];
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const x = IC[0] - 7.62 + i * 2.54;
    pg.push(G.box(0.5, 0.25, 1.4).translate(x, Y0 + 0.6, s * (PW / 2 + 0.6)));
    pg.push(G.box(0.5, Y0 - 0.3, 0.25).translate(x, Y0 / 2 - 0.1 + 0.15, s * (PW / 2 + 1.25)));
    pg.push(G.box(0.5, 1.2, 0.25).translate(x, Y0 + 0.6 + 0.1, s * (PW / 2 + 1.25)));
  }
  b.add(pn, G.merge(pg), b.std('#c9ccd0', { metal: 1, rough: 0.3, name: 'pins' }));

  const lf = b.part('lead_frame', root, { label: 'Lead frame', info: 'A stamped sheet of copper alloy inside the package: a flat pad in the middle that the die is glued to, and the inner ends of the pins. The plastic is moulded round it while all the legs are still joined, and then they are cut apart.' });
  b.add(lf, G.box(3.4, 0.2, 2.2), b.std('#d8b070', { metal: 1, rough: 0.35, name: 'pad' }), { p: [IC[0], Y0 + 1.2, 0] });
  b.add(lf, G.merge(Array.from({ length: 14 }, (_, i) => { const s = i < 7 ? -1 : 1; const x = IC[0] - 7.62 + (i % 7) * 2.54; return G.box(0.5, 0.2, 2.4).translate(x, 0, s * (PW / 2 - 1.2)); })), b.std('#d8b070', { metal: 1, rough: 0.35, name: 'lead_inner' }), { p: [0, Y0 + 1.2, 0] });

  const die = b.part('die', root, { label: 'Silicon die', info: 'The chip itself: a sliver of pure silicon about 1.5 millimetres across and half a millimetre thick, with many transistors on its top face. Hundreds of dies are made at once on a wafer as big as a dinner plate and cut apart. Later chips have billions of transistors on a die this size.' });
  b.add(die, G.box(1.6, 0.35, 1.6), b.std('#5a5a68', { metal: 0.7, rough: 0.25, name: 'die' }), { p: [IC[0], Y0 + 1.5, 0] });
  b.add(die, G.merge([-0.5, 0, 0.5].flatMap((x) => [-0.4, 0.4].map((z) => G.box(0.3, 0.02, 0.2).translate(x, 0, z)))), b.std('#3a6ad0', { rough: 0.3, name: 'circuit' }), { p: [IC[0], Y0 + 1.69, 0] });

  const bw = b.part('bond_wires', root, { label: 'Bond wires', info: 'Gold or copper wires about 25 micrometres thick, a third of the width of a hair. A machine welds one end to a pad on the die and the other to a lead, joining 14 pins to the chip, in a fraction of a second each.' });
  const wires = [];
  for (let i = 0; i < 14; i++) { const s = i < 7 ? -1 : 1; const x = IC[0] - 7.62 + (i % 7) * 2.54; wires.push(G.sweep([[IC[0] + ((i % 7) - 3) * 0.2, Y0 + 1.7, s * 0.7], [(x + IC[0] + ((i % 7) - 3) * 0.2) / 2, Y0 + 2.4, s * 1.4], [x, Y0 + 1.4, s * (PW / 2 - 1.5)]], 0.05, { seg: 8, radial: 4 })); }
  b.add(bw, G.merge(wires), b.std('#e2b53c', { metal: 1, rough: 0.25, name: 'gold' }));

  // Magnified layer stack
  const MX = 12;
  const lay = b.part('die_layers', root, { label: 'Layers of the chip', info: 'A magnified stack of the layers, from the silicon at the bottom to the metal wiring at the top. Transistors are made in the silicon and a layer of polysilicon on glass that makes the gates, then insulating layers with tiny plugs, and layers of copper or aluminium wire on top to join them. It has up to 15 metal layers. The whole stack of a real chip is thinner than a fingerprint ridge.' });
  const defs = [['#6a6a78', 'silicon', 0.0], ['#b86ac0', 'doped', 1.0], ['#e8a050', 'gate', 2.0], ['#c8d8e8', 'oxide', 3.0], ['#c0703f', 'metal1', 4.0], ['#d9dde2', 'metal2', 5.0]];
  const pv = defs.map(([c, n, k], i) => {
    const g = b.group(`pivot_layer_${i + 1}`, lay, { p: [0, 0, 0] });
    const sl = G.box(9, i === 0 ? 1.4 : 0.55, 9);
    b.add(g, sl, b.std(c, { rough: 0.4, metal: i > 3 ? 0.9 : 0.1, alpha: n === 'oxide' ? 0.55 : 1, double: n === 'oxide', name: `layer_${n}` }), { p: [MX, 2 + k * 1.2 + (i === 0 ? 0 : 0.5), 14] });
    if (n === 'gate') b.add(g, G.merge([-2.5, 0, 2.5].map((z) => G.box(9, 0.35, 0.9).translate(0, 0.45, z))), b.std('#a04a20', { rough: 0.4, name: 'gate_stripe' }), { p: [MX, 2 + k * 1.2 + 0.5, 14] });
    if (n === 'doped') b.add(g, G.merge([-3, 3].map((x) => G.box(2, 0.5, 6).translate(x, 0.4, 0))), b.std('#5a3a9a', { rough: 0.4, name: 'well' }), { p: [MX, 2 + k * 1.2 + 0.5, 14] });
    if (n === 'metal1') b.add(g, G.merge([-3, 0, 3].map((x) => G.box(0.7, 0.3, 8).translate(x, 0.4, 0))), b.std('#e8a070', { metal: 1, rough: 0.3, name: 'wire' }), { p: [MX, 2 + k * 1.2 + 0.5, 14] });
    return g;
  });

  b.clip('explode_layers', pv.map((g, i) => ({ node: g, move: [[0, [0, 0, 0]], [1.5, [0, i * 3.2, 0]], [3, [0, i * 3.2, 0]]] })));
}

const shell = ['part_package'];
export const actions = [
  { id: 'explode_layers', label: 'Pull the layers apart', description: 'The six layers of the magnified chip slide upwards one above the other: silicon, doped wells, gate stripes, insulating oxide and two layers of metal.', parts: ['part_die_layers'], durationSec: 3, loop: false, reversible: true },
  { id: 'signal', label: 'Follow a signal', description: 'A signal enters at one pin, goes along the lead and the bond wire to the die, is dealt with by the transistors, and comes out at another pin.', parts: ['part_pins', 'part_bond_wires', 'part_die', 'part_lead_frame'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_bond_wires', params: { path: [[-20.3, 0.5, 4.1], [-20.3, 6, 3.3], [-14, 6.1, 1.2], [-14, 5.4, 0], [-14, 6.1, -1.2], [-11, 6.1, -3.3], [-8.4, 4, -4.1]], speed: 12 } }, { id: 'glow_pulse', part: 'part_die' }] },
  { id: 'cutaway', label: 'Open the package', description: 'Slices the black plastic through the middle to show the die on its pad, the bond wires and the leads.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
