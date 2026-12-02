// AA alkaline cell standing on its negative end, one unit is a millimetre. The can is the positive side, the zinc gel
// is the negative side, and the brass nail carries the negative charge to the bottom cap.
export const meta = {
  grade: '6-8',
  unit: 0.001,
  description: 'An AA alkaline battery you can open: steel can, manganese dioxide cathode, paper separator, zinc anode and the brass nail that leads to the negative cap.',
};

const R = 7.2;
const TOP = 50.2;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const steel = b.std('#b9bec4', { metal: 1, rough: 0.28, name: 'can_steel' });
  const steelIn = b.std('#9ca1a8', { metal: 1, rough: 0.4, double: true, name: 'can_inside' });

  // Can with the positive nub, rolled bead near the top
  const can = b.part('can', root, { label: 'Steel can', info: 'The steel case holds everything and is also the positive contact, because the cathode presses against it from inside.' });
  b.add(can, G.profile([[R - 0.3, 3.0], [R, 3.3], [R, TOP - 1.0], [R - 0.5, TOP - 0.2], [2.8, TOP - 0.2], [2.8, TOP + 0.9, 1], [2.6, TOP + 1.0]], { seg: 48 }), steelIn);
  b.add(can, G.profile([[R - 0.8, TOP - 0.4], [R - 0.8, TOP - 5], [R - 0.2, TOP - 5.4]], { seg: 48 }), steel);
  const plus = b.part('positive_terminal', root, { label: 'Positive terminal', info: 'The raised nub on the can. Current leaves the battery here when a circuit is closed.' });
  b.add(plus, G.profile([[0, TOP + 1.3], [2.5, TOP + 1.2], [2.9, TOP + 0.6], [2.9, TOP - 0.2], [0, TOP - 0.2]], { seg: 32, smooth: 3 }), 'chrome');

  // Label wrapped round the can: stripes, marks and lettering
  const label = b.part('label', root, { label: 'Label', info: 'A thin plastic wrap that carries the brand, the voltage and the markings for the positive end.' });
  b.add(label, G.profile([[R + 0.08, 6], [R + 0.08, TOP - 6]], { seg: 48 }), b.std('#1b1c1f', { rough: 0.35, coat: 0.6, double: true, name: 'label' }));
  await b.decal(label, { preset: 'stripes', a: '#c8872a', b: '#1b1c1f', n: 9 }, G.decalBand(R + 0.12, R + 0.12, 3.2, Math.PI * 2, 48), { p: [0, 12, 0] });
  await b.decal(label, { preset: 'stripes', a: '#c8872a', b: '#1b1c1f', n: 9 }, G.decalBand(R + 0.12, R + 0.12, 3.2, Math.PI * 2, 48), { p: [0, TOP - 9, 0] });
  b.add(label, G.bend(G.text('ALKALINE', { size: 1.8, depth: 0.15, weight: 0.28 }), R + 0.1), b.std('#f2cf2e', { rough: 0.4, coat: 0.5, name: 'print' }), { p: [0, 29, 0] });
  b.add(label, G.bend(G.text('AA 1.5 V', { size: 1.6, depth: 0.15, weight: 0.26 }), R + 0.1), 'white', { p: [0, 22, 0] });
  b.add(label, G.bend(G.text('+', { size: 5, depth: 0.15, weight: 0.8 }), R + 0.1), 'white', { p: [0, TOP - 14.5, 0] });
  b.add(label, G.bend(G.text('-', { size: 5, depth: 0.15, weight: 0.8 }), R + 0.1).rotateY(Math.PI), 'white', { p: [0, 14, 0] });

  // Inside the can: cathode ring, separator, anode, collector
  const cathode = b.part('cathode', root, { label: 'Manganese dioxide cathode', info: 'A dark ring of manganese dioxide packed against the can. It takes up electrons in the reaction.' });
  const cath = G.profile([[R - 0.9, 4.2], [R - 0.9, TOP - 5.8], [3.9, TOP - 5.8], [3.9, 4.2]], { seg: 40 });
  G.paint(cath, (x, y, z) => { const n = Math.sin(x * 9.1 + y * 7.3) * Math.cos(z * 8.7 - y * 5.9); return n > 0.55 ? [0.28, 0.27, 0.3] : [0.1, 0.1, 0.11]; });
  b.add(cathode, cath, b.std('#ffffff', { rough: 0.9, double: true, name: 'mno2' }));
  const sep = b.part('separator', root, { label: 'Separator', info: 'A paper tube that lets ions pass but keeps the anode and cathode from touching and shorting the cell.' });
  b.add(sep, G.profile([[3.9, 4.6], [3.9, TOP - 6.4], [3.75, TOP - 6.4], [3.75, 4.6]], { seg: 32 }), b.std('#f4f1e6', { rough: 1, double: true, name: 'paper' }));
  const anode = b.part('anode', root, { label: 'Zinc anode', info: 'A gel full of zinc powder. Zinc gives up electrons here, which is where the current comes from.' });
  const gel = G.profile([[0, 4.6], [3.6, 4.6], [3.6, TOP - 7.4], [0, TOP - 7.4]], { seg: 32 });
  G.paint(gel, (x, y, z) => { const s = Math.sin(x * 23 + y * 11) * Math.sin(z * 19 - y * 13); return s > 0.6 ? [0.8, 0.8, 0.82] : [0.5, 0.52, 0.55]; });
  b.add(anode, gel, b.std('#ffffff', { rough: 0.55, metal: 0.6, double: true, name: 'zinc_gel' }));
  const nail = b.part('current_collector', root, { label: 'Brass nail', info: 'A brass pin down the middle that collects electrons from the zinc and carries them to the negative cap.' });
  b.add(nail, G.profile([[0, 1.0], [0.75, 1.0], [0.75, TOP - 9.6], [0.4, TOP - 8.2], [0, TOP - 8.0]], { seg: 14 }), 'brass');
  b.add(nail, G.rcyl(2.3, 0.7, 0.2, 18), 'brass', { p: [0, 1.6, 0] });

  // Seal and the negative end
  const seal = b.part('seal', root, { label: 'Seal and vent', info: 'A plastic plug that closes the open end. A thin spot in it tears open if gas builds up, so the cell vents instead of bursting.' });
  b.add(seal, G.profile([[R - 0.3, 3.0], [R - 0.3, 3.8], [5.0, 4.4], [1.1, 4.4], [1.1, 1.2], [4.8, 1.2], [R - 0.3, 2.0]], { seg: 40 }), b.std('#2c2f35', { rough: 0.6, double: true, name: 'seal' }));
  b.add(seal, G.torus(R - 0.9, 0.5, 8, 48), b.std('#d6453d', { rough: 0.5, name: 'seal_ring' }), { p: [0, 3.9, 0], r: [Math.PI / 2, 0, 0] });
  const minus = b.part('negative_terminal', root, { label: 'Negative terminal', info: 'The flat steel cap on the bottom. Electrons arrive here through the nail and flow out through the circuit.' });
  b.add(minus, G.profile([[0, 0], [R - 0.8, 0], [R - 0.3, 0.4], [R - 0.3, 2.2], [R - 1.6, 2.4], [0, 2.4]], { seg: 40, smooth: 2 }), steel);
  b.add(minus, G.profile([[3.6, 0.01], [3.6, 0.5], [5.6, 0.6]], { seg: 32, smooth: 2 }), 'chrome');

  // Moving pieces for the charge and discharge views are effects only, so there is no clip here.
}

