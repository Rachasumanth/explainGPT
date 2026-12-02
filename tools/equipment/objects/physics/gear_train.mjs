import { plate } from '../../recipes.mjs';

// Three meshing gears on a board, metres. 20 teeth drive 10 teeth, which drive 20 teeth.
export const meta = { grade: '6-8', description: 'Three gears on a board: a large one with a crank, a small one it turns twice as fast, and a second large one. Turn the crank and the gears spin in alternating directions.' };

const GEAR = (G, teeth, r, w, hole = 0.006) => {
  const pts = [];
  const pitch = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * pitch;
    pts.push([Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9], [Math.cos(a + pitch * 0.15) * r, Math.sin(a + pitch * 0.15) * r], [Math.cos(a + pitch * 0.4) * r, Math.sin(a + pitch * 0.4) * r], [Math.cos(a + pitch * 0.55) * r * 0.9, Math.sin(a + pitch * 0.55) * r * 0.9]);
  }
  const holeR = Array.from({ length: 12 }, (_, k) => [Math.cos((k / 12) * Math.PI * 2) * hole, Math.sin((k / 12) * Math.PI * 2) * hole]);
  return G.extrudeB(pts, w, { bevel: 0.0012, holes: [holeR] });
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'board', 0.34, 0.2, 0.016, 'woodDark', { label: 'Board', info: 'A wooden board with a peg for each gear.' });
  const pegs = b.part('axles', root, { label: 'Axles', info: 'Steel pegs the gears turn on.', fixed: true });
  for (const x of [-0.0775, 0, 0.0775]) b.add(pegs, G.cyl(0.0045, 0.0045, 0.04, 10), 'steel', { p: [x, 0.036, 0] });
  const gears = [];
  [['gear_a', 'Driving gear', 'The gear you turn by the crank. It has 20 teeth.', 0.05, 20, -0.0775], ['gear_b', 'Small gear', 'Ten teeth, so it turns twice for every turn of the large gear, in the opposite direction.', 0.025, 10, 0], ['gear_c', 'Driven gear', 'Twenty teeth again, so it turns at the same speed as the first gear, in the same direction.', 0.05, 20, 0.0775]].forEach(([id, label, info, rr, teeth, x], i) => {
    // The small gear is turned half a tooth so its teeth fall between the teeth of its neighbours.
    const pv = b.group(`pivot_${id}`, root, { p: [x, 0.03, 0], r: [0, i === 1 ? Math.PI / 10 : 0, 0] });
    const part = b.part(id, pv, { label, info });
    b.add(part, G.at(GEAR(G, teeth, rr, 0.012), { r: [Math.PI / 2, 0, 0] }), i === 1 ? 'brass' : 'steel');
    gears.push({ pv, teeth, i });
  });
  const crank = b.moving('crank', gears[0].pv, { at: [0, 0.012, 0], label: 'Crank', info: 'A handle to turn the first gear.' });
  b.add(crank.part, G.cyl(0.003, 0.003, 0.034, 8), 'steel', { p: [0.02, 0.026, 0] });
  b.add(crank.part, G.rcyl(0.007, 0.022, 0.002, 12), 'plastic:#d6453d', { p: [0.02, 0.046, 0] });
  const turns = (rev, dir, T) => Array.from({ length: Math.abs(rev) * 4 + 1 }, (_, k) => [(k / (Math.abs(rev) * 4)) * T, [0, dir * (k / (Math.abs(rev) * 4)) * Math.abs(rev) * Math.PI * 2, 0]]);
  b.clip('turn', [{ node: gears[0].pv, rotate: turns(1, 1, 4) }, { node: gears[1].pv, rotate: turns(2, -1, 4) }, { node: gears[2].pv, rotate: turns(1, 1, 4) }]);
}

export const actions = [{ id: 'turn', label: 'Turn crank', description: 'The crank turns the large gear, the small gear spins twice as fast the other way, and the third gear follows the first.', parts: ['part_gear_a', 'part_gear_b', 'part_gear_c', 'part_crank'], durationSec: 4, loop: true, reversible: true }];
