import { helix } from '../../mech.mjs';

// Electromagnet on a stand, one unit is a centimetre. A copper coil is wound on a soft iron core. When the switch
// closes, the core becomes a magnet and the paper clips lying on the board jump up and cling to its lower end.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'An electromagnet: a coil of copper wire on an iron core held on a stand, wired to a battery pack and a switch. Close the switch and the core picks up a row of paper clips. Open it and they drop.',
};

const CORE_BOT = 14;
const CORE_TOP = 34;
const TURNS = 24;
const COIL_BOT = 17;
const COIL_TOP = 31;
const CLIPS = [[-4.5, -2.5, 0.4], [-1.5, 3, 1.3], [3.8, 1.8, 2.2], [6.5, -3.2, 3.0], [1.6, -4.8, 4.0]];
const alongX = { r: [0, 0, Math.PI / 2] };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const board = b.part('board', root, { label: 'Base board', info: 'A wooden board that carries the stand, the battery and the switch.', fixed: true });
  b.add(board, G.rbox(54, 2, 28, 0.6), 'woodDark', { p: [0, 1, 0] });

  const stand = b.part('stand', root, { label: 'Stand', info: 'A rod and a clamp that hold the core upright above the board.', fixed: true });
  b.add(stand, G.rbox(10, 1.4, 10, 0.4), 'iron', { p: [-14, 2.7, -6] });
  b.add(stand, G.cyl(0.8, 0.8, 38, 12), 'steel', { p: [-14, 21.7, -6] });
  b.add(stand, G.sweep([[-14, 36, -6], [-9, 36, -4], [-3, 36, -1.5], [0, 36, 0]], 0.7, { seg: 10, radial: 10 }), 'steel');
  b.add(stand, G.rbox(3.4, 3, 3.4, 0.5), 'iron', { p: [0, 36.6, 0] });

  const core = b.part('core', root, { label: 'Iron core', info: 'A rod of soft iron. Iron concentrates the coil\'s magnetic field and makes it much stronger, but it loses the magnetism again when the current stops.' });
  b.add(core, G.rcyl(1.15, CORE_TOP - CORE_BOT, 0.25, 20), b.std('#a7adb5', { metal: 1, rough: 0.4, name: 'soft_iron' }), { p: [0, (CORE_TOP + CORE_BOT) / 2, 0] });
  b.add(core, G.text('N', { size: 1.4, depth: 0.1, weight: 0.25 }), b.std('#d6453d', { rough: 0.5, name: 'n' }), { p: [0, CORE_TOP - 2.5, 1.2] });
  b.add(core, G.text('S', { size: 1.4, depth: 0.1, weight: 0.25 }), b.std('#3b73d1', { rough: 0.5, name: 's' }), { p: [0, CORE_BOT + 1.6, 1.2] });

  const coil = b.part('coil', root, { label: 'Coil', info: 'About 24 turns of enamelled copper wire. The current in each turn adds to the magnetic field inside, so more turns or more current make a stronger magnet.' });
  const pts = helix(2.0, COIL_TOP - COIL_BOT, TURNS, COIL_BOT, 16);
  b.add(coil, G.sweep(pts, 0.34, { seg: pts.length * 2, radial: 6 }), 'copper');
  b.add(coil, G.sweep([[2.0, COIL_BOT, 0], [2.0, COIL_BOT - 1, 0.2]], 0.34, { seg: 4, radial: 6 }), 'copper');
  b.add(coil, G.merge([COIL_BOT - 0.6, COIL_TOP + 0.6].map((y) => G.at(G.profile([[1.2, 0], [3.2, 0], [3.2, 0.5], [1.2, 0.5]], { seg: 24 }), { p: [0, y - 0.25, 0] }))), b.std('#2a2c30', { rough: 0.7, name: 'former' }));
  b.add(coil, G.profile([[1.2, COIL_BOT], [1.2, COIL_TOP]], { seg: 20 }), b.std('#2a2c30', { rough: 0.7, double: true, name: 'bobbin' }));

  const bat = b.part('battery', root, { label: 'Battery pack', info: 'Two 1.5 volt cells in a holder. The battery pushes current round the circuit when the switch is closed.' });
  b.add(bat, G.rbox(13, 3.2, 6, 0.6), 'black', { p: [14, 3.6, 4] });
  for (const z of [2.2, 5.8]) {
    b.add(bat, G.at(G.rcyl(1.4, 11, 0.3, 16), { p: [14, 5.1, z], ...alongX }), b.std('#c9a24a', { metal: 0.6, rough: 0.4, name: 'cell' }));
    b.add(bat, G.at(G.rcyl(1.4, 4.6, 0.3, 16), { p: [11.5, 5.1, z], ...alongX }), b.std('#2a63b8', { metal: 0.3, rough: 0.4, name: 'cell_band' }));
  }
  b.add(bat, G.text('3 V', { size: 1.6, depth: 0.1, weight: 0.3 }), 'white', { p: [14, 2.4, 7.05] });

  const sw = b.part('switch_base', root, { label: 'Switch base', info: 'A small block with two brass clips. The lever joins them when it is pressed down.', fixed: true });
  b.add(sw, G.rbox(10, 1.6, 6, 0.4), 'plastic:#d6453d', { p: [18, 2.8, -6] });
  b.add(sw, G.rcyl(1, 1.4, 0.3, 12), 'brass', { p: [14, 4, -6] });
  b.add(sw, G.rcyl(1, 1.4, 0.3, 12), 'brass', { p: [22, 4, -6] });
  const lever = b.moving('switch_lever', root, { at: [14, 4.8, -6], label: 'Switch lever', info: 'A brass blade. Down, it completes the circuit and the current flows. Up, the circuit is open and the magnet switches off.' });
  b.add(lever.part, G.rbox(10.4, 0.5, 1.8, 0.2), 'brass', { p: [19, 4.8, -6] });
  b.add(lever.part, G.rcyl(1.1, 2.4, 0.3, 12), 'plastic:#1b1c1f', { p: [22, 6.2, -6] });
  b.place(lever.pivot, { p: [14, 4.8, -6], r: [0, 0, 0.5] });

  const wires = b.part('wires', root, { label: 'Wires', info: 'Insulated copper wires join the battery, the switch and the coil into one loop.' });
  const red = b.std('#d6453d', { rough: 0.6, name: 'wire_red' });
  b.add(wires, G.sweep([[2, COIL_TOP, 0], [2.6, 36, 3], [10, 30, 9], [22, 20, 10], [20, 5, 4.4], [19.5, 3.4, 4]], 0.28, { seg: 30, radial: 6 }), red);
  b.add(wires, G.sweep([[2.0, COIL_BOT - 1, 0.2], [3.4, 12, 3], [8, 4, -3], [14, 3.8, -6]], 0.28, { seg: 20, radial: 6 }), 'black');
  b.add(wires, G.sweep([[22, 4, -6], [22, 4, -2], [18, 3.4, 1.4], [8.4, 3.6, 3.4]], 0.28, { seg: 16, radial: 6 }), 'black');

  const clips = b.part('paper_clips', root, { label: 'Paper clips', info: 'Steel paper clips. Steel is attracted to any magnet, so they jump to the core while it is switched on and fall when it is off.' });
  const clipGeo = (g) => G.at(G.sweep([[-1.1, 0, -0.4], [1.1, 0, -0.4], [1.5, 0, 0.1], [1.1, 0, 0.5], [-0.6, 0, 0.5], [-0.9, 0, 0.1], [-0.4, 0, -0.1], [0.8, 0, -0.1]], 0.1, { seg: 40, radial: 5, caps: true }), g);
  const pivots = CLIPS.map(([x, z, ry], i) => {
    const pv = b.group(`pivot_clip_${i + 1}`, clips, { p: [x, 2.3, z], r: [0, ry, 0] });
    b.add(pv, clipGeo({ s: 1.5 }), b.std('#c9ccd0', { metal: 1, rough: 0.25, name: 'clip' }));
    return pv;
  });
  const T = 1.6;
  b.clip('switch_on', [
    { node: lever.pivot, rotate: [[0, [0, 0, 0]], [0.3, [0, 0, -0.5]], [T, [0, 0, -0.5]]] },
    ...pivots.map((pv, i) => {
      const [x, z, ry] = CLIPS[i];
      const ty = CORE_BOT - 2.8 * (i + 1) + 1.3; // each clip hangs below the one before
      const sway = i % 2 ? 0.25 : -0.25;
      return {
        node: pv,
        move: [[0, [0, 0, 0]], [0.35 + i * 0.1, [0, 0, 0]], [0.8 + i * 0.1, [-x + sway, ty - 2.3 + 1.2, -z]], [T, [-x + sway, ty - 2.3 + 1.2, -z]]],
        rotate: [[0, [0, 0, 0]], [0.35 + i * 0.1, [0, 0, 0]], [0.8 + i * 0.1, [Math.PI / 2, 0, 0]], [T, [Math.PI / 2, 0, 0]]],
      };
    }),
  ]);
}

