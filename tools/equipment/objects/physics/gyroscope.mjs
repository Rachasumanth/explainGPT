import { spin } from '../../mech.mjs';

// Gimbal gyroscope on a stand, one unit is a centimetre. The rotor spins about X inside the inner ring (axis Z),
// which sits in the outer ring (axis Y).
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A gyroscope in two gimbal rings on a stand: a heavy brass rotor that spins fast on its axle, an inner ring and an outer ring on pivots. A spinning rotor keeps pointing the same way, and if you tilt it, it turns sideways (precession) instead of falling.',
};

const Y0 = 17;
const alongX = { r: [0, 0, Math.PI / 2] };
const alongZ = { r: [Math.PI / 2, 0, 0] };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('stand', root, { label: 'Stand', info: 'A heavy base with two posts. The outer ring is held between their points, so it can turn freely about the vertical.', fixed: true });
  b.add(base, G.rcyl(15, 2.4, 0.4, 40), 'iron', { p: [0, 1.2, 0] });
  b.add(base, G.rcyl(10, 2, 0.3, 32), b.std('#3a3d42', { metal: 0.7, rough: 0.5, name: 'cast' }), { p: [0, 3.2, 0] });
  b.add(base, G.cyl(1.2, 1.2, 11, 12), 'steel', { p: [0, 7.7, 0] });
  b.add(base, G.cyl(1.2, 1.2, 4, 12), 'steel', { p: [0, 31, 0] });
  b.add(base, G.rbox(10, 2, 6, 0.4), 'iron', { p: [0, 34, 0] });
  b.add(base, G.cyl(0.5, 0.2, 1.4, 10), 'chrome', { p: [0, 2 + 11.8, 0] });
  b.add(base, G.cyl(0.2, 0.5, 1.4, 10), 'chrome', { p: [0, 32.4, 0] });

  const outer = b.group('pivot_outer', root, { p: [0, Y0 + 3.2, 0] });
  const outerRing = b.part('outer_gimbal', outer, { label: 'Outer ring', info: 'The outer gimbal ring turns about the vertical axis in the stand.' });
  b.add(outerRing, G.at(G.profile([[11.2, -0.8], [12.2, -0.8], [12.2, 0.8], [11.2, 0.8], [11.2, -0.8]], { seg: 56 }), { r: [Math.PI / 2, 0, 0] }), b.std('#2a63b8', { metal: 0.6, rough: 0.35, coat: 0.5, name: 'outer_ring' }));
  b.add(outerRing, G.merge([-1, 1].map((s) => G.at(G.cyl(0.7, 0.7, 3, 10), { p: [0, s * 11.7 - 0.0, 0] }))), 'steel');
  b.add(outerRing, G.merge([-1, 1].map((s) => G.at(G.rcyl(1.4, 1.2, 0.3, 14), { p: [s * 11.4, 0, 0], r: [0, 0, Math.PI / 2] }))), 'brass');
  const inner = b.group('pivot_inner', outer, { p: [0, 0, 0] });
  const innerRing = b.part('inner_gimbal', inner, { label: 'Inner ring', info: 'The inner ring turns about a horizontal axis inside the outer ring, so the rotor can point in any direction.' });
  b.add(innerRing, G.at(G.profile([[8.3, -0.7], [9.3, -0.7], [9.3, 0.7], [8.3, 0.7], [8.3, -0.7]], { seg: 48 }), { r: [0, 0, 0] }), b.std('#d6453d', { metal: 0.5, rough: 0.35, coat: 0.5, name: 'inner_ring' }), { r: [0, 0, 0] });
  b.add(innerRing, G.merge([-1, 1].map((s) => G.at(G.cyl(0.6, 0.6, 3.2, 10), { p: [s * 10.1, 0, 0], r: [0, 0, Math.PI / 2] }))), 'steel');

  const rot = b.group('pivot_rotor', inner);
  const rotor = b.part('rotor', rot, { label: 'Rotor', info: 'A heavy brass wheel with most of its mass in the rim. The more mass at the rim and the faster it spins, the harder it resists any change of direction.' });
  b.add(rotor, G.at(G.profile([[6.2, -1.6], [7.2, -1.6], [7.2, 1.6], [6.2, 1.6], [6.2, -1.6]], { seg: 48 }), alongZ), 'brass');
  b.add(rotor, G.at(G.profile([[1.4, -0.7], [6.3, -0.5], [6.3, 0.5], [1.4, 0.7]], { seg: 48, smooth: 2 }), alongZ), b.std('#a67c2e', { metal: 1, rough: 0.35, name: 'brass_dark' }));
  b.add(rotor, G.merge(Array.from({ length: 12 }, (_, i) => G.at(G.box(0.3, 1.2, 0.1), { p: [Math.cos((i / 12) * 6.283) * 6.7, Math.sin((i / 12) * 6.283) * 6.7, 1.62], r: [0, 0, (i / 12) * 6.283 - Math.PI / 2] }))), 'black');
  const axle = b.part('axle', rot, { label: 'Axle', info: 'The steel rod the rotor spins on. Its ends sit in bearings in the inner ring.' });
  b.add(axle, G.at(G.cyl(0.55, 0.55, 17.8, 12), alongZ), 'chrome');
  const brg = b.part('bearings', inner, { label: 'Bearings', info: 'Brass sleeves where the axle and the ring pivots turn. Oiled bearings keep the friction very low, so the rotor spins for minutes.' });
  b.add(brg, G.merge([-1, 1].map((s) => G.at(G.rcyl(1.2, 1.2, 0.25, 14), { p: [0, 0, s * 9.0], r: [Math.PI / 2, 0, 0] }))), 'brass');
  const arrow = b.group('pivot_axis_arrow', root, { p: [0, Y0 + 3.2, 0], s: [0.001, 0.001, 0.001] });
  const ap = b.part('spin_axis', arrow, { label: 'Spin axis', info: 'The direction the rotor points. It stays fixed in space unless a push changes it.' });
  b.add(ap, G.at(G.cyl(0.3, 0.3, 14, 8), { p: [0, 0, 18], ...alongZ }), b.std('#f2cf2e', { emissive: '#7a6500', name: 'axis' }));
  b.add(ap, G.at(G.cone(0.9, 2.2, 12), { p: [0, 0, 26.1], r: [Math.PI / 2, 0, 0] }), b.std('#f2cf2e', { emissive: '#7a6500', name: 'axis' }));

  const spinK = spin(0.5, 2, 4, 1, 16);
  b.clip('spin', [{ node: rot, rotate: spinK }]);
  b.clip('precess', [
    { node: rot, rotate: spin(0.5, 2, 12, 1, 48).map(([t, v]) => [(t / 0.5) * 6, v]).filter((_, i) => i % 1 === 0) },
    { node: inner, rotate: [[0, [0, 0, 0]], [0.8, [0.4, 0, 0]], [6, [0.4, 0, 0]]] },
    { node: outer, rotate: Array.from({ length: 13 }, (_, k) => [(k / 12) * 6, [0, -(k / 12) * Math.PI * 2, 0]]) },
  ]);
  b.clip('show_axis', [{ node: arrow, scale: [[0, [0.001, 0.001, 0.001]], [0.6, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'spin', label: 'Spin the rotor', description: 'The rotor spins quickly on its axle. Now it resists being turned.', parts: ['part_rotor', 'part_axle'], durationSec: 0.5, loop: true, reversible: true },
  { id: 'precess', label: 'Tilt and precess', description: 'The inner ring is tilted. Instead of falling, the spinning rotor swings round the vertical axis very slowly. This sideways drift is called precession.', parts: ['part_rotor', 'part_inner_gimbal', 'part_outer_gimbal'], durationSec: 6, loop: false, reversible: true },
  { id: 'show_axis', label: 'Show spin axis', description: 'A yellow arrow marks the direction the rotor points.', parts: ['part_spin_axis', 'part_rotor'], durationSec: 0.6, loop: false, reversible: true },
];
