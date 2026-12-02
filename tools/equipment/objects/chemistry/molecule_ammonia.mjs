import { moleculeObject } from '../../chem.mjs';

// Ammonia, NH3: a pyramid with the nitrogen at the top and the hydrogens spread round the base.
const a = (i) => (i * 2 * Math.PI) / 3;
export const { meta, build, actions } = moleculeObject({
  grade: '9-12',
  description: 'An ammonia molecule: a nitrogen atom with three hydrogens in a shallow pyramid. The nitrogen has one pair of electrons left over on top, which makes ammonia a base.',
  atoms: [['N', 0, 0.38, 0], ...[0, 1, 2].map((i) => ['H', 0.94 * Math.cos(a(i)), 0, 0.94 * Math.sin(a(i))])],
  bonds: [[0, 1], [0, 2], [0, 3]],
  infos: { N: 'Nitrogen makes three bonds and keeps one pair of electrons to itself. That pair pushes the hydrogens down into a pyramid and can pick up a hydrogen ion, so ammonia is a base.', H: 'Each hydrogen shares an electron with the nitrogen.' },
});
