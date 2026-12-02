// Magnetic compass, metres.
export const meta = { grade: '3-5', description: 'A compass with a glass lid, a needle that swings freely, and a dial marked N, E, S and W. Tap it and the needle swings and settles pointing north.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const R = 0.04;
  const casing = b.part('case', root, { label: 'Case', info: 'A brass case that does not affect the magnet inside.' });
  b.add(casing, G.profile([[0, 0], [R + 0.004, 0], [R + 0.006, 0.004], [R + 0.006, 0.014], [R + 0.002, 0.016], [R, 0.016]], { seg: 48, smooth: 2 }), 'brass');
  const dial = b.part('dial', root, { label: 'Dial', info: 'A card marked in degrees with the four main directions: north, east, south and west.' });
  b.add(dial, G.profile([[0, 0.005], [R - 0.002, 0.005]], { seg: 48 }), b.std('#f6f4ee', { rough: 0.6, double: true, name: 'dial' }));
  const ticks = [];
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; const l = i % 9 === 0 ? 0.007 : 0.003; ticks.push(G.at(G.box(0.0008, l, 0.0003), { p: [Math.sin(a) * (R - 0.0045 - l / 2), 0.0055, Math.cos(a) * (R - 0.0045 - l / 2)], r: [Math.PI / 2, 0, -a] })); }
  b.add(dial, G.merge(ticks), 'black');
  [['N', 0], ['E', 1], ['S', 2], ['W', 3]].forEach(([t, k]) => { const a = (k * Math.PI) / 2; b.add(dial, G.text(t, { size: 0.0075, depth: 0.0003, weight: 0.0011 }), t === 'N' ? b.std('#d6232b', { rough: 0.5 }) : 'black', { p: [Math.sin(a) * (R - 0.0185), 0.0057, Math.cos(a) * (R - 0.0185)], r: [-Math.PI / 2, 0, -a + 0.0] }); });
  const needle = b.moving('needle', root, { at: [0, 0.0085, 0], label: 'Needle', info: 'A thin magnet on a pin. The red end is its north pole and points at the Earth\'s magnetic north.' });
  b.add(needle.part, G.at(G.extrudeB([[0, 0.0045], [0.03, 0], [0, -0.0045]], 0.001, { bevel: 0.0002 }), { r: [Math.PI / 2, 0, -Math.PI / 2], p: [0, 0.0085, 0] }), b.std('#d6232b', { rough: 0.4, coat: 0.5, name: 'needle_n' }));
  b.add(needle.part, G.at(G.extrudeB([[0, 0.0045], [-0.03, 0], [0, -0.0045]], 0.001, { bevel: 0.0002 }), { r: [Math.PI / 2, 0, -Math.PI / 2], p: [0, 0.0085, 0] }), 'steel');
  b.add(needle.part, G.cone(0.002, 0.004, 10), 'brass', { p: [0, 0.0066, 0] });
  const lid = b.part('glass_lid', root, { label: 'Glass lid', info: 'A clear cover that keeps dust and wind off the needle.' });
  b.add(lid, G.profile([[R, 0.016], [R - 0.001, 0.02], [R * 0.6, 0.023], [0, 0.024]], { seg: 40, smooth: 2 }), b.std('#d6e8f0', { alpha: 0.18, rough: 0.03, coat: 1, double: true, name: 'lid_glass' }));
  const swings = Array.from({ length: 11 }, (_, k) => [(k / 10) * 3, [0, 2.4 * Math.exp(-(k / 10) * 3.2) * Math.cos((k / 10) * 3 * 6.5), 0]]);
  b.clip('settle', [{ node: needle.pivot, rotate: swings }]);
}

export const actions = [{ id: 'settle', label: 'Tap the compass', description: 'The needle is knocked off north, swings back and forth and settles again.', parts: ['part_needle', 'part_dial'], durationSec: 3, loop: false, reversible: true }];
