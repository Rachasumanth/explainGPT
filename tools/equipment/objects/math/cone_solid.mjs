// Cone with its height, radius and slant height marked, one unit is a centimetre.
export const meta = { grade: '6-8', unit: 0.01, description: 'A cone with its base, curved surface and the three lines that matter: the height, the radius and the slant height. Show them to see the right triangle inside the cone.' };

const R = 5;
const H = 10;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const surface = b.part('curved_surface', root, { label: 'Curved surface', info: 'Cut and rolled out flat it is a sector of a circle whose radius is the slant height.' });
  b.add(surface, G.profile([[R, 0.4], [0, H]], { seg: 48 }), b.std('#46a85a', { rough: 0.3, coat: 0.6, double: true, name: 'cone' }));
  const base = b.part('base', root, { label: 'Base', info: 'A circle of radius 5 centimetres.' });
  b.add(base, G.rcyl(R, 0.4, 0.08, 48), b.std('#d6453d', { rough: 0.3, coat: 0.6, name: 'base' }), { p: [0, 0.2, 0] });
  const piv = b.group('pivot_measures', root, { p: [0, 0.4, 0], s: [1, 0.001, 1] });
  const hm = b.part('height_marker', piv, { label: 'Height', info: 'The straight line from the tip down to the middle of the base, at right angles to it.' });
  b.add(hm, G.cyl(0.1, 0.1, H - 0.4, 8), b.std('#f2cf2e', { emissive: '#d6a010', name: 'height' }), { p: [0, (H - 0.4) / 2, 0] });
  const rm = b.part('radius_marker', piv, { label: 'Radius', info: 'From the middle of the base out to its edge.' });
  b.add(rm, G.cyl(0.1, 0.1, R, 8), b.std('#3b73d1', { emissive: '#2050b0', name: 'radius' }), { p: [R / 2, 0.1, 0], r: [0, 0, Math.PI / 2] });
  const sm = b.part('slant_marker', piv, { label: 'Slant height', info: 'The distance down the surface from the tip to the edge of the base. It is the long side of the right triangle, so it is the square root of the radius squared plus the height squared.' });
  const sl = Math.hypot(R, H - 0.4);
  b.add(sm, G.cyl(0.1, 0.1, sl, 8), b.std('#d6232b', { emissive: '#a01018', name: 'slant' }), { p: [R / 2, (H - 0.4) / 2, 0], r: [0, 0, Math.atan2(R, H - 0.4)] });
  b.clip('show_measures', [{ node: piv, scale: [[0, [1, 0.001, 1]], [1.0, [1, 1, 1]]] }]);
}

export const actions = [{ id: 'show_measures', label: 'Show the measures', description: 'Three coloured lines grow out of the base: the height, the radius and the slant height.', parts: ['part_height_marker', 'part_radius_marker', 'part_slant_marker'], durationSec: 1, loop: true, reversible: true, params: { clipLoop: false } }];
