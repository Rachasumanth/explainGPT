import { plate } from '../../recipes.mjs';
import { flight } from '../../shapes.mjs';
import { rod } from '../../mech.mjs';

// Archimedes screw on a board, metres. The tube leans at 35 degrees, the screw turns inside it and lifts water from
// the lower basin to the upper one.
export const meta = {
  grade: '6-8',
  description: 'An Archimedes screw: a spiral blade inside a tilted tube, turned by a hand crank. Each turn scoops water at the bottom and carries it up the tube to the upper basin. Cut the tube open to see the spiral.',
};

const A = (35 * Math.PI) / 180;
const L = 0.8;
const R = 0.05;
const C = [0.0, 0.33, 0];
const TILT = -(Math.PI / 2 - A);
const dir = [Math.cos(A), Math.sin(A)];
const lowEnd = [C[0] - (dir[0] * L) / 2, C[1] - (dir[1] * L) / 2];
const highEnd = [C[0] + (dir[0] * L) / 2, C[1] + (dir[1] * L) / 2];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'base', 1.15, 0.34, 0.025, 'wood', { label: 'Base board', info: 'A flat board that carries the stands and the two basins.' });

  const stand = b.part('stand', root, { label: 'Stands', info: 'Two wooden stands that hold the tube at 35 degrees. The steeper the tube, the less water each turn lifts but the higher it goes.', fixed: true });
  for (const [x, y] of [[-0.12, C[1] - dir[1] * 0.22], [0.24, C[1] + dir[1] * 0.2]]) {
    b.add(stand, G.rbox(0.03, y - 0.02, 0.03, 0.006), 'woodDark', { p: [x, 0.025 + (y - 0.02) / 2 - 0.0, 0.1] });
    b.add(stand, G.rbox(0.03, y - 0.02, 0.03, 0.006), 'woodDark', { p: [x, 0.025 + (y - 0.02) / 2, -0.1] });
  }

  const tube = b.group('part_tube', root, { p: C, r: [0, 0, TILT] });
  tube.setExtras({ label: 'Outer tube', info: 'A clear tube that fits the screw closely so water cannot slip back between the blade and the wall. Water only moves because the blade pushes it along.' });
  b.add(tube, G.profile([[R + 0.004, -L / 2], [R + 0.004, L / 2]], { seg: 32 }), b.std('#d8ecff', { alpha: 0.28, rough: 0.05, double: true, name: 'tube' }));

  const pv = b.group('pivot_screw', root, { p: C, r: [0, 0, TILT] });
  const screw = b.part('screw', pv, { label: 'Screw', info: 'A spiral blade wound round a central shaft. As it turns, each pocket between two turns of the blade holds a little water and slides it upwards.' });
  b.add(screw, G.cyl(0.012, 0.012, L + 0.1, 12), 'steel');
  b.add(screw, flight(0.012, R, L, 4.5, 24), b.std('#d6453d', { rough: 0.5, double: true, name: 'blade' }), { p: [0, -L / 2, 0] });
  const hp = b.group('pivot_crank', root, { p: C, r: [0, 0, TILT] });
  const crank = b.part('crank', hp, { label: 'Hand crank', info: 'A handle on the end of the shaft. A person turns it to drive the screw. A gentle push is enough, because the water is lifted a little at a time.' });
  b.add(crank, G.cyl(0.01, 0.01, 0.05, 10), 'steel', { p: [0, L / 2 + 0.07, 0] });
  b.add(crank, G.box(0.1, 0.012, 0.012), 'steel', { p: [0.05, L / 2 + 0.095, 0] });
  b.add(crank, G.cyl(0.012, 0.012, 0.06, 10), 'woodDark', { p: [0.1, L / 2 + 0.095, 0], r: [Math.PI / 2, 0, 0] });

  const low = b.part('lower_basin', root, { label: 'Lower basin', info: 'The tank the water is taken from. The bottom of the screw dips below the surface so every turn picks up water.', fixed: true });
  b.add(low, G.rbox(0.3, 0.08, 0.26, 0.006), b.std('#d8ecff', { alpha: 0.3, rough: 0.05, double: true, name: 'basin' }), { p: [lowEnd[0] - 0.02, 0.065, 0] });
  b.add(low, G.box(0.28, 0.05, 0.24), b.mat('liquid:#3a86d6'), { p: [lowEnd[0] - 0.02, 0.05, 0] });
  const up = b.part('upper_basin', root, { label: 'Upper basin', info: 'The tank at the top. Water tips out of the end of the screw into it, so it ends up higher than where it started.', fixed: true });
  b.add(up, G.rbox(0.26, 0.05, 0.24, 0.006), b.std('#d8ecff', { alpha: 0.3, rough: 0.05, double: true, name: 'basin' }), { p: [highEnd[0] + 0.05, highEnd[1] - 0.12, 0] });
  b.add(up, G.box(0.24, 0.02, 0.22), b.mat('liquid:#3a86d6'), { p: [highEnd[0] + 0.05, highEnd[1] - 0.135, 0] });
  b.add(up, G.rbox(0.03, highEnd[1] - 0.12 - 0.025, 0.03, 0.005), 'woodDark', { p: [highEnd[0] + 0.05, (highEnd[1] - 0.12 + 0.025) / 2 - 0.0, 0.0] });

  const turns = Array.from({ length: 9 }, (_, i) => [(i / 8) * 3, [0, (i / 8) * Math.PI * 2, 0]]);
  b.clip('turn', [{ node: pv, rotate: turns }, { node: hp, rotate: turns }]);
}

const shell = ['part_tube'];
export const actions = [
  { id: 'turn', label: 'Turn the crank', description: 'The screw turns once and the spiral pockets of water slide one turn further up the tube.', parts: ['part_screw', 'part_crank'], durationSec: 3, loop: true, reversible: true },
  { id: 'pump', label: 'Pump water', description: 'Water sloshes in the lower basin as it is scooped up, and fills the upper basin.', parts: ['part_lower_basin', 'part_upper_basin'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_lower_basin' }, { id: 'liquid_wave', part: 'part_upper_basin' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the outer tube so the whole spiral blade and the shaft can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1, loop: false, reversible: true },
];
