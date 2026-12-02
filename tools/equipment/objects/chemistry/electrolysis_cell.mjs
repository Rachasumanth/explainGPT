import { rodGeo } from '../../chem.mjs';

// Hofmann voltameter: electrolysis of water into hydrogen and oxygen, metres.
export const meta = {
  grade: '9-12',
  description: 'Three joined glass tubes of acidified water with a platinum electrode in each outer tube, wired to a power supply. Switch it on and hydrogen bubbles off the negative electrode and oxygen off the positive one, filling the left tube with twice the volume of the right.',
};

const XL = -0.075;
const XR = 0.075;
const TOP = 0.47;
const BOT = 0.135;
const GAS_L = 0.27;

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const base = b.part('base', root, { label: 'Base', info: 'A heavy plate that keeps the glass from tipping.', fixed: true });
  b.add(base, G.rbox(0.34, 0.016, 0.22, 0.004), 'iron', { p: [0, 0.008, 0] });
  const board = b.part('support_board', root, { label: 'Support board', info: 'A wooden board behind the tubes with brass clips that hold them upright. The board is lettered so you can tell which gas is which.', fixed: true });
  b.add(board, G.rbox(0.28, 0.5, 0.012, 0.003), 'wood', { p: [0, 0.266, -0.05] });
  b.add(board, G.cyl(0.02, 0.026, BOT - 0.016, 16), 'woodDark', { p: [0, (BOT - 0.016) / 2 + 0.016, 0] });
  for (const x of [XL, 0, XR]) for (const y of [0.22, 0.38]) b.add(board, G.at(G.torus(0.0235, 0.003, 6, 20), { r: [Math.PI / 2, 0, 0] }), 'brass', { p: [x, y, -0.02] });
  for (const [x, t] of [[XL, 'H2'], [XR, 'O2']]) b.add(board, G.text(t, { size: 0.03, depth: 0.003, weight: 0.0045 }), b.std('#1b1c1f', { rough: 0.6, name: 'ink' }), { p: [x, 0.5, -0.042] });
  b.add(board, G.text('2 : 1', { size: 0.018, depth: 0.003, weight: 0.003 }), b.std('#1b1c1f', { rough: 0.6, name: 'ink' }), { p: [0, 0.07, -0.042] });

  const glass = b.part('glass_tubes', root, { label: 'Glass tubes', info: 'Three tubes joined at the bottom. The two outer tubes collect gas, and the middle one is a reservoir that keeps the liquid level steady as gas pushes the water down.' });
  const tube = (x, top, r) => b.add(glass, G.profile([[r, BOT], [r, top - 0.012], [r * 0.75, top - 0.004], [r * 0.3, top]], { seg: 28, smooth: 1 }), b.mat('glass!'), { p: [x, 0, 0] });
  tube(XL, TOP, 0.02);
  tube(XR, TOP, 0.02);
  b.add(glass, G.profile([[0.022, BOT], [0.022, 0.5], [0.04, 0.525], [0.04, 0.545]], { seg: 28, smooth: 1 }), b.mat('glass!'));
  b.add(glass, rodGeo([XL, BOT - 0.01, 0], [XR, BOT - 0.01, 0], 0.012, 16), b.mat('glass!'));

  const water = b.part('electrolyte', root, { label: 'Acidified water', info: 'Pure water hardly conducts electricity, so a little acid or salt is added. It supplies ions that carry the current and is not used up.' });
  const wl = (x, h, r) => b.add(water, G.profile([[0.0, BOT], [r, BOT], [r, h], [0, h]], { seg: 24 }), b.mat('liquid:#8fc6ee'), { p: [x, 0, 0] });
  wl(XL, 0.455, 0.0185);
  wl(XR, 0.455, 0.0185);
  wl(0, 0.5, 0.02);
  b.add(water, rodGeo([XL, BOT - 0.01, 0], [XR, BOT - 0.01, 0], 0.0105, 14), b.mat('liquid:#8fc6ee'));

  const electrode = (name, label, info, x, color) => {
    const p = b.part(name, root, { label, info });
    b.add(p, G.cyl(0.0014, 0.0014, 0.12, 8), 'silver', { p: [x, BOT + 0.045, 0] });
    b.add(p, G.rbox(0.014, 0.05, 0.0016, 0.0005), b.std('#bfc4cc', { rough: 0.25, metal: 1, name: 'platinum' }), { p: [x, BOT + 0.09, 0] });
    return p;
  };
  electrode('cathode', 'Cathode (negative)', 'The negative electrode. Hydrogen ions pick up electrons here and leave as hydrogen gas.', XL);
  electrode('anode', 'Anode (positive)', 'The positive electrode. Water gives up electrons here and oxygen gas forms.', XR);

  const gas = (name, label, info, x) => {
    const pv = b.group(`pivot_${name}`, root, { p: [x, 0.455, 0], s: 0.001 });
    const g = b.part(name, pv, { label, info });
    b.add(g, G.profile([[0, -GAS_L], [0.0182, -GAS_L], [0.0182, 0], [0, 0]], { seg: 24 }), b.std('#f4f8ff', { alpha: 0.6, rough: 0.2, double: true, name: 'gas' }));
    return pv;
  };
  const hPv = gas('hydrogen_gas', 'Hydrogen gas', 'Water is H2O, so two hydrogens for every oxygen. The left tube therefore collects twice as much gas as the right. Hydrogen burns with a squeaky pop.', XL);
  const oPv = gas('oxygen_gas', 'Oxygen gas', 'Half as much as hydrogen by volume. A glowing splint relights in it.', XR);

  const tap = (name, label, x) => {
    const m = b.moving(name, root, { at: [x, TOP + 0.016, 0], label, info: 'A tap on the top of the tube lets the collected gas out for testing.' });
    b.add(m.part, G.at(G.cyl(0.0065, 0.0065, 0.026, 14), { r: [Math.PI / 2, 0, 0] }), 'brass', { p: [x, TOP + 0.016, 0] });
    b.add(m.part, G.rbox(0.03, 0.006, 0.006, 0.002), b.std('#d6453d', { rough: 0.5, name: 'handle' }), { p: [x + 0.012, TOP + 0.016, 0.016] });
    return m;
  };
  const tapL = tap('stopcock_hydrogen', 'Hydrogen tap', XL);
  const tapR = tap('stopcock_oxygen', 'Oxygen tap', XR);

  const supply = b.part('power_supply', root, { label: 'Power supply', info: 'A direct current supply, here 6 volts. Direct current matters: with alternating current each electrode would swap between the gases.' });
  b.add(supply, G.rbox(0.12, 0.05, 0.07, 0.006), b.std('#2f3540', { rough: 0.5, coat: 0.4, name: 'supply' }), { p: [0, 0.041, 0.07] });
  b.add(supply, G.text('6 V DC', { size: 0.012, depth: 0.001, weight: 0.0016 }), 'white', { p: [0, 0.052, 0.1055] });
  for (const [x, c] of [[-0.03, '#1b1c1f'], [0.03, '#d6232b']]) b.add(supply, G.rcyl(0.007, 0.01, 0.002, 14), b.std(c, { rough: 0.4, name: 'post' }), { p: [x, 0.07, 0.07] });
  b.add(supply, G.text('-', { size: 0.012, depth: 0.001, weight: 0.002 }), 'white', { p: [-0.03, 0.04, 0.1055] });
  b.add(supply, G.text('+', { size: 0.012, depth: 0.001, weight: 0.002 }), 'white', { p: [0.03, 0.04, 0.1055] });
  const wires = b.part('wires', root, { label: 'Wires', info: 'Copper wires from the supply to the electrodes. Electrons travel along them from the negative terminal to the cathode.' });
  const wL = [[-0.03, 0.078, 0.07], [-0.07, 0.07, 0.04], [XL, 0.1, 0.0], [XL, BOT, 0.0]];
  const wR = [[0.03, 0.078, 0.07], [0.07, 0.07, 0.04], [XR, 0.1, 0.0], [XR, BOT, 0.0]];
  b.add(wires, G.sweep(wL, 0.0022, { seg: 16, radial: 6 }), b.std('#1b1c1f', { rough: 0.7, name: 'wire_black' }));
  b.add(wires, G.sweep(wR, 0.0022, { seg: 16, radial: 6 }), b.std('#d6232b', { rough: 0.7, name: 'wire_red' }));

  const off = [0.001, 0.001, 0.001];
  b.clip('electrolyse', [
    { node: hPv, scale: [[0, off], [0.5, [1, 0.01, 1]], [8, [1, 1, 1]]] },
    { node: oPv, scale: [[0, off], [0.5, [1, 0.01, 1]], [8, [1, 0.5, 1]]] },
  ]);
  const turn = (t) => [[0, [0, 0, 0]], [t, [0, 0, Math.PI / 2]], [t + 1.5, [0, 0, Math.PI / 2]], [t + 2, [0, 0, 0]]];
  b.clip('open_taps', [{ node: tapL.pivot, rotate: turn(0.4) }, { node: tapR.pivot, rotate: turn(0.4) }]);
}

