import { glassWall } from '../../recipes.mjs';

// Separating funnel in a ring stand, metres.
export const meta = { grade: '9-12', description: 'A pear-shaped separating funnel holding oil floating on water in a ring on a stand. Shake it to mix, let the layers settle, then open the tap to run off the heavier water below and leave the oil behind.' };

const H = 0.2;
const prof = [[0.004, 0.0], [0.006, 0.03], [0.026, 0.07], [0.036, 0.12], [0.03, 0.17], [0.012, 0.21], [0.0125, 0.235], [0.015, 0.24]];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const stand = b.part('stand', root, { label: 'Ring stand', info: 'A heavy base, a rod and an iron ring that cradles the funnel. The funnel is held above the beaker that will catch the lower layer.', fixed: true });
  b.add(stand, G.rbox(0.2, 0.016, 0.13, 0.004), 'iron', { p: [0, 0.008, 0] });
  b.add(stand, G.cyl(0.006, 0.006, 0.5, 12), 'steel', { p: [-0.08, 0.26, -0.03] });
  b.add(stand, G.at(G.torus(0.027, 0.004, 8, 32), { r: [Math.PI / 2, 0, 0] }), 'iron', { p: [0, 0.27, 0] });
  b.add(stand, G.cyl(0.0035, 0.0035, 0.1, 8), 'iron', { p: [-0.04, 0.27, -0.015], r: [0, 0, Math.PI / 2] });
  const pv = b.group('pivot_funnel', root, { p: [0, 0.2, 0] });
  const funnel = b.part('funnel', pv, { label: 'Funnel', info: 'A pear-shaped glass vessel with a tap at the bottom. The shape gives a wide surface for the layers to separate and a narrow neck to run them off cleanly.' });
  b.add(funnel, G.profile(prof, { seg: 32, smooth: 2 }), b.mat('glass!'), { p: [0, 0.0, 0] });
  const lowPv = b.group('pivot_water', pv, { p: [0, 0.02, 0] });
  const water = b.part('water_layer', lowPv, { label: 'Water layer', info: 'The denser liquid sits at the bottom. Water is denser than oil, so it sinks below it.' });
  b.add(water, G.profile([[0, 0.002], [0.0055, 0.002], [0.02, 0.04], [0.032, 0.085], [0.0325, 0.1], [0, 0.1]], { seg: 28, smooth: 1 }), b.mat('liquid:#4a8cff'), { p: [0, 0, 0] });
  const oil = b.part('oil_layer', pv, { label: 'Oil layer', info: 'The lighter liquid floats on top. Oil and water do not mix, so there is a clean line between them.' });
  b.add(oil, G.profile([[0, 0.12], [0.0345, 0.12], [0.0345, 0.135], [0.033, 0.15], [0, 0.15]], { seg: 28, smooth: 1 }), b.mat('liquid:#e8c23a'), { p: [0, 0, 0] });
  const tap = b.moving('stopcock', pv, { at: [0, 0.015, 0], label: 'Stopcock', info: 'The tap at the bottom. A quarter turn lets the lower liquid run off.' });
  b.add(tap.part, G.at(G.cyl(0.0065, 0.0065, 0.026, 12), { r: [Math.PI / 2, 0, 0] }), 'white', { p: [0, 0.015, 0] });
  b.add(tap.part, G.rbox(0.03, 0.006, 0.006, 0.002), b.std('#d6453d', { rough: 0.5, name: 'handle' }), { p: [0.014, 0.015, 0.017] });
  b.add(funnel, G.cyl(0.015, 0.012, 0.025, 14), 'rubber', { p: [0, 0.248, 0] });
  b.clip('drain', [
    { node: tap.pivot, rotate: [[0, [0, 0, 0]], [0.3, [0, 0, Math.PI / 2]], [3, [0, 0, Math.PI / 2]], [3.3, [0, 0, 0]]] },
    { node: lowPv, scale: [[0, [1, 1, 1]], [0.3, [1, 1, 1]], [3, [1, 0.001, 1]]] },
  ]);
  b.clip('shake', [{ node: pv, rotate: Array.from({ length: 9 }, (_, k) => [(k / 8) * 1.6, [0, 0, (k % 2 ? -1 : 1) * 0.35 * (k % 8 ? 1 : 0)]]) }]);
}

export const actions = [
  { id: 'drain', label: 'Run off the water', description: 'The tap opens and the lower, denser layer runs out. The tap closes just as the oil reaches it, which leaves the two liquids separated.', parts: ['part_stopcock', 'part_water_layer', 'part_oil_layer'], durationSec: 3.3, loop: false, reversible: true },
  { id: 'shake', label: 'Shake', description: 'The funnel is tipped back and forth to mix the liquids so that anything dissolved can move from one layer to the other.', parts: ['part_funnel', 'part_oil_layer', 'part_water_layer'], durationSec: 1.6, loop: true, reversible: true },
];
