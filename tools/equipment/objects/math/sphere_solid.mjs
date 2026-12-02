// Sphere in two hemispheres, one unit is a centimetre.
export const meta = { grade: '6-8', unit: 0.01, description: 'A sphere made of two hemispheres. Split it to see the great circle, the biggest circle you can cut from a sphere, and its centre.' };

const R = 5;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const up = b.moving('upper_hemisphere', root, { at: [0, R, 0], label: 'Upper hemisphere', info: 'Half a sphere. Its curved surface has half the sphere\'s area, 2 times pi times the radius squared.' });
  b.add(up.part, G.at(G.hemi(R, 48, 24), { p: [0, R, 0] }), b.std('#3b73d1', { rough: 0.25, coat: 0.8, name: 'upper' }));
  const low = b.moving('lower_hemisphere', root, { at: [0, R, 0], label: 'Lower hemisphere', info: 'The other half.' });
  b.add(low.part, G.at(G.hemi(R, 48, 24), { p: [0, R, 0], r: [Math.PI, 0, 0] }), b.std('#d6453d', { rough: 0.25, coat: 0.8, name: 'lower' }));
  const gc = b.part('great_circle', root, { label: 'Great circle', info: 'The circle where the two halves meet. It has the same radius as the sphere, and every great circle splits the sphere in two equal halves.' });
  b.add(gc, G.torus(R, 0.08, 6, 64), b.std('#f2cf2e', { rough: 0.4, name: 'ring' }), { p: [0, R, 0], r: [Math.PI / 2, 0, 0] });
  const ctr = b.part('centre', root, { label: 'Centre', info: 'The point every point of the surface is the same distance from. That distance is the radius.' });
  b.add(ctr, G.sphere(0.25, 12, 8), 'white', { p: [0, R, 0] });
  b.clip('split', [{ node: up.pivot, move: [[0, [0, 0, 0]], [1.2, [0, 3, 0]]] }, { node: low.pivot, move: [[0, [0, 0, 0]], [1.2, [0, -0.0, 0]]] }]);
}

export const actions = [{ id: 'split', label: 'Split', description: 'The upper half lifts away and shows the circle where the halves meet, and the centre.', parts: ['part_upper_hemisphere', 'part_lower_hemisphere', 'part_great_circle'], durationSec: 1.2, loop: false, reversible: true }];