const shell = ['part_glass_tubes', 'part_electrolyte'];
export const actions = [
  { id: 'electrolyse', label: 'Switch on', description: 'Current flows. Bubbles stream off both electrodes and the left tube fills with hydrogen twice as fast as the right fills with oxygen, in the ratio 2 to 1.', parts: ['part_cathode', 'part_anode', 'part_hydrogen_gas', 'part_oxygen_gas', 'part_wires'], durationSec: 8, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'bubble_rise', part: 'part_cathode' }, { id: 'bubble_rise', part: 'part_anode' }, { id: 'electron_flow', part: 'part_wires', params: { speed: 0.15, path: [[-0.03, 0.078, 0.07], [-0.07, 0.07, 0.04], [-0.075, 0.1, 0], [-0.075, 0.2, 0]] } }] },
  { id: 'open_taps', label: 'Open the taps', description: 'Both taps at the top of the tubes turn a quarter turn so the collected gases can be let out and tested.', parts: ['part_stopcock_hydrogen', 'part_stopcock_oxygen'], durationSec: 2.4, loop: false, reversible: true },
  { id: 'show_ratio', label: 'Compare the volumes', description: 'Points out the two gas columns. The hydrogen column is twice as tall as the oxygen one, because water has two hydrogen atoms for each oxygen.', parts: ['part_hydrogen_gas', 'part_oxygen_gas'], durationSec: 1.5, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_hydrogen_gas' }, { id: 'label_pop', part: 'part_oxygen_gas' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the glass and the water to show the two electrodes and the gas columns inside the tubes.', parts: [...shell, 'part_cathode', 'part_anode'], params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
