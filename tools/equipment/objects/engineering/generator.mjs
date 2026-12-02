import { spin } from '../../mech.mjs';

// Hand-cranked AC generator, one unit is a centimetre. The axle lies along Z with the crank at the front (+Z).
// The coil, axle, slip rings and crank are one rotating group.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A hand-cranked AC generator: a rectangular coil turning between the poles of two magnets, slip rings and brushes that carry the current out, and a lamp that lights while you turn the crank.',
};

const Y0 = 7.5;
const T = 3;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const alongZ = { r: [Math.PI / 2, 0, 0] };

  const base = b.part('base', root, { label: 'Base board', info: 'A wooden board that carries the whole generator.', fixed: true });
  b.add(base, G.rbox(36, 1.4, 24, 0.5), 'woodDark', { p: [0, 0.7, 0] });

  const mags = b.part('magnet_north', root, { label: 'North pole', info: 'A strong permanent magnet. Field lines leave its north pole and cross the gap to the south pole.' });
  const mags2 = b.part('magnet_south', root, { label: 'South pole', info: 'The other magnet, with its south pole facing the north pole.' });
  for (const [part, s, col, letter] of [[mags, -1, '#d6453d', 'N'], [mags2, 1, '#3b73d1', 'S']]) {
    b.add(part, G.rbox(5, 11, 9, 0.8), b.std(col, { rough: 0.4, coat: 0.5, name: 'pole_' + letter }), { p: [s * 9.5, 1.4 + 5.5 - 0.0, 0] });
    b.add(part, G.rbox(1.6, 8.5, 7.5, 0.5), 'steel', { p: [s * 6.3, Y0, 0] });
    b.add(part, G.text(letter, { size: 3, depth: 0.2, weight: 0.5 }), 'white', { p: [s * 9.5 - s * 0.0, 8.2, 4.55] });
  }
  const yoke = b.part('yoke', root, { label: 'Iron yoke', info: 'A soft iron bar that links the two magnets so the field stays strong in the gap.', fixed: true });
  b.add(yoke, G.rbox(24, 1.4, 4, 0.4), 'iron', { p: [0, 1.4 + 0.7 + 10.8 - 0.6 + 0.0, -3.4] });

  for (const z of [-4.9, 5.7]) {
    const post = b.part(z < 0 ? 'bearing_back' : 'bearing_front', root, { label: z < 0 ? 'Rear bearing' : 'Front bearing', info: 'A post with a brass bearing the axle turns in.', fixed: true });
    b.add(post, G.rbox(5, Y0 - 0.2, 1.2, 0.4), 'iron', { p: [0, (Y0 + 1.2) / 2 + 0.2, z] });
    b.add(post, G.at(G.rcyl(1.5, 1.4, 0.3, 18), { r: [Math.PI / 2, 0, 0] }), 'brass', { p: [0, Y0, z] });
  }

  const rot = b.group('pivot_rotor', root, { p: [0, Y0, 0] });
  const axle = b.part('axle', rot, { label: 'Axle', info: 'A steel rod the coil, the slip rings and the crank are fixed to.' });
  b.add(axle, G.at(G.cyl(0.4, 0.4, 20, 12), alongZ), 'chrome', { p: [0, 0, 0.5] });
  const coil = b.part('coil', rot, { label: 'Coil', info: 'Turns of copper wire in a rectangle. As it spins through the magnetic field a voltage is made in the wire, and it swaps direction twice every turn.' });
  for (const k of [-0.5, 0, 0.5]) {
    const w = 3.6 + k * 0.2;
    b.add(coil, G.sweep([[-w, k, -4], [-w, k, 4], [w, k, 4], [w, k, -4]], 0.24, { seg: 64, radial: 7, closed: true }), 'copper');
  }
  b.add(coil, G.merge([-4.3, 4.3].map((z) => G.at(G.rbox(8, 0.5, 0.5, 0.15), { p: [0, 0, z] }))), 'copper');
  const rings = b.part('slip_rings', rot, { label: 'Slip rings', info: 'Two copper rings on the axle. Each is joined to one end of the coil, and they slide under the brushes so the wire can spin without twisting.' });
  for (const [z, c] of [[-6.4, 'copper'], [-8.0, 'gold']]) b.add(rings, G.at(G.rcyl(1.3, 0.9, 0.2, 22), alongZ), c, { p: [0, 0, z] });
  b.add(rings, G.at(G.cyl(1.1, 1.1, 0.7, 14), alongZ), 'black', { p: [0, 0, -7.2] });
  const crank = b.part('crank', rot, { label: 'Crank handle', info: 'Turning this handle by hand does the work. All the electrical energy comes from the effort of the hand.' });
  b.add(crank, G.at(G.rcyl(1.1, 1.3, 0.3, 14), alongZ), 'steel', { p: [0, 0, 9.4] });
  b.add(crank, G.rbox(1.4, 6.8, 0.9, 0.3), 'steel', { p: [0, -2.9, 9.5] });
  b.add(crank, G.at(G.cyl(0.5, 0.5, 3.2, 10), alongZ), 'steel', { p: [0, -6, 11] });
  b.add(crank, G.at(G.rcyl(1.0, 4.4, 0.4, 16), alongZ), 'plastic:#d6453d', { p: [0, -6, 13] });

  const br = b.part('brushes', root, { label: 'Brushes', info: 'Two carbon blocks held against the slip rings by springs. They collect the current from the spinning rings and send it to the lamp.' });
  for (const [z, off] of [[-6.4, 0], [-8.0, 0]]) {
    b.add(br, G.rbox(1, 1.6, 1.2, 0.2), b.std('#1b1c1f', { rough: 0.8, name: 'carbon' }), { p: [off, Y0 + 1.9, z] });
    b.add(br, G.rbox(0.5, 2.6, 0.5, 0.1), 'brass', { p: [off, Y0 + 3.6, z] });
  }
  b.add(br, G.rbox(1.6, 0.5, 3.4, 0.15), 'brass', { p: [0, Y0 + 5, -7.2] });
  b.add(br, G.rbox(1.6, 6, 0.7, 0.2), 'iron', { p: [0, Y0 + 2.2, -9.4] });

  const wires = b.part('wires', root, { label: 'Wires', info: 'Two wires carry the alternating current from the brushes to the lamp.' });
  b.add(wires, G.sweep([[0, Y0 + 3.6, -6.4], [0, Y0 + 5.2, -6.4], [3, 3.5, -10], [12.5, 2.4, -9], [12.5, 3.8, -6]], 0.22, { seg: 24, radial: 6 }), b.std('#d6453d', { rough: 0.6, name: 'wire_red' }));
  b.add(wires, G.sweep([[0, Y0 + 3.6, -8.0], [0, Y0 + 5.2, -8.0], [3, 2.8, -10.5], [14.5, 2.0, -9], [14.5, 3.8, -6]], 0.22, { seg: 24, radial: 6 }), 'black');

  const lamp = b.part('lamp', root, { label: 'Lamp', info: 'A small bulb on a stand. It lights while current passes through its filament.' });
  b.add(lamp, G.rcyl(3, 1.2, 0.3, 24), 'iron', { p: [13.5, 2.0, -6] });
  b.add(lamp, G.profile([[1.2, 2.6], [1.4, 4], [1.2, 5]], { seg: 14 }), 'brass', { p: [13.5, 0, -6] });
  const bulb = b.group('pivot_glow', lamp, { p: [13.5, 8.2, -6] });
  const glass = b.part('lamp_glass', bulb, { label: 'Bulb glass', info: 'A glass bulb with a thin coiled filament inside. The filament glows white-hot.' });
  b.add(glass, G.profile([[0, -2.6], [1.5, -2.2], [2.9, -0.4], [3.2, 1.3], [2.3, 3.2], [0, 3.9]], { seg: 24, smooth: 3 }), b.std('#fff6d0', { emissive: '#ffd36a', alpha: 0.55, rough: 0.1, double: true, name: 'bulb' }));
  b.add(glass, G.sphere(0.8, 10, 8), b.std('#fff3b0', { emissive: '#fff0a0', rough: 1, name: 'filament' }), { p: [0, 0.6, 0] });
  bulb.setScale([0.001, 0.001, 0.001]);
  b.add(lamp, G.profile([[0, -2.6], [1.5, -2.2], [2.9, -0.4], [3.2, 1.3], [2.3, 3.2], [0, 3.9]], { seg: 24, smooth: 3 }), b.std('#cfe4f5', { alpha: 0.28, rough: 0.05, double: true, name: 'bulb_off' }), { p: [13.5, 8.2, -6] });

  b.clip('turn_crank', [{ node: rot, rotate: spin(T, 2, 1, 1, 24) }]);
  b.clip('light_lamp', [{ node: rot, rotate: spin(T, 2, 1, 1, 24) }, { node: bulb, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]], [3, [1, 1, 1]]] }]);
}

