import { moleculeObject } from '../../chem.mjs';

// Glucose, C6H12O6, as a six-membered ring in the chair shape (beta-D-glucopyranose), in angstroms.
const RING = 1.45;
const atoms = [];
const bonds = [];
const at = (el, p) => { atoms.push([el, ...p]); return atoms.length - 1; };
const ring = [];
for (let k = 0; k < 6; k++) {
  const a = (k * Math.PI) / 3;
  ring.push(at(k === 0 ? 'O' : 'C', [Math.cos(a) * RING, k % 2 ? 0.25 : -0.25, Math.sin(a) * RING]));
}
const names = ['ring_oxygen', 'carbon_1', 'carbon_2', 'carbon_3', 'carbon_4', 'carbon_5'];
ring.forEach((i, k) => bonds.push([i, ring[(k + 1) % 6]]));
const out = (k, len, lift) => {
  const a = (k * Math.PI) / 3;
  const up = k % 2 ? 1 : -1;
  return [Math.cos(a) * (RING + len), (k % 2 ? 0.25 : -0.25) + up * lift, Math.sin(a) * (RING + len)];
};
const axial = (k) => { const a = (k * Math.PI) / 3; return [Math.cos(a) * RING, (k % 2 ? 0.25 : -0.25) + (k % 2 ? 1.09 : -1.09), Math.sin(a) * RING]; };
const labels = ['Ring oxygen', 'Carbon 1', 'Carbon 2', 'Carbon 3', 'Carbon 4', 'Carbon 5'];
const hLabels = [];
const hNames = [];
for (let k = 1; k <= 5; k++) {
  const h = at('H', axial(k));
  bonds.push([ring[k], h]);
  hNames.push(`hydrogen_c${k}`);
  hLabels.push(`Hydrogen on carbon ${k}`);
}
const oh = [];
for (let k = 1; k <= 4; k++) {
  const o = at('O', out(k, 1.2, -0.25 * (k % 2 ? 1 : -1) * -1));
  bonds.push([ring[k], o]);
  const a = (k * Math.PI) / 3;
  const h = at('H', [Math.cos(a) * (RING + 1.9), atoms[o][2] + (k % 2 ? 0.4 : -0.4) * 0 + (k % 2 ? 0.2 : -0.2), Math.sin(a) * (RING + 1.9)]);
  bonds.push([o, h]);
  oh.push([`oxygen_c${k}`, `Hydroxyl oxygen on carbon ${k}`, `hydrogen_o${k}`, `Hydroxyl hydrogen on carbon ${k}`]);
}
// the CH2OH group on carbon 5
const a5 = (5 * Math.PI) / 3;
const c6 = at('C', out(5, 1.3, 0.3));
bonds.push([ring[5], c6]);
const o6 = at('O', [atoms[c6][1] + Math.cos(a5) * 1.0, atoms[c6][2] + 0.7, atoms[c6][3] + Math.sin(a5) * 1.0]);
bonds.push([c6, o6]);
const h6o = at('H', [atoms[o6][1] + Math.cos(a5) * 0.7, atoms[o6][2] + 0.5, atoms[o6][3] + Math.sin(a5) * 0.7]);
bonds.push([o6, h6o]);
const h6a = at('H', [atoms[c6][1] + 0.2, atoms[c6][2] - 0.1, atoms[c6][3] + 1.0]);
const h6b = at('H', [atoms[c6][1] + 0.2, atoms[c6][2] - 0.1, atoms[c6][3] - 1.0]);
bonds.push([c6, h6a], [c6, h6b]);

const nm = new Array(atoms.length).fill(null);
const lb = new Array(atoms.length).fill(null);
ring.forEach((i, k) => { nm[i] = names[k]; lb[i] = labels[k]; });
hNames.forEach((n, k) => { nm[ring.length + k] = n; lb[ring.length + k] = hLabels[k]; });
oh.forEach(([on, ol, hn, hl], k) => { const o = ring.length + 5 + k * 2; nm[o] = on; lb[o] = ol; nm[o + 1] = hn; lb[o + 1] = hl; });
nm[c6] = 'carbon_6'; lb[c6] = 'Carbon 6';
nm[o6] = 'oxygen_c6'; lb[o6] = 'Oxygen of carbon 6';
nm[h6o] = 'hydrogen_o6'; lb[h6o] = 'Hydroxyl hydrogen on carbon 6';
nm[h6a] = 'hydrogen_c6a'; lb[h6a] = 'Hydrogen on carbon 6, first';
nm[h6b] = 'hydrogen_c6b'; lb[h6b] = 'Hydrogen on carbon 6, second';

export const { meta, build, actions } = moleculeObject({
  grade: '9-12',
  description: 'A glucose molecule: a ring of five carbons and one oxygen with a hydroxyl group on each carbon and a CH2OH tail. Plants make it from carbon dioxide and water, and cells burn it for energy. Make it vibrate or wrap it in its electron cloud.',
  atoms,
  bonds,
  names: nm,
  labels: lb,
  infos: { C: 'A carbon atom of the ring or the tail. Glucose has six, one more than the ring has places for, so the sixth sits in a tail.', O: 'An oxygen. One closes the ring, the others are part of -OH groups that make glucose dissolve well in water.', H: 'A hydrogen atom.' },
  vibrateParts: ['part_bonds'],
});
