import { rng } from '../../kit.mjs';

// A radial aluminium electrolytic capacitor, 1000 microfarads at 16 volts, one unit is a millimetre: a can 10 mm wide and 20 mm tall
// with 5 mm lead spacing. The wound foil is drawn as 8 rings, the real roll has dozens of turns.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'An electrolytic capacitor with its blue sleeve, white minus stripe, vent, rubber seal and two leads, and inside, the wound aluminium foils separated by paper soaked in electrolyte. Charge it to see the plus and minus charge stored on the foils, or cut the can open.',
};

const R = 5;
const H = 20;
const Y0 = 7;

export async function build(b) {
  const { G } = b;
  b.root.setTranslation([0, 0.01, 0]);
  const rand = rng('capacitor');
  const can = b.part('can', b.root, { label: 'Aluminium can', info: 'A thin aluminium can that holds the roll of foil and keeps the electrolyte in. The top is scored with a K shape, a vent, that opens if the capacitor gets too hot or is connected the wrong way round, and lets the gas out instead of making it burst.' });
  b.add(can, G.profile([[0, Y0 + H], [R - 0.6, Y0 + H, 1], [R, Y0 + H - 0.6], [R, Y0 + 0.6], [R - 0.3, Y0]], { seg: 36 }), b.std('#c8ccd2', { metal: 1, rough: 0.35, double: true, name: 'can' }));
  b.add(can, G.merge([G.box(0.25, 0.1, 6), G.box(0.25, 0.1, 3.6).rotateY(0.8).translate(1.1, 0, 1.2), G.box(0.25, 0.1, 3.6).rotateY(-0.8).translate(1.1, 0, -1.2)]), b.std('#8a8e94', { metal: 1, rough: 0.5, name: 'vent' }), { p: [-1.5, Y0 + H + 0.05, 0] });
  const sl = b.part('sleeve', b.root, { label: 'Plastic sleeve', info: 'A blue plastic wrap round the can, printed with the value, 1000 microfarads, the rated voltage, 16 volts, and a stripe with minus signs on the side of the negative lead. The sleeve is the insulation and the label.' });
  b.add(sl, G.profile([[R + 0.05, Y0 + 0.9], [R + 0.05, Y0 + H - 0.5]], { seg: 36 }), b.std('#2a4aa0', { rough: 0.4, coat: 0.5, double: true, name: 'sleeve' }));
  b.add(sl, G.profile([[R + 0.08, Y0 + 1.2], [R + 0.08, Y0 + H - 0.8]], { seg: 36, phiStart: Math.PI * 0.3, phiLen: Math.PI * 0.4 }), b.std('#d8dce0', { rough: 0.5, double: true, name: 'stripe' }));
  b.add(sl, G.merge([0, 1, 2, 3].map((i) => G.text('-', { size: 1.7, depth: 0.1, weight: 0.3 }).translate(0, 0, 0).translate(0, Y0 + 3 + i * 3.6, 0))), b.std('#2a4aa0', { rough: 0.4, name: 'minus' }), { p: [Math.sin(Math.PI * 0.5) * (R + 0.15), 0, Math.cos(Math.PI * 0.5) * (R + 0.15)], r: [0, Math.PI / 2, 0] });
  b.add(sl, G.text('1000 µF', { size: 1.5, depth: 0.1, weight: 0.2 }), b.std('#e8ecf0', { rough: 0.5, name: 'label' }), { p: [0, Y0 + 14, -(R + 0.1)], r: [0, Math.PI, 0] });
  b.add(sl, G.text('16 V', { size: 1.5, depth: 0.1, weight: 0.2 }), b.std('#e8ecf0', { rough: 0.5, name: 'label' }), { p: [0, Y0 + 10, -(R + 0.1)], r: [0, Math.PI, 0] });
  const seal = b.part('rubber_seal', b.root, { label: 'Rubber seal', info: 'A disc of rubber at the bottom of the can, with the two leads going through it. It closes the can so the electrolyte cannot leak or dry out. If the seal ages, the capacitor dries and its value falls, which is the commonest reason old electronics fail.' });
  b.add(seal, G.rcyl(R - 0.4, 1.6, 0.3, 28), b.std('#1a1a1c', { rough: 0.85, name: 'seal' }), { p: [0, Y0 + 0.2, 0] });
  const lg = b.part('leads', b.root, { label: 'Leads', info: 'Two wires. The longer one is the positive lead, the anode. The shorter, next to the white stripe, is the negative. An electrolytic capacitor must be connected the right way round, since the thin oxide film on the anode only forms in one direction.' });
  b.add(lg, G.cyl(0.3, 0.3, Y0 + 10, 8), 'steel', { p: [-2.5, (Y0 - 10) / 2 + 0, 0] });
  b.add(lg, G.cyl(0.3, 0.3, Y0 + 7, 8), 'steel', { p: [2.5, (Y0 - 7) / 2 + 0, 0] });
  b.add(lg, G.text('+', { size: 1.4, depth: 0.1, weight: 0.2 }), b.std('#d8dce0', { rough: 0.5, name: 'plus' }), { p: [-2.5, Y0 + 2, R + 0.12] });

  // Inside: foils wound in turns, with paper between.
  const wd = b.part('foil_roll', b.root, { label: 'Wound foils', info: 'Two long strips of aluminium foil, the anode and the cathode, with paper soaked in electrolyte between them, rolled up like a Swiss roll. The anode is etched, so its surface is rough with tiny pits, which multiplies its area up to 100 times, and its surface has a layer of insulating aluminium oxide only a few billionths of a metre thick. That layer is the dielectric, and its thinness gives the big capacitance.' });
  const mats = [b.std('#d6dade', { metal: 1, rough: 0.3, double: true, name: 'anode_foil' }), b.std('#e8dcb8', { rough: 0.8, double: true, name: 'paper' }), b.std('#aab0b8', { metal: 1, rough: 0.4, double: true, name: 'cathode_foil' }), b.std('#e8dcb8', { rough: 0.8, double: true, name: 'paper' })];
  for (let i = 0; i < 8; i++) { const r = 4.2 - i * 0.48; b.add(wd, G.cyl(r, r, H - 3.6, 28, true), mats[i % 4], { p: [0, Y0 + 0.6 + (H - 3.6) / 2 + 1.0, 0] }); }
  const ch = b.moving('stored_charge', b.root, { at: [0, Y0 + H / 2, 0], label: 'Stored charge', info: 'The charge held by the capacitor. When it is connected to a battery, electrons are pushed on to the cathode foil, which becomes negative, and are drawn off the anode foil, which becomes positive. The charges attract each other across the thin oxide film but cannot cross it, so they stay there and the energy is stored. At 16 V this one holds 0.128 coulomb and 0.13 joule.' });
  const pl = [];
  const mn = [];
  for (let i = 0; i < 26; i++) { const a = rand() * 6.283; const z = Y0 + 3.4 + rand() * (H - 8); pl.push(G.at(G.sphere(0.26, 6, 4), { p: [Math.cos(a) * 3.9, z, Math.sin(a) * 3.9] })); mn.push(G.at(G.sphere(0.26, 6, 4), { p: [Math.cos(a + 0.2) * 2.3, z + 0.3, Math.sin(a + 0.2) * 2.3] })); }
  b.add(ch.part, G.merge(pl), b.std('#e04a3a', { emissive: '#b82010', rough: 0.4, name: 'plus_charge' }));
  b.add(ch.part, G.merge(mn), b.std('#4a8ae8', { emissive: '#1a50a8', rough: 0.4, name: 'minus_charge' }));
  b.place(ch.pivot, { p: [0, Y0 + H / 2, 0], s: 0.001 });
  b.clip('charge', [{ node: ch.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.5, [1, 1, 1]]] }]);
}

const shell = ['part_can', 'part_sleeve', 'part_foil_roll'];
export const actions = [
  { id: 'charge', label: 'Charge it', description: 'Positive charge builds up on the anode foil and negative charge on the cathode foil. The charges stay in place, held apart by the thin oxide film, which is how the capacitor stores energy.', parts: ['part_stored_charge', 'part_foil_roll'], durationSec: 1.5, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'discharge_glow', label: 'Show the dielectric', description: 'The foils glow in turn to show the two plates that hold charge and the thin insulating layer between them.', parts: ['part_foil_roll'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_foil_roll' }] },
  { id: 'cutaway', label: 'Cut the can open', description: 'Cuts the can, the sleeve and the roll of foil in half to show the layers of foil and paper wound round and round.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