const shell = ['part_label', 'part_can', 'part_cathode', 'part_separator', 'part_anode'];
// Ions cross the separator from the zinc to the manganese dioxide while the cell discharges.
const flows = (rev) => [
  { id: 'electron_flow', part: 'part_anode', params: { path: [[0.0006, 0.032, 0], [0.0034, 0.032, 0], [0.0058, 0.032, 0]], speed: 0.35 } },
  { id: 'electron_flow', part: 'part_separator', params: { path: [[0.0006, 0.02, 0.001], [0.0034, 0.02, 0.001], [0.0058, 0.02, 0.001]], speed: 0.3 } },
  { id: 'electron_flow', part: 'part_cathode', params: { path: [[0.0006, 0.012, -0.001], [0.0034, 0.012, -0.001], [0.0058, 0.012, -0.001]], speed: 0.25 } },
].map((e) => (rev ? { ...e, params: { ...e.params, path: [...e.params.path].reverse() } } : e));

export const actions = [
  { id: 'discharge', label: 'Discharge', description: 'The battery powers a load: ions move from the zinc, across the separator, to the cathode while electrons run out through the circuit.', parts: ['part_anode', 'part_separator', 'part_cathode', 'part_current_collector'], durationSec: 2, loop: true, reversible: true, effects: flows(false) },
  { id: 'charge', label: 'Charge', description: 'The flow runs backwards, the way a rechargeable cell is refilled. A plain alkaline cell must not be charged, so this shows the idea only.', parts: ['part_anode', 'part_separator', 'part_cathode'], durationSec: 2, loop: true, reversible: true, effects: flows(true) },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the label, can and the layers inside it to show the cathode, separator, zinc gel and brass nail side by side.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
