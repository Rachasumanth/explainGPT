// Liquid-in-glass thermometer on a stand, metres.
export const meta = { grade: '3-5', description: 'A glass thermometer with a red liquid column and a scale from minus 10 to 110 degrees Celsius. Heat it and the liquid climbs as it expands.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const stand = b.part('stand', root, { label: 'Stand', info: 'A base and clip that hold the thermometer upright.', fixed: true });
  b.add(stand, G.rcyl(0.06, 0.012, 0.003, 28), 'iron', { p: [0, 0.006, 0] });
  b.add(stand, G.cyl(0.005, 0.005, 0.3, 10), 'steel', { p: [-0.04, 0.162, 0] });
  b.add(stand, G.rbox(0.05, 0.01, 0.014, 0.003), 'steel', { p: [-0.016, 0.24, 0] });
  const tube = b.part('tube', root, { label: 'Glass tube', info: 'A glass tube with a very thin bore. The liquid expands more than the glass, so a small change in temperature gives a big move up the tube.' });
  b.add(tube, G.profile([[0.0, 0.0], [0.008, 0.0], [0.0115, 0.012], [0.0115, 0.026], [0.0075, 0.04], [0.0075, 0.32], [0.0, 0.325]], { seg: 24, smooth: 2 }), b.mat('glass!'), { p: [0.0, 0.03, 0] });
  const scale = b.part('scale', root, { label: 'Scale', info: 'Marks every degree, with a number every ten.' });
  b.add(scale, G.rbox(0.014, 0.28, 0.002, 0.0006), b.std('#f4f1e8', { rough: 0.7 }), { p: [0.0, 0.205, -0.0085] });
  const ticks = [];
  for (let i = 0; i <= 60; i++) ticks.push(G.at(G.box(i % 5 === 0 ? 0.007 : 0.0035, 0.0004, 0.0004), { p: [-0.0033 + (i % 5 === 0 ? 0 : 0.0017), 0.085 + i * 0.0043, -0.0074] }));
  b.add(scale, G.merge(ticks), 'black');
  [-10, 10, 30, 50, 70, 90, 110].forEach((t, k) => b.add(scale, G.text(String(t), { size: 0.0045, depth: 0.0003, weight: 0.0006, align: 'right' }), 'black', { p: [-0.0046, 0.085 + k * 0.043 + 0.0 - 0.002 + 0.0, -0.0074] }));
  const liquid = b.moving('liquid', root, { at: [0, 0.058, 0], label: 'Liquid', info: 'Red alcohol. It expands when it warms, so the column rises, and shrinks when it cools.' });
  b.add(liquid.part, G.sphere(0.0092, 18, 12), b.std('#d6232b', { rough: 0.1, coat: 0.8, name: 'liquid' }), { p: [0, 0.0415, 0] });
  b.add(liquid.part, G.profile([[0.0, 0.0], [0.0032, 0.0], [0.0032, 0.2], [0.0, 0.2]], { seg: 12 }), b.std('#d6232b', { rough: 0.1, coat: 0.8, name: 'liquid' }), { p: [0, 0.058, 0] });
  b.place(liquid.pivot, { p: [0, 0.058, 0], s: [1, 0.45, 1] });
  b.clip('heat', [{ node: liquid.pivot, scale: [[0, [1, 0.45, 1]], [2.5, [1, 0.85, 1]]] }]);
}

export const actions = [{ id: 'heat', label: 'Warm it', description: 'The thermometer is warmed from about 30 to 80 degrees and the red liquid climbs the tube.', parts: ['part_liquid', 'part_scale'], durationSec: 2.5, loop: false, reversible: true }];