const circuit = [[0, 12.7, -6.4], [0, 12.7, -8], [3, 3.5, -10], [12.5, 2.4, -9], [12.5, 8, -6], [14.5, 8, -6], [14.5, 2.0, -9], [3, 2.8, -10.5]].map((p) => p.map((v) => v / 100));

export const actions = [
  { id: 'turn_crank', label: 'Turn crank', description: 'The crank turns the axle and the coil spins through the magnetic field.', parts: ['part_crank', 'part_axle', 'part_coil', 'part_slip_rings'], durationSec: T, loop: true, reversible: true },
  { id: 'light_lamp', label: 'Light the lamp', description: 'While the coil turns, current flows out through the brushes and the lamp glows.', parts: ['part_lamp_glass', 'part_coil', 'part_brushes', 'part_wires'], durationSec: T, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_lamp' }] },
  { id: 'field', label: 'Show magnetic field', description: 'Field lines cross the gap from the north pole to the south pole. The coil cuts through them as it turns.', parts: ['part_magnet_north', 'part_magnet_south'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'magnet_field_lines', part: 'part_coil' }] },
  { id: 'current', label: 'Show current', description: 'Dots run along the wires to the lamp and back. The direction reverses every half turn, which is why it is called alternating current.', parts: ['part_wires', 'part_brushes', 'part_lamp'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_wires', params: { path: circuit, speed: 0.3 } }] },
];
