// Series circuit on a wooden board, in metres (30 cm by 20 cm): two cells, a switch, a bulb and a resistor wired in one
// loop. The switch starts open. Closing it lights the bulb and sends the flow dots round the loop.
export const meta = {
  grade: '3-5',
  description: 'A simple series circuit: two cells, a knife switch, a light bulb and a resistor joined by wires on a wooden board. Close the switch to light the bulb and follow the current round the loop.',
};

const TOP = 0.014;
// Route of the current, battery plus to the bulb, switch, resistor and back to battery minus.
const ROUTE = [[0.06, -0.08], [0.126, -0.08], [0.126, 0.08], [0.03, 0.08], [-0.03, 0.08], [-0.126, 0.08], [-0.126, -0.08], [-0.06, -0.08]].map(([x, z]) => [x, TOP + 0.01, z]);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const post = (parent, x, z, mat = 'brass') => {
    b.add(parent, G.rcyl(0.0075, 0.007, 0.0015, 16), mat, { p: [x, TOP + 0.0035, z] });
    b.add(parent, G.box(0.011, 0.0016, 0.0022), 'black', { p: [x, TOP + 0.0078, z] });
  };
  const wire = (parent, pts, color) => b.add(parent, G.sweep(pts.map(([x, z]) => [x, TOP + 0.0075, z]), 0.0018, { seg: 30, radial: 8 }), b.std(color, { rough: 0.5, coat: 0.3, name: 'insulation' }));

  const board = b.part('board', root, { label: 'Board', info: 'A wooden baseboard. Everything is screwed to it so the loop can be seen from above.' });
  b.add(board, G.rbox(0.3, TOP, 0.2, 0.004), 'wood', { p: [0, TOP / 2, 0] });
  for (const [x, z] of [[-0.14, -0.09], [0.14, -0.09], [-0.14, 0.09], [0.14, 0.09]]) b.add(board, G.cyl(0.003, 0.003, 0.0016, 10), 'steel', { p: [x, TOP + 0.0006, z] });
  b.add(board, G.text('BATTERY', { size: 0.009, depth: 0.0008, weight: 0.0012 }), 'black', { p: [0, TOP + 0.0004, -0.062], r: [-Math.PI / 2, 0, 0] });
  b.add(board, G.text('SWITCH', { size: 0.009, depth: 0.0008, weight: 0.0012 }), 'black', { p: [0, TOP + 0.0004, 0.064], r: [-Math.PI / 2, 0, 0] });
  b.add(board, G.text('BULB', { size: 0.009, depth: 0.0008, weight: 0.0012 }), 'black', { p: [0.1, TOP + 0.0004, 0.0], r: [-Math.PI / 2, 0, -Math.PI / 2] });
  b.add(board, G.text('R', { size: 0.009, depth: 0.0008, weight: 0.0012 }), 'black', { p: [-0.1, TOP + 0.0004, 0.0], r: [-Math.PI / 2, 0, -Math.PI / 2] });

  // Two AA cells in a holder
  const holder = b.part('battery_holder', root, { label: 'Battery holder', info: 'Two 1.5 volt cells end to end add up to 3 volts. The flat end of each cell is minus, the nub is plus.' });
  b.add(holder, G.rbox(0.125, 0.016, 0.028, 0.004), b.std('#2c3038', { rough: 0.5, coat: 0.4, name: 'holder' }), { p: [0, TOP + 0.008, -0.08] });
  for (const x of [-0.029, 0.029]) {
    b.add(holder, G.at(G.rcyl(0.0072, 0.05, 0.001, 20), { r: [0, 0, Math.PI / 2], p: [x, TOP + 0.0145, -0.08] }), b.std('#c8872a', { rough: 0.35, coat: 0.6, name: 'cell' }));
    b.add(holder, G.at(G.cyl(0.0026, 0.0026, 0.002, 12), { r: [0, 0, Math.PI / 2], p: [x + 0.026, TOP + 0.0145, -0.08] }), 'chrome');
  }
  b.add(holder, G.text('+', { size: 0.012, depth: 0.0008, weight: 0.0018 }), 'white', { p: [0.052, TOP + 0.0165, -0.0655], r: [-0.6, 0, 0] });
  b.add(holder, G.text('-', { size: 0.012, depth: 0.0008, weight: 0.0018 }), 'white', { p: [-0.052, TOP + 0.0165, -0.0655], r: [-0.6, 0, 0] });
  post(holder, 0.06, -0.08, 'copper');
  post(holder, -0.06, -0.08, 'copper');

  // Bulb in a screw socket, standing on the right edge
  const socket = b.part('bulb_socket', root, { label: 'Bulb socket', info: 'A brass screw thread holds the bulb and makes contact with its side. The tip of the bulb touches the centre contact.' });
  b.add(socket, G.rcyl(0.017, 0.02, 0.004, 24), b.std('#e8e4d8', { rough: 0.3, coat: 0.7, name: 'porcelain' }), { p: [0.126, TOP + 0.01, 0] });
  b.add(socket, G.profile([[0.0115, 0.0], [0.0125, 0.003], [0.0115, 0.006], [0.0125, 0.009], [0.0115, 0.012], [0.0125, 0.015], [0.0115, 0.0175]], { seg: 20 }), 'brass', { p: [0.126, TOP + 0.02, 0] });
  post(socket, 0.126, -0.014);
  post(socket, 0.126, 0.014);
  const glass = b.part('bulb_glass', root, { label: 'Glass bulb', info: 'Thin glass filled with argon so the filament does not burn away. The glass stays cool enough to touch for a few seconds.' });
  b.add(glass, G.profile([[0.0115, 0], [0.012, 0.006], [0.0175, 0.02], [0.0235, 0.04], [0.024, 0.052], [0.019, 0.064], [0.009, 0.072], [0.0, 0.075]], { seg: 32, smooth: 4 }), b.std('#d9edf5', { alpha: 0.28, rough: 0.04, coat: 0.8, double: true, name: 'bulb_glass' }), { p: [0.126, TOP + 0.0355, 0] });
  const fil = b.part('filament', root, { label: 'Filament', info: 'A coil of very thin tungsten wire. Current makes it so hot, around 2500 degrees, that it glows white.' });
  const base = TOP + 0.0355;
  b.add(fil, G.sweep([[0.126, base + 0.001, -0.002], [0.126, base + 0.03, -0.0035], [0.126, base + 0.036, -0.0015]], 0.0006, { seg: 6, radial: 6 }), 'steel');
  b.add(fil, G.sweep([[0.126, base + 0.001, 0.002], [0.126, base + 0.03, 0.0035], [0.126, base + 0.036, 0.0015]], 0.0006, { seg: 6, radial: 6 }), 'steel');
  const coil = Array.from({ length: 28 }, (_, i) => {
    const t = i / 27;
    return [0.126 + Math.sin(t * 40) * 0.0016 * 0 + (t - 0.5) * 0.0, base + 0.036 + Math.cos(t * 40) * 0.0012, -0.0015 + t * 0.003];
  });
  b.add(fil, G.sweep(coil, 0.00045, { seg: 40, radial: 5 }), b.std('#d9d4c8', { emissive: '#ff9a2a', rough: 0.4, metal: 0.6, name: 'tungsten' }));
  const halo = b.moving('bulb_glow', root, { at: [0.126, base + 0.04, 0], label: 'Glow', info: 'The light the hot filament gives out.' });
  b.add(halo.part, G.sphere(0.034, 20, 14), b.std('#ffe9a0', { emissive: '#ffd36a', alpha: 0.28, rough: 1, double: true, name: 'halo' }), { p: [0.126, base + 0.04, 0] });
  b.place(halo.pivot, { p: [0.126, base + 0.04, 0], s: 0.001 });

  // Knife switch with a lever that starts open
  const sw = b.part('switch_base', root, { label: 'Switch base', info: 'Two metal clips on a block of insulator. The lever either bridges them or leaves a gap.', fixed: true });
  b.add(sw, G.rbox(0.09, 0.008, 0.026, 0.003), b.std('#d8d0bc', { rough: 0.5, name: 'bakelite' }), { p: [0, TOP + 0.004, 0.08] });
  post(sw, -0.03, 0.08);
  post(sw, 0.03, 0.08);
  b.add(sw, G.rbox(0.008, 0.016, 0.012, 0.002), 'brass', { p: [0.03, TOP + 0.016, 0.08] });
  const lever = b.moving('switch_lever', root, { at: [-0.03, TOP + 0.014, 0.08], label: 'Switch lever', info: 'A strip of copper with an insulating handle. When it touches the second clip, the loop is closed and current can flow.' });
  b.add(lever.part, G.rbox(0.068, 0.003, 0.009, 0.001), 'copper', { p: [0.0, TOP + 0.014, 0.08] });
  b.add(lever.part, G.rcyl(0.007, 0.022, 0.003, 16), 'plastic:#d6453d', { p: [0.0, TOP + 0.026, 0.08], r: [0, 0, Math.PI / 2] });
  b.place(lever.pivot, { p: [-0.03, TOP + 0.014, 0.08], r: [0, 0, 0.95] });

  // Resistor on the left edge
  const res = b.part('resistor', root, { label: 'Resistor', info: 'A carbon part that resists the flow. The coloured bands give its value, and it keeps the current smaller than the bulb alone would allow.' });
  b.add(res, G.at(G.rcyl(0.0062, 0.032, 0.002, 18), { r: [Math.PI / 2, 0, 0] }), b.std('#d9c39a', { rough: 0.6, name: 'resistor' }), { p: [-0.126, TOP + 0.0095, 0] });
  b.add(res, G.at(G.cyl(0.0006, 0.0006, 0.055, 6), { r: [Math.PI / 2, 0, 0] }), 'steel', { p: [-0.126, TOP + 0.0095, 0] });
  [['#8a4a2a', -0.0105], ['#1b1c1f', -0.005], ['#d6453d', 0.0], ['#c9a24a', 0.0105]].forEach(([c, z]) => b.add(res, G.at(G.cyl(0.00655, 0.00655, 0.0028, 18), { r: [Math.PI / 2, 0, 0] }), b.std(c, { rough: 0.6, name: 'band' }), { p: [-0.126, TOP + 0.0095, z] }));
  post(res, -0.126, -0.025);
  post(res, -0.126, 0.025);

  // Wires
  const wires = b.part('wires', root, { label: 'Wires', info: 'Copper inside, plastic outside. Plastic stops the current taking a shortcut.' });
  wire(wires, [[0.06, -0.08], [0.11, -0.08], [0.126, -0.065], [0.126, -0.014]], '#d6453d');
  wire(wires, [[0.126, 0.014], [0.126, 0.065], [0.11, 0.08], [0.03, 0.08]], '#1b1c1f');
  wire(wires, [[-0.03, 0.08], [-0.11, 0.08], [-0.126, 0.065], [-0.126, 0.025]], '#3b73d1');
  wire(wires, [[-0.126, -0.025], [-0.126, -0.065], [-0.11, -0.08], [-0.06, -0.08]], '#46a85a');

  // ---- animations ----
  b.clip('close_switch', [
    { node: lever.pivot, rotate: [[0, [0, 0, 0]], [0.7, [0, 0, -0.95]]] },
    { node: halo.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.7, [0.001, 0.001, 0.001]], [1.2, [1, 1, 1]]] },
  ]);
}

const route = ROUTE.map(([x, y, z]) => [x, y, z]);
const shell = ['part_bulb_glass'];

export const actions = [
  { id: 'close_switch', label: 'Close switch', description: 'The lever swings down onto the second clip, the loop is complete, the bulb lights and the current runs round the board.', parts: ['part_switch_lever', 'part_bulb_glass', 'part_filament'], durationSec: 1.2, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'electron_flow', part: 'part_wires', params: { path: route, speed: 0.16 } }, { id: 'glow_pulse', part: 'part_filament' }] },
  { id: 'current_flow', label: 'Show current', description: 'Dots follow the current round the loop: out of the battery plus, through the bulb, the switch and the resistor, and back to the minus.', parts: ['part_wires'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_wires', params: { path: route, speed: 0.16 } }] },
  { id: 'cutaway', label: 'Open the bulb', description: 'Clears the glass so the filament and its two support wires can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1, loop: false, reversible: true },
];
