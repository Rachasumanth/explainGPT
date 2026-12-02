import { plate } from '../../recipes.mjs';
import { spin } from '../../mech.mjs';

// Table-top Van de Graaff generator, metres. A rubber belt carries charge up the insulating column to the dome.
export const meta = {
  grade: '9-12',
  description: 'A Van de Graaff generator: a motor drives a rubber belt up a plastic column, a comb at the bottom puts charge on it and a comb at the top lets it flow onto the metal dome. Run it, make a spark to the discharge sphere, or cut the dome and column open.',
};

const YC = 0.22;
const YT = 0.56;
const DOME = 0.66;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Motor base', info: 'A box that holds the small electric motor and the lower roller. It sits on insulating feet so charge cannot leak away through the table.', fixed: true });
  b.add(base, G.rbox(0.2, 0.2, 0.2, 0.012), 'paint:#2f5aa8', { p: [0, 0.1 + 0.015, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(base, G.cyl(0.015, 0.015, 0.015, 12), 'rubber', { p: [sx * 0.08, 0.0075, sz * 0.08] });
  b.add(base, G.rcyl(0.012, 0.03, 0.003), 'iron', { p: [0.1, 0.12, 0], r: [0, 0, Math.PI / 2] });

  const col = b.part('column', root, { label: 'Insulating column', info: 'A tube of clear plastic. It does not conduct, so the charge carried up cannot run back down. It also keeps the belt and top roller in place.' });
  b.add(col, G.profile([[0.062, YC], [0.062, YT]], { seg: 32 }), b.std('#d8ecff', { alpha: 0.28, rough: 0.05, double: true, name: 'column' }));

  const belt = b.part('belt', root, { label: 'Rubber belt', info: 'A loop of rubber that runs over a roller at the bottom and one at the top. Rubber and the roller material pull electrons off each other as they rub, which is where the charge comes from.' });
  for (const sx of [-1, 1]) b.add(belt, G.box(0.002, YT - YC - 0.02, 0.05), b.std('#6b4a2f', { rough: 0.8, double: true, name: 'belt' }), { p: [sx * 0.0215, (YC + YT) / 2, 0] });

  const lr = b.moving('lower_roller', root, { at: [0, YC + 0.012, 0], label: 'Lower roller', info: 'A roller driven by the motor. A different material from the top roller, chosen so the belt picks up electrons from it as it rubs.' });
  b.add(lr.part, G.cyl(0.02, 0.02, 0.06, 16), 'paint:#caa05a', { p: [0, YC + 0.012, 0], r: [Math.PI / 2, 0, 0] });
  const ur = b.moving('upper_roller', root, { at: [0, YT - 0.01, 0], label: 'Upper roller', info: 'An idler roller at the top of the column inside the dome. The belt turns round it, taking charge past the upper comb.' });
  b.add(ur.part, G.cyl(0.02, 0.02, 0.06, 16), 'steel', { p: [0, YT - 0.01, 0], r: [Math.PI / 2, 0, 0] });

  const combs = b.part('combs', root, { label: 'Combs', info: 'Two brushes of fine metal points near the belt. The lower one sprays charge onto the belt, the upper one pulls it off and sends it to the dome. Charge sits on points because the field is strongest there.', fixed: true });
  for (const [y, s] of [[YC + 0.045, -1], [YT - 0.02, 1]]) {
    b.add(combs, G.merge([...Array(7)].map((_, i) => G.cone(0.0025, 0.014, 6).rotateZ(s * Math.PI / 2).translate(s * 0.036, 0, (i - 3) * 0.007))), 'steel', { p: [0, y, 0] });
    b.add(combs, G.box(0.006, 0.006, 0.06), 'steel', { p: [s * 0.045, y, 0] });
  }

  const dome = b.part('dome', root, { label: 'Metal dome', info: 'A hollow aluminium sphere. Charge on a conductor sits on the outside, so the dome keeps gathering it even when it is already highly charged. After a few minutes it can hold over 100,000 volts.' });
  const arc = Array.from({ length: 19 }, (_, k) => { const a = (-70 + k * 8.9) * Math.PI / 180; return [Math.cos(a) * 0.15, YT + 0.12 + Math.sin(a) * 0.15]; });
  b.add(dome, G.profile([[0.062, YT - 0.005], ...arc.slice(0, -1), [0.0, YT + 0.27]], { seg: 40 }), b.std('#c9ced4', { metal: 1, rough: 0.22, double: true, name: 'dome' }));

  const dis = b.part('discharge_sphere', root, { label: 'Discharge sphere', info: 'A smaller metal ball on its own stand, connected to ground. When it is brought close, the air between it and the dome breaks down and a spark jumps across.', fixed: true });
  b.add(dis, G.cyl(0.07, 0.08, 0.012, 24), 'iron', { p: [0.34, 0.006, 0] });
  b.add(dis, G.cyl(0.008, 0.008, DOME - 0.04, 10), 'steel', { p: [0.34, (DOME - 0.04) / 2, 0] });
  b.add(dis, G.sphere(0.04, 24, 16), 'chrome', { p: [0.34, DOME - 0.04, 0] });

  b.clip('run', [{ node: lr.pivot, rotate: spin(1, 2, 3, -1) }, { node: ur.pivot, rotate: spin(1, 2, 3, -1) }]);
}

const shell = ['part_dome', 'part_column'];
export const actions = [
  { id: 'run', label: 'Run the belt', description: 'The motor turns the lower roller and the belt carries charge up the column to the dome.', parts: ['part_lower_roller', 'part_upper_roller', 'part_belt'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_belt', params: { path: [[0.0215, YC + 0.02, 0], [0.0215, YT - 0.02, 0], [0, YT + 0.06, 0.05]], speed: 0.3 } }] },
  { id: 'spark', label: 'Spark', description: 'The dome is charged highly enough that a spark jumps across the gap to the discharge sphere.', parts: ['part_dome', 'part_discharge_sphere'], durationSec: 1.2, loop: true, reversible: true, effects: [{ id: 'spark_arc', part: 'part_dome', params: { scale: 2 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the dome and the column to show the belt, the two rollers and the two combs.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
