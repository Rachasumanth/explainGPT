import { moleculeObject } from '../../chem.mjs';

// Methane, CH4, in angstroms. Four hydrogens sit at the corners of a tetrahedron round the carbon, 109.5 degrees apart.
const k = 1.09 / Math.sqrt(3);
export const { meta, build, actions } = moleculeObject({
  grade: '6-8',
  description: 'A methane molecule: one carbon atom with four hydrogens at the corners of a tetrahedron. Natural gas is mostly methane. Make it vibrate or wrap it in its electron cloud.',
  atoms: [['C', 0, 0, 0], ['H', k, k, k], ['H', k, -k, -k], ['H', -k, k, -k], ['H', -k, -k, k]],
  bonds: [[0, 1], [0, 2], [0, 3], [0, 4]],
  infos: { C: 'Carbon makes four bonds, one to each hydrogen. The four bonds spread as far apart as they can, which gives the tetrahedron shape.', H: 'Each hydrogen shares its electron with the carbon.' },
});
