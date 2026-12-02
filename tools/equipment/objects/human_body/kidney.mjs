import { between } from '../../bones.mjs';
import { noise3 } from '../../kit.mjs';
import { displayStand, mix, smoothstep as sm } from '../../anatomy.mjs';

// A kidney in front view, one unit is a centimetre (a real kidney is about 11 cm long). The notch, the hilum, faces
// right, where the artery, the vein and the ureter attach. A magnified nephron stands next to it.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A kidney with its outer cortex, the cone-shaped pyramids of the medulla, the collecting cups and pelvis, the artery, vein and ureter, the adrenal gland on top and an enlarged nephron. Cut it open, follow the blood and the urine, and see how a filter works.',
};

const KY = 13;
const RC = [1.1, KY, 0];

export async function build(b) {
  const { G } = b;
  const nz = noise3(41);
  const root = b.root;

  displayStand(b, { radius: 17, top: 3, x: -3, z: -5 });

  // Cortex: bean shape, the dent is displacement at the +x side.
  const shape = G.displace(G.sphere(1, 40, 28), (x, y, z) => -0.5 * Math.exp(-((y / 0.34) ** 2)) * sm(0.15, 0.95, x) + nz(x * 2, y * 2, z * 2) * 0.012);
  G.paint(shape, (x, y, z) => mix([0.6, 0.2, 0.17], [0.47, 0.13, 0.12], Math.max(0, nz(x * 3 + 5, y * 3, z * 3)) * 0.8));
  const cortex = b.part('cortex', root, { label: 'Renal cortex', info: 'The outer layer of the kidney, about one centimetre thick. It holds about a million filters, the glomeruli, which clean the blood.' });
  b.add(cortex, G.at(shape, { s: [3.2, 5.6, 2.4] }), b.std('#ffffff', { rough: 0.45, coat: 0.25, double: true, name: 'kidney' }), { p: [0, KY, 0] });
  b.add(cortex, G.at(G.sphere(1, 24, 16), { s: [2.8, 5.1, 2.0] }), b.std('#9a3a30', { rough: 0.6, double: true, name: 'cortex_inner' }), { p: [-0.1, KY, 0] });

  // Medulla: cones with their tips towards the middle, each ending in a small collecting cup.
  const med = b.part('medulla', root, { label: 'Medulla pyramids', info: 'About eight cone-shaped pyramids made of tiny tubes that collect the filtered liquid. The tubes take back water and salts the body needs and leave the rest, which becomes urine.' });
  const pyr = [];
  const cups = [];
  for (let i = 0; i < 9; i++) {
    const a = 0.55 + (i / 8) * (Math.PI * 2 - 1.1);
    const z0 = i % 3 === 0 ? 0 : i % 3 === 1 ? 0.7 : -0.7;
    const dir = [Math.cos(a), Math.sin(a), 0];
    const tip = [RC[0] + dir[0] * 1.0, RC[1] + dir[1] * 1.4, z0];
    const R = 1 / Math.sqrt((Math.cos(a) / 2.6) ** 2 + (Math.sin(a) / 4.6) ** 2);
    const base = [RC[0] + dir[0] * R * 0.85, RC[1] + dir[1] * R * 0.85, z0 * 1.2];
    const len = Math.hypot(base[0] - tip[0], base[1] - tip[1], base[2] - tip[2]);
    pyr.push(between(G, G.at(G.cone(0.95, len, 10), { p: [0, len / 2, 0] }), base, tip));
    cups.push(G.at(G.sphere(0.34, 8, 6), { p: tip }));
  }
  b.add(med, G.merge(pyr), b.std('#b7503f', { rough: 0.5, coat: 0.2, double: true, name: 'pyramid' }));

  const pelvis = b.part('renal_pelvis', root, { label: 'Renal pelvis and cups', info: 'A funnel in the middle of the kidney. Each pyramid drips urine into a small cup, the cups join into larger ones, and these empty into the pelvis, which leads to the ureter.' });
  const yel = b.std('#e8c658', { rough: 0.5, coat: 0.25, name: 'pelvis' });
  b.add(pelvis, G.merge(cups), yel);
  b.add(pelvis, G.sweep([[3.4, KY - 0.5, 0], [2.2, KY - 0.2, 0], [1.1, KY, 0]], (t) => 0.7 - 0.25 * t, { seg: 8, radial: 10 }), yel);
  for (const [dx, dy] of [[0.1, 2.3], [0.3, -2.3], [0.2, 0]]) b.add(pelvis, G.sweep([[1.3, KY, 0], [1.1 + dx, KY + dy * 0.5, 0], [1.0 + dx, KY + dy * 0.95, 0]], 0.38, { seg: 6, radial: 8 }), yel);

  // Plumbing
  const art = b.std('#c4302f', { rough: 0.5, coat: 0.25, name: 'artery' });
  const vein = b.std('#4a5fc0', { rough: 0.5, coat: 0.25, name: 'vein' });
  const ra = b.part('renal_artery', root, { label: 'Renal artery', info: 'Brings blood from the aorta to the kidney. The kidneys get about a fifth of the blood the heart pumps, and filter all of it about every five minutes.' });
  b.add(ra, G.sweep([[8.4, KY + 7, -1.2], [8.4, KY + 1, -1.2], [8.4, KY - 5, -1.2]], 1.0, { seg: 8, radial: 14 }), art);
  b.add(ra, G.sweep([[8.2, KY + 0.6, -1.0], [6.2, KY + 0.9, -0.6], [3.4, KY + 0.6, -0.3]], (t) => 0.7 - 0.2 * t, { seg: 10, radial: 12 }), art);
  const rv = b.part('renal_vein', root, { label: 'Renal vein', info: 'Carries the cleaned blood away to the big vein, the vena cava, and back towards the heart.' });
  b.add(rv, G.sweep([[10.6, KY + 7, 0.8], [10.6, KY + 1, 0.8], [10.6, KY - 5, 0.8]], 1.25, { seg: 8, radial: 14 }), vein);
  b.add(rv, G.sweep([[10.4, KY - 0.3, 0.7], [7, KY - 0.5, 0.9], [3.4, KY - 0.8, 0.5]], (t) => 0.85 - 0.2 * t, { seg: 10, radial: 12 }), vein);
  const ur = b.part('ureter', root, { label: 'Ureter', info: 'A thin muscular tube about 25 cm long that carries urine from the kidney to the bladder. Waves of squeezing push the urine down.' });
  b.add(ur, G.sweep([[3.4, KY - 1.3, 0.2], [4.6, KY - 3.5, 0.3], [4.1, KY - 8.4, 0.2], [3.4, 2.2, 0.2]], 0.42, { seg: 16, radial: 10 }), b.std('#e3d58a', { rough: 0.5, coat: 0.3, name: 'ureter' }));
  const adr = b.part('adrenal_gland', root, { label: 'Adrenal gland', info: 'A small gland like a cap on top of each kidney. It makes hormones such as adrenaline that get the body ready for action.' });
  b.add(adr, G.at(G.blob(1, { seed: 3, amp: 0.1, ws: 16, hs: 10, squash: [2.5, 0.9, 1.5] }), { p: [-0.4, KY + 5.9, -0.3], r: [0, 0.4, -0.2] }), b.std('#e5b13d', { rough: 0.5, coat: 0.3, name: 'adrenal' }));

  // Nephron, about 100 times life size, at the front right.
  const NX = 16;
  const NY = 11;
  const NZ = 5;
  const neph = b.part('nephron', root, { label: 'Nephron', info: 'One of about a million tiny filters in each kidney. Blood is squeezed through a tuft of capillaries, the glomerulus. The liquid that leaks out passes along a long tube that takes back what the body needs and keeps the waste.' });
  b.add(neph, G.sphere(1.7, 20, 14), b.std('#eec8c0', { alpha: 0.38, rough: 0.15, coat: 0.5, double: true, name: 'bowman' }), { p: [NX, NY + 5, NZ] });
  const tuft = [];
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05;
    tuft.push(G.sweep([[NX + Math.cos(a) * 0.3, NY + 5 + Math.sin(a) * 0.3, NZ + 0.2], [NX + Math.cos(a + 1.2) * 1.0, NY + 5 + Math.sin(a * 2) * 0.9, NZ + Math.sin(a) * 0.9], [NX + Math.cos(a + 2.4) * 0.5, NY + 5 + Math.cos(a) * 0.7, NZ - 0.4]], 0.2, { seg: 8, radial: 6 }));
  }
  b.add(neph, G.merge(tuft), b.std('#c2282c', { rough: 0.5, name: 'glomerulus' }));
  const tube = (pts, r, color) => b.add(neph, G.sweep(pts.map(([x, y, z]) => [NX + x, NY + y, NZ + z]), r, { seg: 40, radial: 8 }), b.std(color, { rough: 0.45, coat: 0.3, name: 'tubule' }));
  tube([[0, 3.3, 0], [1.4, 2.6, 0.2], [0.4, 1.8, -0.2], [1.6, 1.2, 0.2], [0.6, 0.4, 0], [1.2, -0.4, 0]], 0.28, '#e9a850');
  tube([[1.2, -0.4, 0], [1.4, -3.0, 0], [2.6, -3.4, 0], [2.6, -0.8, 0]], 0.22, '#7fbf6a');
  tube([[2.6, -0.8, 0], [3.4, 0.4, 0.2], [2.8, 1.4, -0.1], [3.8, 2.4, 0.1]], 0.28, '#d9667a');
  tube([[3.8, 2.4, 0.1], [4.6, 0, 0], [4.7, -4, 0]], 0.36, '#e3d58a');

  // ---- animations: a squeeze along the ureter would need many parts, so only the nephron filter pulses
}

