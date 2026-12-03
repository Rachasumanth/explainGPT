// A candle in a brass holder, one unit is a centimetre: wax 14 cm tall and 6.6 wide on a dish. The flame is lit at rest. The wax body is scaled
// down about its base when it melts, and a pool grows on top at the same time.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A candle with a cream wax body, a wick, a teardrop flame with a blue base and a brass dish. Let it burn and melt, blow it out, or cut the wax open to see the wick that runs down the middle.',
};

export async function build(b) {
  const { G } = b;
  const dish = b.part('holder', b.root, { label: 'Candle holder', info: 'A brass dish with a small spike. It catches the dripping wax and keeps the hot candle off the table.', fixed: true });
  b.add(dish, G.profile([[0, 0], [5.4, 0], [6.4, 0.5, 1], [7.6, 1.2], [7.4, 1.5], [6.2, 0.9], [0, 0.9]], { seg: 40, smooth: 2 }), 'brass');
  b.add(dish, G.cyl(0.4, 0.8, 1.6, 10), 'brass', { p: [0, 1.7, 0] });
  const wax = b.moving('wax', b.root, { at: [0, 1.4, 0], label: 'Wax', info: 'Paraffin wax, a solid made from oil. It melts at about 60 degrees. Wax does not burn as a solid: the heat of the flame melts it, the wick draws the liquid up and the flame burns the hot vapour from that.' });
  b.add(wax.part, G.profile([[0, 1.4], [3.3, 1.4], [3.3, 15], [3.1, 15.4, 1], [0, 15.4]], { seg: 36, smooth: 1 }), b.std('#dccd9f', { rough: 0.7, double: true, name: 'candle_wax' }));
  const wick = b.part('wick', b.root, { label: 'Wick', info: 'A braided cotton string through the middle. Melted wax climbs up it by capillary action, the way water climbs a paper towel, so there is always fuel at the flame.' });
  b.add(wick, G.cyl(0.1, 0.1, 15.5, 6), b.std('#2b2622', { rough: 0.9, name: 'wick' }), { p: [0, 8.6, 0] });
  b.add(wick, G.cyl(0.14, 0.12, 1.1, 6), b.std('#15110e', { rough: 0.9, name: 'wick_char' }), { p: [0, 16.3, 0] });
  const pool = b.moving('wax_pool', b.root, { at: [0, 15.45, 0], label: 'Pool of melted wax', info: 'The clear liquid wax round the wick. It is hot enough to burn skin. The solid rim round it holds it in like a bowl.' });
  b.add(pool.part, G.cyl(2.5, 2.5, 0.16, 28), b.std('#f6edcf', { alpha: 0.6, rough: 0.1, coat: 0.6, double: true, name: 'wax_liquid' }), { p: [0, 15.5, 0] });
  pool.pivot.setScale([0.001, 1, 0.001]);
  const drip = b.moving('drip', b.root, { at: [3.2, 14, 0], label: 'Wax drip', info: 'A drop of melted wax runs down the side and cools, and sets again as a hard streak.' });
  b.add(drip.part, G.sweep([[3.25, 14.5, 0], [3.5, 11, 0], [3.4, 8, 0]], 0.28, { seg: 10, radial: 8 }), b.std('#dccd9f', { rough: 0.7, name: 'candle_wax' }));
  b.add(drip.part, G.sphere(0.45, 10, 8), b.std('#dccd9f', { rough: 0.7, name: 'candle_wax' }), { p: [3.4, 7.8, 0] });
  drip.pivot.setScale([0.001, 0.001, 0.001]);
  const fl = b.moving('flame', b.root, { at: [0, 16.5, 0], label: 'Flame', info: 'The hot glowing gas where wax vapour burns with oxygen from the air. The bright yellow part is tiny glowing bits of soot. The blue part at the bottom has plenty of oxygen and burns hotter, about 1400 degrees.' });
  b.add(fl.part, G.profile([[0, 16.4], [0.7, 16.7], [1.15, 17.7], [0.9, 19.0], [0.3, 20.4], [0, 21.4]], { seg: 20, smooth: 4 }), b.std('#ffc43a', { emissive: '#ff9a10', alpha: 0.88, rough: 1, double: true, name: 'flame_outer' }));
  b.add(fl.part, G.profile([[0, 16.4], [0.5, 16.5], [0.55, 17.1], [0.3, 17.8], [0, 18.2]], { seg: 16, smooth: 3 }), b.std('#5a8ef5', { emissive: '#3a6ae0', alpha: 0.7, rough: 1, double: true, name: 'flame_blue' }));
  const smoke = b.moving('smoke', b.root, { at: [0, 17, 0], label: 'Smoke', info: 'A thin curl of smoke, which is tiny unburnt bits of wax. It appears when the flame goes out and the hot wick is still giving off vapour.' });
  b.add(smoke.part, G.sweep([[0, 17, 0], [0.9, 21, 0.3], [-0.5, 25, -0.2], [0.6, 29, 0.2]], 0.22, { seg: 20, radial: 6 }), b.std('#c8ccd2', { alpha: 0.4, rough: 1, double: true, name: 'smoke' }));
  smoke.pivot.setScale([0.001, 0.001, 0.001]);

  b.clip('melt', [
    { node: wax.pivot, scale: [[0, [1, 1, 1]], [6, [1, 0.8, 1]]] },
    { node: pool.pivot, scale: [[0, [0.001, 1, 0.001]], [1.5, [1, 1, 1]], [6, [1.1, 1, 1.1]]] },
    { node: drip.pivot, scale: [[0, [0.001, 0.001, 0.001]], [2, [0.001, 0.001, 0.001]], [3.5, [1, 1, 1]]] },
    { node: fl.pivot, move: [[0, [0, 0, 0]], [6, [0, -2.4, 0]]] },
  ]);
  b.clip('blow_out', [
    { node: fl.pivot, scale: [[0, [1, 1, 1]], [0.25, [1.25, 0.6, 1.25]], [0.5, [0.001, 0.001, 0.001]]] },
    { node: smoke.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [0.001, 0.001, 0.001]], [1.2, [1, 1, 1]], [3, [1, 1.3, 1]]] },
  ]);
}

const shell = ['part_wax'];
export const actions = [
  { id: 'burn', label: 'Burn', description: 'The flame flickers steadily as wax vapour burns at the top of the wick.', parts: ['part_flame', 'part_wick'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_flame', params: { scale: 0.2 } }] },
  { id: 'melt', label: 'Burn down and melt', description: 'Over time the candle gets shorter, a pool of liquid wax forms on top and a drip runs down the side. The flame sinks with the top of the wick.', parts: ['part_wax', 'part_wax_pool', 'part_drip', 'part_flame'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'blow_out', label: 'Blow it out', description: 'The flame bends, shrinks and goes out, and a curl of grey smoke rises from the hot wick.', parts: ['part_flame', 'part_smoke'], durationSec: 3, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the wax open', description: 'Cuts the candle in half to show the wick running down the middle of the wax.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
