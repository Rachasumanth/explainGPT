import { branchTree, displayStand, mix } from '../../anatomy.mjs';
import { noise3 } from '../../kit.mjs';

// The liver seen from the front, one unit is a centimetre, true size for an adult (about 26 cm wide, 16 cm tall, 8 cm thick).
// Its two big lobes, the gallbladder under it, and inside, the four sets of tubes: portal vein, hepatic artery, bile ducts and
// hepatic veins. Each tree is drawn with 4 levels of branches, a real liver has many more.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'The liver, the body\'s largest organ inside, with its right and left lobes, the gallbladder and the bile ducts, and inside the branching portal vein, artery, bile ducts and hepatic veins. Cut it open, squeeze the gallbladder, light up the blood that comes from the gut.',
};

const CY = 20;

export async function build(b) {
  const { G } = b;
  const nz = noise3(53);
  displayStand(b, { radius: 17, top: 6, z: -4, label: 'Stand', info: 'A base and a post behind the liver that hold it at the height it has in the body.' });
  const L = b.group('pivot_liver', b.root, { p: [0, CY, 0] });

  const lobe = (id, label, info, seed, squash, p, r = [0, 0, 0]) => {
    const part = b.part(id, L, { label, info });
    const g = G.blob(1, { seed, amp: 0.08, freq: 1.4, ws: 36, hs: 24, squash });
    G.paint(g, (x, y, z) => mix([0.4, 0.13, 0.1], [0.52, 0.19, 0.14], 0.5 + nz(x * 0.2, y * 0.2, z * 0.2) * 0.6 + (y / squash[1]) * 0.15));
    b.add(part, g, b.std('#ffffff', { rough: 0.5, coat: 0.25, double: true, name: id }), { p, r });
    return part;
  };
  lobe('right_lobe', 'Right lobe', 'The big lobe on the right side of the body, under the ribs, about six times the size of the left. It does most of the work of the liver. It lies against the diaphragm above and the right kidney and bowel below.', 4, [11.5, 5.2, 7.4], [5.8, 0.4, 0], [0, 0, -0.06]);
  lobe('left_lobe', 'Left lobe', 'The smaller, flatter lobe that reaches across the body over the stomach. It is divided from the right lobe at the front by the falciform ligament, but inside the two sides are one organ with one blood supply each.', 7, [8, 3.9, 5.4], [-8.4, 2.0, 0.6], [0, 0, 0.12]);
  lobe('caudate_lobe', 'Caudate lobe', 'A small lobe at the back, between the big vein (the inferior vena cava) and the portal vein, whose name means tailed. It has its own blood supply and drains straight to the vena cava.', 9, [2.4, 3.2, 2.4], [0.4, 1.0, -5.2]);

  const fl = b.part('falciform_ligament', L, { label: 'Falciform ligament', info: 'A sickle-shaped sheet of thin tissue that fixes the liver to the front wall of the belly and to the diaphragm. At the front it marks the line between the right and left lobe. Its lower edge holds the remains of the umbilical vein of the unborn baby.' });
  b.add(fl, G.rbox(0.35, 7.4, 6.2, 0.15), b.std('#e8c8b0', { rough: 0.6, name: 'ligament' }), { p: [-1.0, 3.2, 1.0], r: [0, 0, 0.1] });

  const gb = b.part('gallbladder', L, { label: 'Gallbladder', info: 'A green, pear-shaped sac about 8 cm long under the right lobe. It stores bile made by the liver and makes it stronger by taking out water. After a meal that has fat in it the gallbladder squeezes and releases bile through its duct into the gut. Gallstones form here when bile is out of balance.' });
  b.add(gb, G.sweep([[7.2, -5.2, 1.8], [6.9, -8.6, 2.8], [6.2, -12.4, 3.2]], (t) => 1.1 + 1.4 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85) + 0.2, { seg: 14, radial: 14 }), b.std('#3f8a58', { rough: 0.5, coat: 0.25, name: 'gallbladder' }));

  const bd = b.part('bile_ducts', L, { label: 'Bile ducts', info: 'Tubes that carry bile. Tiny ones in the liver join into the left and right hepatic ducts, which meet and become the common hepatic duct. It is joined by the cystic duct from the gallbladder and becomes the common bile duct, which ends at the duodenum.' });
  b.add(bd, G.merge(branchTree(G, { from: [0.6, -1.4, 0.4], dir: [1, 0.4, 0.1], len: 4.6, r: 0.38, depth: 3, spread: 0.75, shrink: 0.8, thin: 0.72, seed: 21, radial: 6, seg: 5, minR: 0.1 }).concat(branchTree(G, { from: [0.6, -1.4, 0.4], dir: [-1, 0.5, 0.1], len: 4.2, r: 0.36, depth: 3, spread: 0.75, shrink: 0.8, thin: 0.72, seed: 22, radial: 6, seg: 5, minR: 0.1 }))), b.std('#9ab838', { rough: 0.5, name: 'bile_duct' }));
  b.add(bd, G.sweep([[0.6, -1.4, 0.4], [1.8, -3.8, 0.6], [2.4, -7.4, 0.2], [2.8, -11.0, -0.6]], 0.45, { seg: 14, radial: 8 }), b.std('#9ab838', { rough: 0.5, name: 'bile_duct' }));
  b.add(bd, G.sweep([[6.4, -11.6, 3.0], [4.2, -9.2, 1.6], [2.0, -6.0, 0.4]], 0.32, { seg: 8, radial: 8 }), b.std('#9ab838', { rough: 0.5, name: 'bile_duct' }));
  b.add(bd, G.sweep([[2.8, -11, -0.6], [3.6, -13.6, -1.2], [6, -15.4, -1.2]], 1.0, { seg: 8, radial: 10 }), b.std('#e08a8e', { rough: 0.5, coat: 0.3, name: 'duodenum' }));

  const pv = b.part('portal_vein', L, { label: 'Hepatic portal vein', info: 'The big vein that brings blood loaded with digested food from the stomach and intestines, the spleen and the pancreas. About three quarters of the blood supply of the liver comes this way. The liver stores, changes or removes what is in it before the blood goes on round the body. It carries little oxygen.' });
  b.add(pv, G.sweep([[0.2, -13, -3.6], [0.5, -7, -2.8], [0.5, -2.2, -1.4]], 0.9, { seg: 12, radial: 12 }), b.std('#2e48a0', { rough: 0.5, coat: 0.25, name: 'portal_vein' }));
  const pvTree = [...branchTree(G, { from: [0.5, -2.2, -1.4], dir: [1, 0.35, 0.05], len: 5.2, r: 0.8, depth: 3, spread: 0.7, shrink: 0.78, thin: 0.7, seed: 31, radial: 7, seg: 5, minR: 0.14 }), ...branchTree(G, { from: [0.5, -2.2, -1.4], dir: [-1, 0.4, 0.1], len: 4.6, r: 0.7, depth: 3, spread: 0.7, shrink: 0.78, thin: 0.7, seed: 32, radial: 7, seg: 5, minR: 0.14 })];
  b.add(pv, G.merge(pvTree), b.std('#2e48a0', { rough: 0.5, coat: 0.25, name: 'portal_vein' }));

  const ha = b.part('hepatic_artery', L, { label: 'Hepatic artery', info: 'Brings the other quarter of the blood supply, rich in oxygen, direct from the aorta. The liver is so busy that it needs this oxygen to work. It runs next to the portal vein and the bile duct, and its branches go to the same places.' });
  b.add(ha, G.sweep([[-1.4, -13, -2.6], [-0.6, -7, -2.0], [0.2, -2.4, -0.8]], 0.38, { seg: 12, radial: 8 }), b.std('#c42030', { rough: 0.5, coat: 0.25, name: 'artery' }));
  b.add(ha, G.merge(branchTree(G, { from: [0.2, -2.4, -0.8], dir: [1, 0.3, 0.2], len: 5.6, r: 0.34, depth: 3, spread: 0.75, shrink: 0.78, thin: 0.7, seed: 41, radial: 6, seg: 5, minR: 0.09 }).concat(branchTree(G, { from: [0.2, -2.4, -0.8], dir: [-1, 0.4, 0.2], len: 4.8, r: 0.3, depth: 3, spread: 0.75, shrink: 0.78, thin: 0.7, seed: 42, radial: 6, seg: 5, minR: 0.09 }))), b.std('#c42030', { rough: 0.5, coat: 0.25, name: 'artery' }));

  const hv = b.part('hepatic_veins', L, { label: 'Hepatic veins and vena cava', info: 'Veins that collect the blood after the liver has treated it and take it up into the inferior vena cava, the biggest vein of the body, and so to the heart. They branch from the top back of the liver. The blood that leaves has less sugar and fewer poisons, and plenty of new proteins.' });
  b.add(hv, G.sweep([[1.8, 7.6, -5.6], [1.8, 1.0, -5.8], [1.8, -7.0, -5.0]], 1.4, { seg: 12, radial: 14 }), b.std('#5a74d0', { rough: 0.5, coat: 0.25, name: 'hepatic_vein' }));
  b.add(hv, G.merge(branchTree(G, { from: [1.8, 3.4, -5.4], dir: [1, -0.2, 0.7], len: 5.6, r: 0.6, depth: 3, spread: 0.7, shrink: 0.78, thin: 0.7, seed: 51, radial: 7, seg: 5, minR: 0.12 }).concat(branchTree(G, { from: [1.8, 3.4, -5.4], dir: [-1, -0.1, 0.7], len: 5.0, r: 0.55, depth: 3, spread: 0.7, shrink: 0.78, thin: 0.7, seed: 52, radial: 7, seg: 5, minR: 0.12 }))), b.std('#5a74d0', { rough: 0.5, coat: 0.25, name: 'hepatic_vein' }));

}

const shell = ['part_right_lobe', 'part_left_lobe', 'part_caudate_lobe', 'part_falciform_ligament'];
export const actions = [
  { id: 'cutaway', label: 'Cut the liver open', description: 'Slices the lobes in half from front to back to show the branching blood vessels and bile ducts inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'bile', label: 'Bile flows', description: 'The bile ducts and the gallbladder glow in turn, to show the path of bile from the liver cells through the ducts to the gut.', parts: ['part_bile_ducts', 'part_gallbladder'], durationSec: 2.4, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_bile_ducts' }] },
  { id: 'gut_blood', label: 'Blood from the gut', description: 'The portal vein glows to show food-rich blood from the gut coming into the liver to be checked and processed.', parts: ['part_portal_vein', 'part_hepatic_artery'], durationSec: 2.4, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_portal_vein' }] },
];
