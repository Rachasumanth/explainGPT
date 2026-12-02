// Cylinder in three parts, one unit is a centimetre.
export const meta = { grade: '6-8', unit: 0.01, description: 'A cylinder with a circular lid, a circular base and a curved side. Lift the lid to see that the curved side is a rectangle when it is rolled out.' };

const R = 4;
const H = 10;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const side = b.part('curved_side', root, { label: 'Curved side', info: 'One curved face. Rolled flat it is a rectangle as tall as the cylinder and as wide as the distance round the circle, 2 times pi times the radius.' });
  b.add(side, G.profile([[R, 0], [R, H]], { seg: 48 }), b.std('#3b73d1', { rough: 0.3, coat: 0.6, double: true, name: 'side' }));
  const base = b.part('base', root, { label: 'Base', info: 'A circle of area pi times the radius squared.' });
  b.add(base, G.rcyl(R, 0.4, 0.08, 48), b.std('#d6453d', { rough: 0.3, coat: 0.6, name: 'base' }), { p: [0, 0.2, 0] });
  const lid = b.moving('lid', root, { at: [R, H, 0], label: 'Lid', info: 'The top circle, the same size as the base.' });
  b.add(lid.part, G.rcyl(R, 0.4, 0.08, 48), b.std('#f2cf2e', { rough: 0.3, coat: 0.6, name: 'lid' }), { p: [0, H - 0.2, 0] });
  const rad = b.part('radius_marker', root, { label: 'Radius and height', info: 'The two measurements that decide the volume: pi times the radius squared times the height.' });
  b.add(rad, G.cyl(0.08, 0.08, R, 8), 'white', { p: [R / 2, 0.45, 0], r: [0, 0, Math.PI / 2] });
  b.add(rad, G.cyl(0.08, 0.08, H, 8), 'white', { p: [0, H / 2, 0] });
  b.clip('lift_lid', [{ node: lid.pivot, move: [[0, [0, 0, 0]], [1.2, [0, 6, 0]]], rotate: [[0, [0, 0, 0]], [1.2, [0, 0, 0.9]]] }]);
}

export const actions = [{ id: 'lift_lid', label: 'Lift the lid', description: 'The lid lifts off and tips aside, so the inside of the cylinder shows.', parts: ['part_lid', 'part_curved_side'], durationSec: 1.2, loop: false, reversible: true }];
