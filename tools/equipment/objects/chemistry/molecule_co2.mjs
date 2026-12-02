import { moleculeObject } from '../../chem.mjs';

// Carbon dioxide, CO2: a straight molecule with a double bond at each end.
export const { meta, build, actions } = moleculeObject({
  grade: '6-8',
  description: 'A carbon dioxide molecule: a carbon atom in the middle joined by double bonds to an oxygen on each side, in a straight line. It is the gas we breathe out and the one plants take in.',
  atoms: [['O', -1.16, 0, 0], ['C', 0, 0, 0], ['O', 1.16, 0, 0]],
  bonds: [[0, 1, 2], [1, 2, 2]],
  infos: { C: 'Carbon in the middle shares two electrons with each oxygen, a double bond on each side. With no lone pairs it has no reason to bend, so the molecule is straight.', O: 'Each oxygen pulls the shared electrons towards itself. The two pulls cancel because they point opposite ways, so the molecule as a whole is not polar.' },
  vibrateParts: ['part_oxygen_1', 'part_oxygen_2', 'part_carbon'],
});
