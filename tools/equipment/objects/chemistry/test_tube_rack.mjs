// Rack with four test tubes of different liquids, metres.
export const meta = { grade: '3-5', description: 'A wooden rack holding four glass test tubes of coloured liquid. Shake the rack and the liquids slosh.' };

const COLORS = [['#e0262b', 'Red'], ['#f2cf2e', 'Yellow'], ['#3fa84a', 'Green'], ['#3b73d1', 'Blue']];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rack = b.part('rack', root, { label: 'Rack', info: 'Two shelves with holes and two end boards. It keeps the tubes upright.' });
  b.add(rack, G.rbox(0.24, 0.012, 0.06, 0.003), 'wood', { p: [0, 0.006, 0] });
  b.add(rack, G.rbox(0.24, 0.012, 0.06, 0.003), 'wood', { p: [0, 0.07, 0] });
  for (const x of [-0.114, 0.114]) b.add(rack, G.rbox(0.012, 0.08, 0.06, 0.003), 'wood', { p: [x, 0.04, 0] });
  const sw = b.group('pivot_shake', root, {});
  COLORS.forEach(([c, n], i) => {
    const x = (i - 1.5) * 0.05;
    const part = b.part(`tube_${n.toLowerCase()}`, sw, { label: `${n} tube`, info: `A test tube of ${n.toLowerCase()} liquid.` });
    const profile = [[0, 0], [0.009, 0.001], [0.0115, 0.01], [0.0115, 0.1], [0.0125, 0.103]];
    b.add(part, G.profile(profile, { seg: 20 }), b.mat('glass!'), { p: [x, 0.012, 0] });
    b.add(part, G.profile([[0, 0.002], [0.0098, 0.01], [0.0098, 0.06], [0, 0.06]], { seg: 20 }), b.mat(`liquid:${c}`), { p: [x, 0.012, 0] });
  });
  b.clip('shake', [{ node: sw, move: Array.from({ length: 9 }, (_, k) => [(k / 8) * 0.8, [0.006 * Math.sin((k / 8) * Math.PI * 4), 0, 0]]) }]);
}

const tubes = COLORS.map(([, n]) => `part_tube_${n.toLowerCase()}`);
export const actions = [{ id: 'shake', label: 'Shake', description: 'The rack is shaken side to side and the liquids slosh in their tubes.', parts: tubes, durationSec: 0.8, loop: true, reversible: true, effects: tubes.map((p) => ({ id: 'liquid_wave', part: p })) }];