const loop = [[2, 31, 0], [2.6, 36, 3], [10, 30, 9], [22, 20, 10], [20, 5, 4.4], [14, 4, 4], [8.4, 3.6, 3.4], [18, 3.4, 1.4], [22, 4, -2], [22, 4, -6], [14, 3.8, -6], [8, 4, -3], [3.4, 12, 3], [2, 16, 0.2]].map((p) => p.map((v) => v / 100));
const shell = ['part_coil'];

export const actions = [
  { id: 'switch_on', label: 'Close the switch', description: 'The lever swings down, current flows through the coil and the paper clips jump up and hang from the core in a chain.', parts: ['part_switch_lever', 'part_coil', 'part_core', 'part_paper_clips'], durationSec: 1.6, loop: false, reversible: true },
  { id: 'current', label: 'Show current', description: 'Dots run from the battery through the switch and round the coil. The turns of the coil all push the same way.', parts: ['part_wires', 'part_coil', 'part_battery'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_wires', params: { path: loop, speed: 0.22 } }] },
  { id: 'field', label: 'Show magnetic field', description: 'Field lines come out of the north end of the core, loop round the outside and come back in at the south end, just like a bar magnet.', parts: ['part_core', 'part_coil'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'magnet_field_lines', part: 'part_core' }, { id: 'glow_pulse', part: 'part_core' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the coil so the iron core inside can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
