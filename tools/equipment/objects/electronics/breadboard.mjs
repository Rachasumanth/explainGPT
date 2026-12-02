import { rod } from '../../mech.mjs';

// A full-size solderless breadboard with an LED circuit on it, one unit is a millimetre: 165 mm by 55 mm, 830 tie points. Holes are 2.54 mm
// apart (0.1 inch), the standard pitch for chips and header pins. The board is cut open to show the metal clips that join the holes.
export const meta = {
  grade: '6-8',
  unit: 0.001,
  description: 'A breadboard with 830 holes, the metal strips under them, two power rails on each side, and a circuit on top: a 9 volt battery, a resistor, an LED and jumper wires. Follow the current, light the LED, or open the board to see the strips that join the holes.',
};

const P = 2.54;
const COLS = 63;
const BH = 9.5;
const cx = (i) => (i - (COLS - 1) / 2) * P;
const rowZ = (r) => (r < 5 ? -(3.81 + (4 - r) * P) : 3.81 + (r - 5) * P);
const RAIL_Z = [-23.4, -20.9, 20.9, 23.4];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Plastic body', info: 'A block of white plastic with a grid of holes just wide enough for the wire legs of a component. The holes are 0.1 inch apart, the pitch of the legs of chips. Nothing is soldered, so parts can be moved and used again.' });
  const Y0 = 3;
  b.add(base, G.rbox(165, BH - Y0 + 3, 55, 1.2), b.std('#f2f0e8', { rough: 0.6, double: true, name: 'plastic' }), { p: [0, Y0 + (BH - Y0 + 3) / 2 - 3 + 0.0, 0] });
  const holes = [];
  for (let i = 0; i < COLS; i++) for (let r = 0; r < 10; r++) holes.push(G.at(G.plane(2.0, 2.0), { p: [cx(i), BH + 0.02, rowZ(r)], r: [-Math.PI / 2, 0, 0] }));
  for (const z of RAIL_Z) for (let i = 0; i < 50; i++) holes.push(G.at(G.plane(2.0, 2.0), { p: [(i - 24.5) * P + Math.floor(i / 5) * 2.54 * 0.5 - 6, BH + 0.02, z], r: [-Math.PI / 2, 0, 0] }));
  const hp = b.part('holes', root, { label: 'Tie points', info: 'The 830 holes of the board. Each hole is the opening of a spring clip below. Holes in the same column of five are connected, and a hole in one row is not connected to the next row. The gap down the middle is made for chips, which have a row of pins on each side.' });
  b.add(hp, G.merge(holes), b.std('#2a2a2e', { rough: 0.8, name: 'hole' }));
  const rails = b.part('power_rails', root, { label: 'Power rails', info: 'The two rows of holes along each long edge, marked with a red and a blue line. All the holes in one rail are joined along the whole length, so one rail carries the positive supply and the other carries ground, and any part can reach them with a short wire.' });
  for (const [z, c] of [[-26.0, '#d6453d'], [-18.4, '#3b73d1'], [18.4, '#d6453d'], [26.0, '#3b73d1']]) b.add(rails, G.box(150, 0.05, 0.5), b.std(c, { rough: 0.6, name: 'rail_line' }), { p: [0, BH + 0.03, z * 0.97] });

  const st = b.part('metal_strips', root, { label: 'Metal strips', info: 'Under the plastic, each column of five holes has a strip of springy nickel silver with a clip at each hole. When a leg is pushed in, the clip grips it and joins it to the other four holes of the column. The power rails have long strips along the whole length. These strips are why the board works.' });
  const sg = [];
  for (let i = 0; i < COLS; i++) for (const s of [-1, 1]) sg.push(G.box(1.0, 0.3, 5 * P).translate(cx(i), 0, s * (3.81 + 2 * P)));
  for (const z of RAIL_Z) sg.push(G.box(127, 0.3, 1.0).translate(-3, 0, z));
  b.add(st, G.merge(sg), b.std('#c9ccd0', { metal: 1, rough: 0.3, name: 'strip' }), { p: [0, Y0 + 2.4, 0] });
  const clips = [];
  for (let i = 0; i < COLS; i++) for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) clips.push(G.box(0.5, 4.4, 0.5).translate(cx(i), 0, sd * (3.81 + k * P)));
  b.add(st, G.merge(clips), b.std('#c9ccd0', { metal: 1, rough: 0.3, name: 'clip' }), { p: [0, Y0 + 4.6, 0] });

  const fe = b.part('feet', root, { label: 'Backing pad', info: 'A sticky foam pad under the board holds it on a desk.', fixed: true });
  b.add(fe, G.rbox(165, 3, 55, 0.6), b.std('#9a9a96', { rough: 0.9, name: 'pad' }), { p: [0, 1.5, 0] });

  const wire = (a, c, color, lift = 8) => G.merge([G.sweep([[a[0], BH, a[1]], [a[0], BH + lift, a[1]], [c[0], BH + lift, c[1]], [c[0], BH, c[1]]], 0.35, { seg: 14, radial: 6 }), G.cyl(0.32, 0.32, 5, 6).translate(a[0], BH - 1.5, a[1]), G.cyl(0.32, 0.32, 5, 6).translate(c[0], BH - 1.5, c[1])]);
  const jw = b.part('jumper_wires', root, { label: 'Jumper wires', info: 'Short lengths of wire with stiff ends that push into the holes. They join one column to another or to a rail. The colour is for people only: red for positive and black or blue for ground is the usual habit.' });
  b.add(jw, wire([cx(14), rowZ(0)], [(10 - 24.5) * P - 6 + 2.54 * 0, -23.4], 1, 9), b.std('#d6453d', { rough: 0.5, name: 'wire_red' }));
  b.add(jw, wire([cx(22), rowZ(1)], [(20 - 24.5) * P - 6 + 2.54 * 4 * 0.5, -20.9], 1, 9), b.std('#202226', { rough: 0.5, name: 'wire_black' }));

  const rs = b.part('resistor', root, { label: 'Resistor', info: 'A 330 ohm resistor, which holds back the current so the LED does not burn out. The coloured bands give the value: orange, orange, brown means 3, 3 and one zero. Resistors are used in nearly every circuit.' });
  b.add(rs, G.rcyl(1.2, 6.3, 0.4, 14).rotateZ(Math.PI / 2), b.std('#d8c090', { rough: 0.7, name: 'resistor' }), { p: [(cx(14) + cx(20)) / 2, BH + 3.2, rowZ(2)] });
  [[-1.6, '#f08a1a'], [-0.5, '#f08a1a'], [0.6, '#6a3a1a'], [2.2, '#e2b53c']].forEach(([dx, c]) => b.add(rs, G.cyl(1.25, 1.25, 0.6, 14).rotateZ(Math.PI / 2), b.std(c, { rough: 0.6, name: 'band' }), { p: [(cx(14) + cx(20)) / 2 + dx, BH + 3.2, rowZ(2)] }));
  b.add(rs, G.merge([cx(14), cx(20)].map((x) => rod([x, BH - 2, rowZ(2)], [x, BH + 3.2, rowZ(2)], 0.3, 5))), 'steel');
  b.add(rs, G.box(cx(20) - cx(14), 0.6, 0.6), 'steel', { p: [(cx(14) + cx(20)) / 2, BH + 3.2, rowZ(2)] });

  const led = b.part('led', root, { label: 'LED', info: 'A light-emitting diode. Current only goes through one way: in at the long leg (anode) and out of the short one (cathode). The LED here is red and needs about 2 volts and 15 milliamps. If it is put in the wrong way round, nothing lights.' });
  b.add(led, G.profile([[2.5, 0], [2.5, 5], [1.8, 7.5], [0, 8.2]], { seg: 20, smooth: 2 }), b.std('#ff4a3a', { alpha: 0.7, rough: 0.1, coat: 1, double: true, name: 'led' }), { p: [(cx(22) + cx(23)) / 2, BH + 0.2, rowZ(3)] });
  b.add(led, G.box(1.8, 3, 0.5), b.std('#ff2a1a', { emissive: '#ff2a1a', rough: 0.5, name: 'chip' }), { p: [(cx(22) + cx(23)) / 2, BH + 3, rowZ(3)] });
  b.add(led, G.merge([[cx(22), 9], [cx(23), 7]].map(([x, h]) => G.box(0.5, h, 0.5).translate(x, BH + 2.6 - h / 2, rowZ(3)))), 'steel');
  const wl = b.moving('led_glow', root, { at: [(cx(22) + cx(23)) / 2, BH + 5, rowZ(3)], label: 'LED light', info: 'The glow of the LED when current flows.' });
  b.add(wl.part, G.sphere(6, 14, 10), b.std('#ff4a3a', { emissive: '#ff2a1a', alpha: 0.28, rough: 1, name: 'led_light' }), { p: [(cx(22) + cx(23)) / 2, BH + 5, rowZ(3)] });
  b.place(wl.pivot, { s: 0.001 });

  const bt = b.part('battery', root, { label: 'Battery', info: 'A 9 volt battery on a snap lead, the power. One terminal is positive and the other is negative. Its wires are pushed into the red and blue rails.' });
  b.add(bt, G.rbox(26, 17, 48, 1.4), b.std('#1c1c1e', { rough: 0.5, name: 'battery' }), { p: [-70, 8.5, 42] });
  b.add(bt, G.cyl(4.3, 4.3, 2, 8), 'steel', { p: [-70 - 6, 18, 42 + 24 - 3] });
  b.add(bt, G.cyl(3.6, 3.6, 2, 8), 'steel', { p: [-70 + 6, 18, 42 + 24 - 3] });
  b.add(bt, G.sweep([[-70 - 6, 19, 62], [-90, 14, 55], [-110, 8, 50], [(5 - 24.5) * P - 6, BH + 1, 23.4]], 0.7, { seg: 20, radial: 6 }), b.std('#d6453d', { rough: 0.5, name: 'lead_red' }));
  b.add(bt, G.sweep([[-70 + 6, 19, 62], [-60, 12, 48], [-40, 8, 40], [(14 - 24.5) * P - 6, BH + 1, 26.0]], 0.7, { seg: 20, radial: 6 }), b.std('#202226', { rough: 0.5, name: 'lead_black' }));

  b.clip('light', [{ node: wl.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.4, [1, 1, 1]]] }]);
}

const shell = ['part_base'];
export const actions = [
  { id: 'light', label: 'Light the LED', description: 'The circuit is closed and the LED lights up, with a red glow.', parts: ['part_led', 'part_led_glow', 'part_resistor'], durationSec: 0.4, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'glow_pulse', part: 'part_led' }] },
  { id: 'current', label: 'Follow the current', description: 'Current goes from the battery to the red rail, along a jumper to the resistor, through the LED and back along the other jumper to the blue rail and the battery.', parts: ['part_battery', 'part_jumper_wires', 'part_resistor', 'part_led', 'part_metal_strips'], durationSec: 5, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_jumper_wires', params: { path: [[-70, 20, 60], [-70, 10, 50], [-30, 10, -23], [cxPath(10), 12, -23], [cxPath(14), 12, -12], [-12, 12, -12], [cxPath(22), 12, -5], [cxPath(22), 12, -9], [cxPath(22), 12, -20], [cxPath(14), 10, 25], [-70, 14, 50], [-70, 20, 60]], speed: 40 } }] },
  { id: 'cutaway', label: 'Open the board', description: 'Takes the front half of the plastic away to show the metal strips and the clips under the holes.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1, loop: false, reversible: true },
];
function cxPath(i) { return (i - 31) * 2.54; }
