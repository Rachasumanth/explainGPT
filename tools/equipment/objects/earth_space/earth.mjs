import { noise3 } from '../../kit.mjs';

// The Earth at true size, one unit is a thousand kilometres, shown with the inside layers.
export const meta = { grade: '6-8', unit: 1e6, description: 'A globe of the Earth tilted on its axis, with the crust, mantle, outer core and inner core inside. Spin it, open it up or show the axis.' };

const R = 6.371;
const mix = (a, c, t) => a.map((v, i) => v + (c[i] - v) * Math.min(1, Math.max(0, t)));

export async function build(b) {
  const { G } = b;
  const nz = noise3(14);
  const root = b.root;
  const Y = R + 1.9;
  const stand = b.part('stand', root, { label: 'Stand', info: 'A base and a curved arm that hold the globe at its tilt.', fixed: true });
  b.add(stand, G.rcyl(4.5, 0.6, 0.15, 40), 'iron', { p: [0, 0.3, 0] });
  b.add(stand, G.sweep([[0, 0.5, 0], [0, 2.2, 0], [-2.5, 5, 0], [-R * 0.95, Y, 0]].map(([x, y, z]) => [x, y, z]), 0.2, { seg: 20, radial: 8 }), 'brass');
  const tilt = b.group('pivot_tilt', root, { p: [0, Y, 0], r: [0, 0, 0.41] });
  const spin = b.group('pivot_spin', tilt, {});
  const crust = b.part('crust', spin, { label: 'Crust', info: 'The thin outer shell we live on, 5 to 70 kilometres thick. The oceans cover about 70 per cent of it.' });
  const g = G.blob(R, { seed: 2, amp: 0.004, freq: 2, ws: 64, hs: 40 });
  G.paint(g, (x, y, z) => {
    const lat = y / R;
    const n = nz(x * 0.45, y * 0.45, z * 0.45) + 0.45 * nz(x * 1.1, y * 1.1, z * 1.1);
    if (Math.abs(lat) > 0.88) return [0.94, 0.97, 1];
    return n > 0.15 ? mix([0.28, 0.5, 0.22], [0.58, 0.48, 0.28], n * 1.2) : mix([0.05, 0.22, 0.55], [0.1, 0.4, 0.7], 0.5 + n);
  });
  b.add(crust, g, b.std('#ffffff', { rough: 0.5, coat: 0.5, double: true, name: 'crust' }));
  const mantle = b.part('mantle', spin, { label: 'Mantle', info: 'About 2,900 kilometres of hot rock that flows very slowly. It moves the plates above it.' });
  b.add(mantle, G.sphere(R * 0.9, 40, 28), b.std('#e0702a', { rough: 0.6, double: true, name: 'mantle' }));
  const oc = b.part('outer_core', spin, { label: 'Outer core', info: 'A sea of liquid iron and nickel about 2,200 kilometres deep. Its swirling makes the Earth\'s magnetic field.' });
  b.add(oc, G.sphere(R * 0.55, 36, 24), b.std('#ffb02a', { emissive: '#d86a10', rough: 0.5, double: true, name: 'outer_core' }));
  const ic = b.part('inner_core', spin, { label: 'Inner core', info: 'A solid ball of iron about as hot as the surface of the Sun. The great pressure keeps it solid.' });
  b.add(ic, G.sphere(R * 0.19, 24, 16), b.std('#ffe9a0', { emissive: '#ffd070', rough: 0.4, name: 'inner_core' }));
  const air = b.part('atmosphere', tilt, { label: 'Atmosphere', info: 'A blanket of air held by gravity. Most of it is within 16 kilometres of the ground.' });
  b.add(air, G.sphere(R * 1.05, 36, 24), b.std('#8fc8ff', { alpha: 0.18, rough: 0.1, double: true, name: 'air' }));
  const axisPv = b.moving('axis', tilt, { at: [0, 0, 0], label: 'Axis', info: 'The line the Earth spins on, tilted 23.5 degrees. The tilt makes the seasons.' });
  b.add(axisPv.part, G.cyl(0.08, 0.08, R * 2.7, 8), b.std('#f2cf2e', { emissive: '#d6a010', name: 'axis' }));
  b.place(axisPv.pivot, { p: [0, 0, 0], s: 0.001 });
  b.clip('spin', [{ node: spin, rotate: [[0, [0, 0, 0]], [3, [0, Math.PI * 2 / 3, 0]], [6, [0, Math.PI * 4 / 3, 0]], [9, [0, Math.PI * 2, 0]]] }]);
  b.clip('show_axis', [{ node: axisPv.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

const shell = ['part_crust', 'part_mantle', 'part_outer_core'];
export const actions = [
  { id: 'spin', label: 'Spin', description: 'The globe turns once, west to east, the way the Earth does every day.', parts: ['part_crust'], durationSec: 2, loop: true, reversible: true },
  { id: 'cutaway', label: 'Open the Earth', description: 'Slices the crust, mantle and outer core to show the inner core at the centre.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'show_axis', label: 'Show axis', description: 'A rod through the poles shows the axis, tilted 23.5 degrees from upright.', parts: ['part_axis'], durationSec: 0.8, loop: true, reversible: true, params: { clipLoop: false } },
];
