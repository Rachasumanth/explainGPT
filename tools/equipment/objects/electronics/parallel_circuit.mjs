// Two bulbs in parallel on a board, metres. Each bulb has its own path from the battery, so taking one out leaves the
// other lit. The switch starts open.
export const meta = {
  grade: '6-8',
  description: 'Two bulbs wired side by side on a board with a battery and a switch. Close the switch and both light. Unscrew one and the other stays on, because each bulb has its own path.',
};

const TOP = 0.014;
const BA = [-0.04, 0.0];
const PATH_A = [[0.03, -0.1], [0.07, -0.1], [0.07, -0.03], [0.086, -0.03], [0.114, -0.03], [0.15, -0.03], [0.15, 0.1], [-0.07, 0.1], [-0.13, 0.1], [-0.15, 0.1], [-0.15, -0.1], [-0.09, -0.1]];
const PATH_B = [[0.03, -0.1], [0.07, -0.1], [0.07, 0.05], [0.086, 0.05], [0.114, 0.05], [0.15, 0.05], [0.15, 0.1], [-0.07, 0.1], [-0.13, 0.1], [-0.15, 0.1], [-0.15, -0.1], [-0.09, -0.1]];
const y3 = (p) => p.map(([x, z]) => [x, TOP + 0.01, z]);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const post = (parent, x, z) => { b.add(parent, G.rcyl(0.0075, 0.007, 0.0015, 16), 'brass', { p: [x, TOP + 0.0035, z] }); b.add(parent, G.box(0.011, 0.0016, 0.0022), 'black', { p: [x, TOP + 0.0078, z] }); };
  const wire = (parent, pts, color) => b.add(parent, G.sweep(pts.map(([x, z]) => [x, TOP + 0.0075, z]), 0.0018, { seg: 36, radial: 8 }), b.std(color, { rough: 0.5, coat: 0.3, name: 'insulation' }));

  const board = b.part('board', root, { label: 'Board', info: 'A wooden baseboard with everything screwed to it.' });
  b.add(board, G.rbox(0.34, TOP, 0.26, 0.004), 'wood', { p: [0, TOP / 2, 0] });
  b.add(board, G.text('PARALLEL', { size: 0.011, depth: 0.0008, weight: 0.0015 }), 'black', { p: [0.0, TOP + 0.0004, -0.04], r: [-Math.PI / 2, 0, 0] });
  const holder = b.part('battery_holder', root, { label: 'Battery holder', info: 'Two 1.5 volt cells in a row give 3 volts.' });
  b.add(holder, G.rbox(0.125, 0.016, 0.028, 0.004), b.std('#2c3038', { rough: 0.5, coat: 0.4, name: 'holder' }), { p: [-0.03, TOP + 0.008, -0.1] });
  for (const x of [-0.059, -0.001]) b.add(holder, G.at(G.rcyl(0.0072, 0.05, 0.001, 20), { r: [0, 0, Math.PI / 2] }), b.std('#c8872a', { rough: 0.35, coat: 0.6, name: 'cell' }), { p: [x, TOP + 0.0145, -0.1] });
  post(holder, 0.03, -0.1);
  post(holder, -0.09, -0.1);
  const bulb = (id, label, z) => {
    const socket = b.part(`socket_${id}`, root, { label: `Socket ${label}`, info: 'A screw socket with two contacts.' });
    b.add(socket, G.rcyl(0.017, 0.02, 0.004, 24), b.std('#e8e4d8', { rough: 0.3, coat: 0.7, name: 'porcelain' }), { p: [0.1, TOP + 0.01, z] });
    b.add(socket, G.profile([[0.0115, 0], [0.0125, 0.003], [0.0115, 0.006], [0.0125, 0.009], [0.0115, 0.0125]], { seg: 20 }), 'brass', { p: [0.1, TOP + 0.02, z] });
    post(socket, 0.086, z);
    post(socket, 0.114, z);
    const mv = b.moving(`bulb_${id}`, root, { at: [0.1, TOP + 0.03, z], label: `Bulb ${label}`, info: `Bulb ${label}. Unscrewing it breaks only its own path.` });
    b.add(mv.part, G.profile([[0.0115, 0], [0.012, 0.006], [0.0175, 0.02], [0.0235, 0.04], [0.024, 0.052], [0.019, 0.064], [0.009, 0.072], [0.0, 0.075]], { seg: 28, smooth: 4 }), b.std('#d9edf5', { alpha: 0.28, rough: 0.04, coat: 0.8, double: true, name: 'bulb_glass' }), { p: [0.1, TOP + 0.0275, z] });
    b.add(mv.part, G.sweep([[0.1, TOP + 0.0285, z - 0.002], [0.1, TOP + 0.057, z - 0.0035], [0.1, TOP + 0.0635, z - 0.0015]], 0.0006, { seg: 6, radial: 6 }), 'steel');
    b.add(mv.part, G.sweep([[0.1, TOP + 0.0285, z + 0.002], [0.1, TOP + 0.057, z + 0.0035], [0.1, TOP + 0.0635, z + 0.0015]], 0.0006, { seg: 6, radial: 6 }), 'steel');
    const filament = b.part(`filament_${id}`, mv.part, { label: `Filament ${label}`, info: 'A coil of thin tungsten wire that glows white when current flows.' });
    b.add(filament, G.sweep(Array.from({ length: 28 }, (_, i) => { const t = i / 27; return [0.1 + Math.cos(t * 40) * 0.0012, TOP + 0.0635 + 0.0, z - 0.0015 + t * 0.003]; }), 0.00045, { seg: 40, radial: 5 }), b.std('#d9d4c8', { emissive: '#ff9a2a', rough: 0.4, metal: 0.6, name: 'tungsten' }));
    return mv;
  };
  const bulbA = bulb('a', 'A', -0.03);
  const bulbB = bulb('b', 'B', 0.05);

  const sw = b.part('switch_base', root, { label: 'Switch base', info: 'Two clips on an insulating block.', fixed: true });
  b.add(sw, G.rbox(0.09, 0.008, 0.026, 0.003), b.std('#d8d0bc', { rough: 0.5, name: 'bakelite' }), { p: [-0.1, TOP + 0.004, 0.1] });
  post(sw, -0.13, 0.1);
  post(sw, -0.07, 0.1);
  b.add(sw, G.rbox(0.008, 0.016, 0.012, 0.002), 'brass', { p: [-0.07, TOP + 0.016, 0.1] });
  const lever = b.moving('switch_lever', root, { at: [-0.13, TOP + 0.014, 0.1], label: 'Switch lever', info: 'Closing it joins the two clips and completes the circuit.' });
  b.add(lever.part, G.rbox(0.068, 0.003, 0.009, 0.001), 'copper', { p: [-0.1, TOP + 0.014, 0.1] });
  b.add(lever.part, G.rcyl(0.007, 0.022, 0.003, 16), 'plastic:#d6453d', { p: [-0.1, TOP + 0.026, 0.1], r: [0, 0, Math.PI / 2] });
  b.place(lever.pivot, { p: [-0.13, TOP + 0.014, 0.1], r: [0, 0, 0.95] });

  const wires = b.part('wires', root, { label: 'Wires', info: 'Red wires from the battery plus split in two, one to each bulb. The two return wires join again before the switch.' });
  wire(wires, [[0.03, -0.1], [0.07, -0.1], [0.07, 0.05], [0.086, 0.05]], '#d6453d');
  wire(wires, [[0.07, -0.03], [0.086, -0.03]], '#d6453d');
  wire(wires, [[0.114, -0.03], [0.15, -0.03], [0.15, 0.1], [-0.07, 0.1]], '#1b1c1f');
  wire(wires, [[0.114, 0.05], [0.15, 0.05]], '#1b1c1f');
  wire(wires, [[-0.13, 0.1], [-0.15, 0.1], [-0.15, -0.1], [-0.09, -0.1]], '#3b73d1');
  void BA;

  b.clip('close_switch', [{ node: lever.pivot, rotate: [[0, [0, 0, 0]], [0.7, [0, 0, -0.95]]] }]);
  b.clip('remove_bulb_a', [
    { node: lever.pivot, rotate: [[0, [0, 0, -0.95]], [2.0, [0, 0, -0.95]]] },
    { node: bulbA.pivot, move: [[0, [0, 0, 0]], [0.6, [0, 0, 0]], [1.6, [0, 0.05, 0]], [2.0, [0, 0.05, -0.02]]], rotate: [[0, [0, 0, 0]], [0.6, [0, 0, 0]], [2.0, [0.5, 0, 0]]] },
  ]);
}