const cm = (pts) => pts.map(([x, y, z]) => [x * 0.01, y * 0.01, z * 0.01]);
const BLOOD = cm([[8.4, KY + 7, -1.2], [8.4, KY + 1.2, -1.2], [6.2, KY + 0.9, -0.6], [3.4, KY + 0.6, -0.3], [1.2, KY + 0.4, 0], [-0.8, KY + 1.6, 0.4], [0.4, KY - 1.4, 0.6], [3.4, KY - 0.8, 0.5], [7, KY - 0.5, 0.9], [10.6, KY - 0.3, 0.8], [10.6, KY - 5, 0.8]]);
const URINE = cm([[1.1, KY, 0], [2.2, KY - 0.2, 0], [3.4, KY - 1.1, 0.2], [4.6, KY - 3.5, 0.3], [4.1, KY - 8.4, 0.2], [3.4, 2.2, 0.2]]);
const shell = ['part_cortex'];

export const actions = [
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the front of the kidney to show the pyramids of the medulla, the collecting cups and the pelvis.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'blood_flow', label: 'Blood flow', description: 'Dots follow the blood down the aorta, into the kidney through the renal artery, and out through the renal vein.', parts: ['part_renal_artery', 'part_renal_vein'], durationSec: 2.5, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_renal_artery', params: { path: BLOOD, speed: 0.14 } }] },
  { id: 'urine_flow', label: 'Urine flow', description: 'Dots run from the cups through the pelvis and down the ureter, the route urine takes to the bladder.', parts: ['part_renal_pelvis', 'part_ureter'], durationSec: 2.5, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_ureter', params: { path: URINE, speed: 0.1 } }] },
  { id: 'filter', label: 'Filter', description: 'The nephron glows while it filters: blood is squeezed through the tuft, and the tube takes back what the body needs.', parts: ['part_nephron'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_nephron' }] },
];