export const actions = [
  { id: 'close_switch', label: 'Close switch', description: 'The switch closes and both bulbs light, each with its own path from the battery.', parts: ['part_switch_lever', 'part_filament_a', 'part_filament_b'], durationSec: 1.2, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'electron_flow', part: 'part_bulb_a', params: { path: y3(PATH_A), speed: 0.16 } }, { id: 'electron_flow', part: 'part_bulb_b', params: { path: y3(PATH_B), speed: 0.16 } }, { id: 'glow_pulse', part: 'part_filament_a' }, { id: 'glow_pulse', part: 'part_filament_b' }] },
  { id: 'remove_bulb_a', label: 'Unscrew bulb A', description: 'Bulb A is unscrewed and lifted out. Bulb B stays lit, because its path from the battery is still complete.', parts: ['part_bulb_a', 'part_bulb_b', 'part_switch_lever'], durationSec: 2, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'electron_flow', part: 'part_bulb_b', params: { path: y3(PATH_B), speed: 0.16 } }, { id: 'glow_pulse', part: 'part_filament_b' }] },
  { id: 'current_flow', label: 'Show current', description: 'Dots follow the current out of the battery, split between the two bulbs and join again.', parts: ['part_wires'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_wires', params: { path: y3(PATH_A), speed: 0.16 } }, { id: 'electron_flow', part: 'part_board', params: { path: y3(PATH_B), speed: 0.16 } }] },
];
