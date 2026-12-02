import { noise3 } from '../../kit.mjs';
import { mix, pivotAt } from '../../anatomy.mjs';

// A block of skin cut through, about 20 times life size, one unit is a centimetre. The structures lie on the cut face:
// a hair in its follicle with a gland and a tiny muscle, a coiled sweat gland with its duct, blood vessels and the
// endings that feel touch and pressure.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A cut block of skin with the epidermis, dermis and fat layer, a hair with its follicle, an oil gland and a hair muscle, a sweat gland and duct, blood vessels and touch nerve endings. Raise a goosebump, make it sweat and send a touch signal.',
};

const W = 20;
const D = 6;
const H0 = 0;
const FAT = [0, 5];
const DER = [5, 12.4];
const EPI = [12.4, 13.8];
const FACE = D / 2;

export async function build(b) {
  const { G } = b;
  const nz = noise3(23);
  const root = b.root;
  const slab = (y0, y1, name, label, info, color, paintFn) => {
    const part = b.part(name, root, { label, info });
    const geo = G.rbox(W, y1 - y0, D, 0.25, 2);
    if (paintFn) G.paint(geo, paintFn);
    b.add(part, geo, b.std(paintFn ? '#ffffff' : color, { rough: 0.6, coat: 0.2, name }), { p: [0, (y0 + y1) / 2, 0] });
    return part;
  };
  const fat = slab(FAT[0], FAT[1], 'hypodermis', 'Fat layer (hypodermis)', 'The deepest layer, made of fat cells. It insulates the body, cushions it against knocks and stores energy.', '#f1d27a', (x, y, z) => mix([0.95, 0.82, 0.45], [0.88, 0.7, 0.35], Math.max(0, nz(x * 1.2, y * 1.2, z * 1.2))));
  const fc = [];
  for (let i = 0; i < 26; i++) fc.push(G.at(G.sphere(0.65 + (i % 4) * 0.12, 10, 8), { p: [-9 + (i * 3.77) % 18, 0.9 + ((i * 1.9) % 3.2), FACE + 0.05], s: [1, 1, 0.35] }));
  b.add(fat, G.merge(fc), b.std('#f7de8c', { rough: 0.5, coat: 0.25, name: 'fat_cell' }));
  const der = slab(DER[0], DER[1], 'dermis', 'Dermis', 'The thick middle layer, about 90 percent of the skin. A mesh of collagen and elastic fibres makes it strong and stretchy, and it holds the hair roots, glands, nerves and blood vessels.', '#e8a090', (x, y, z) => mix([0.93, 0.62, 0.55], [0.85, 0.5, 0.45], 0.5 + 0.5 * nz(x * 3, y * 3, z * 3)));
  const epi = b.part('epidermis', root, { label: 'Epidermis', info: 'The thin outer layer, as thick as a sheet of paper. New cells form at the bottom, fill with a tough protein called keratin as they rise, and flake off from the top after about a month. Cells at the bottom also make the pigment melanin.' });
  b.add(epi, G.rbox(W, EPI[1] - EPI[0] - 0.5, D, 0.2, 2), b.std('#d9a58a', { rough: 0.55, coat: 0.2, name: 'epidermis' }), { p: [0, (EPI[0] + EPI[1] - 0.5) / 2 - 0.25 + 0.25, 0] });
  const top = G.rbox(W, 0.5, D, 0.18, 2);
  G.paint(top, (x, y, z) => mix([0.93, 0.8, 0.7], [0.86, 0.7, 0.6], 0.5 + 0.5 * Math.sin(x * 4 + nz(x, z, 0) * 3)));
  b.add(epi, top, b.std('#ffffff', { rough: 0.5, coat: 0.2, name: 'horny_layer' }), { p: [0, EPI[1] - 0.25, 0] });
  const ridges = [];
  for (let i = 0; i < 20; i++) ridges.push(G.at(G.rbox(0.45, 0.28, D - 0.4, 0.1, 1), { p: [-9.4 + i, EPI[1] + 0.05, 0] }));
  b.add(epi, G.merge(ridges), b.std('#e2b69d', { rough: 0.5, name: 'ridges' }));
  // Dermal papillae: bumps of dermis pushing up into the epidermis
  const pap = [];
  for (let i = 0; i < 9; i++) pap.push(G.at(G.sphere(0.55, 10, 8), { p: [-8 + i * 2, EPI[0] + 0.1, FACE - 0.1], s: [1, 1.3, 0.4] }));
  b.add(der, G.merge(pap), b.std('#e7998a', { rough: 0.6, name: 'papilla' }));

  const Z = FACE + 0.1;
  // Hair
  const HX = -4.2;
  const hairP = pivotAt(b, root, 'hair', [HX, 11.6, Z]);
  const hair = b.part('hair', hairP.inner, { label: 'Hair and follicle', info: 'A hair grows from a root in a pocket of skin, the follicle. The root is fed by blood and the part you see is dead keratin. Hair grows about a centimetre a month.' });
  b.add(hair, G.sweep([[HX, 5.6, Z], [HX - 0.1, 9, Z], [HX - 0.4, 12.4, Z], [HX - 1.2, 16, Z + 0.2], [HX - 2.6, 19.4, Z + 0.3]], (t) => 0.2 - 0.08 * t, { seg: 22, radial: 8 }), b.std('#3a2a20', { rough: 0.5, coat: 0.3, name: 'hair' }));
  b.add(hair, G.sweep([[HX, 5.9, Z], [HX - 0.05, 9, Z], [HX - 0.2, 12.3, Z]], 0.62, { seg: 10, radial: 12 }), b.std('#f2dccb', { alpha: 0.5, rough: 0.3, double: true, name: 'follicle' }));
  b.add(hair, G.at(G.sphere(0.95, 14, 10), { p: [HX, 5.5, Z], s: [1, 1.1, 0.7] }), b.std('#f4efe6', { rough: 0.5, coat: 0.3, name: 'bulb' }));
  b.add(hair, G.at(G.cone(0.38, 0.9, 10), { p: [HX, 4.8, Z], r: [Math.PI, 0, 0] }), b.std('#d8453d', { rough: 0.5, name: 'papilla_hair' }));

  const seb = b.part('sebaceous_gland', root, { label: 'Oil gland', info: 'A small gland next to the follicle that makes an oily liquid called sebum. It keeps the hair and skin soft and waterproof. When a gland blocks, you get a spot.' });
  for (const [dx, dy, r] of [[1.4, 0, 0.8], [1.9, 0.9, 0.7], [1.2, 1.1, 0.6]]) b.add(seb, G.at(G.blob(r, { seed: dx * 7, amp: 0.1, ws: 12, hs: 8 }), { p: [HX + dx, 9.6 + dy, Z], s: [1, 1, 0.6] }), b.std('#f3dc86', { rough: 0.5, coat: 0.25, name: 'gland' }));
  b.add(seb, G.sweep([[HX + 1.2, 10.4, Z], [HX + 0.7, 10.2, Z], [HX + 0.1, 10.2, Z]], 0.14, { seg: 5, radial: 6 }), b.std('#f3dc86', { rough: 0.5, name: 'duct' }));

  const apPivot = pivotAt(b, root, 'arrector', [HX + 3.5, 11.6, Z]);
  const arr = b.part('arrector_pili', apPivot.inner, { label: 'Hair muscle (arrector pili)', info: 'A tiny muscle from the follicle up to the surface. When you are cold or frightened it tightens, pulls the hair upright and makes a bump, a goosebump. Upright hairs trap a layer of warm air.' });
  b.add(arr, G.sweep([[HX + 3.5, 11.5, Z], [HX + 2.0, 9.6, Z], [HX + 0.2, 8.2, Z]], 0.22, { seg: 10, radial: 8 }), b.std('#b8333a', { rough: 0.5, coat: 0.2, name: 'muscle' }));

  // Sweat gland with a duct up to a pore
  const SX = 4.6;
  const sweat = b.part('sweat_gland', root, { label: 'Sweat gland', info: 'A coiled tube in the lower dermis that makes sweat, which is mostly water and a little salt. A duct carries it to a pore on the surface, and as it evaporates it cools you down. You have two to four million of them.' });
  const coil = Array.from({ length: 70 }, (_, i) => { const t = i / 69; const a = t * Math.PI * 10; return [SX + Math.cos(a) * (0.5 + 0.7 * Math.sin(t * Math.PI)), 5.6 + t * 2.4 + Math.sin(a) * 0.45, Z + Math.sin(a * 0.5) * 0.2]; });
  b.add(sweat, G.sweep(coil, 0.2, { seg: 90, radial: 6 }), b.std('#7bb5d6', { rough: 0.5, coat: 0.25, name: 'sweat' }));
  const duct = [[SX, 8.1, Z], [SX + 0.4, 9.2, Z], [SX - 0.3, 10.4, Z], [SX + 0.3, 11.6, Z], [SX - 0.2, 12.8, Z], [SX, 14.0, Z]];
  b.add(sweat, G.sweep(duct, 0.17, { seg: 24, radial: 6 }), b.std('#9ccbe6', { rough: 0.5, coat: 0.25, name: 'duct_blue' }));
  b.add(sweat, G.at(G.torus(0.34, 0.1, 6, 12), { p: [SX, 13.9, Z], r: [Math.PI / 2, 0, 0] }), b.std('#c88a6c', { rough: 0.5, name: 'pore' }));

  // Blood vessels: an artery and a vein along the bottom of the dermis, with loops up to the papillae
  const bv = b.part('blood_vessels', root, { label: 'Blood vessels', info: 'The dermis is full of vessels. They feed the hair roots and glands and take away heat. In the warmth they widen and the skin goes pink, in the cold they narrow and it goes pale.' });
  b.add(bv, G.sweep([[-9.6, 5.9, Z], [-3, 6.3, Z], [3, 5.9, Z], [9.6, 6.3, Z]], 0.34, { seg: 30, radial: 10 }), b.std('#c4302f', { rough: 0.5, coat: 0.25, name: 'artery' }));
  b.add(bv, G.sweep([[-9.6, 7.0, Z], [-3, 7.3, Z], [3, 7.0, Z], [9.6, 7.3, Z]], 0.42, { seg: 30, radial: 10 }), b.std('#4a5fc0', { rough: 0.5, coat: 0.25, name: 'vein' }));
  for (const x of [-7.5, -1.2, 1.6, 7.2]) {
    b.add(bv, G.sweep([[x, 6.4, Z], [x - 0.15, 9, Z], [x - 0.3, 11.8, Z], [x, 12.6, Z], [x + 0.3, 11.8, Z], [x + 0.2, 9, Z], [x + 0.35, 7.2, Z]], 0.14, { seg: 22, radial: 6 }), b.std('#d24a52', { rough: 0.5, name: 'capillary_loop' }));
  }

  // Nerve endings
  const nerves = b.part('nerve_endings', root, { label: 'Touch and pressure receptors', info: 'Nerve endings tell the brain what the skin feels. Small egg-shaped ones, Meissner corpuscles, just under the surface feel light touch, and large onion-like ones, Pacinian corpuscles, deep down feel pressure and vibration. Bare endings sense pain and temperature.' });
  const yel = b.std('#f0cf3a', { rough: 0.5, coat: 0.3, name: 'nerve' });
  b.add(nerves, G.at(G.blob(0.8, { seed: 4, amp: 0.05, ws: 14, hs: 10 }), { p: [1.0, 11.6, Z], s: [0.9, 1.5, 0.5] }), b.std('#f6e9a0', { rough: 0.5, coat: 0.25, name: 'meissner' }));
  for (let k = 0; k < 5; k++) b.add(nerves, G.at(G.torus(0.6, 0.04, 4, 14), { p: [1.0, 10.8 + k * 0.4, Z], s: [1, 1, 1], r: [0.2, 0, 0] }), yel);
  b.add(nerves, G.sweep([[1.0, 10.8, Z], [0.8, 8.4, Z], [-0.2, 4.2, Z], [-0.4, 1.0, Z]], 0.1, { seg: 14, radial: 6 }), yel);
  for (let k = 3; k >= 0; k--) b.add(nerves, G.at(G.blob(1.7 * (0.35 + k * 0.22), { seed: k, amp: 0.02, ws: 14, hs: 10 }), { p: [-6.8, 4.0, Z], s: [1, 1.5, 0.5] }), b.std(['#f4d98a', '#efe3bb', '#f6f0d6', '#fbf7e6'][k], { alpha: k ? 0.5 : 1, rough: 0.3, coat: 0.5, double: true, name: `pacinian_${k}` }));
  b.add(nerves, G.sweep([[-6.8, 2.8, Z], [-6.5, 1.5, Z], [-5.5, 0.4, Z]], 0.12, { seg: 8, radial: 6 }), yel);
  b.add(nerves, G.sweep([[-0.4, 1.0, Z], [-2.5, 0.7, Z], [-5.5, 0.4, Z], [-9.6, 0.5, Z]], 0.16, { seg: 14, radial: 6 }), yel);

  // ---- animations
  b.clip('goosebump', [
    { node: hairP.pivot, rotate: [[0, [0, 0, 0]], [0.6, [0, 0, -0.5]], [1.6, [0, 0, -0.5]]] },
    { node: apPivot.pivot, scale: [[0, [1, 1, 1]], [0.6, [0.7, 0.7, 1]], [1.6, [0.7, 0.7, 1]]] },
  ]);
}

const pathOf = (pts) => pts.map(([x, y, z]) => [x * 0.01, y * 0.01, (z + FACE) * 0.01]);
const SWEAT = pathOf([[4.6, 8.1, 0.1], [5, 9.2, 0.1], [4.3, 10.4, 0.1], [4.9, 11.6, 0.1], [4.4, 12.8, 0.1], [4.6, 14.2, 0.1], [4.6, 15.5, 0.1]]);
const TOUCH = pathOf([[1.0, 13.4, 0.1], [1.0, 10.8, 0.1], [0.8, 8.4, 0.1], [-0.2, 4.2, 0.1], [-0.4, 1.0, 0.1], [-5.5, 0.4, 0.1], [-9.6, 0.5, 0.1]]);

export const actions = [
  { id: 'goosebump', label: 'Goosebump', description: 'The tiny hair muscle tightens, pulls the hair upright and puckers the skin, which is what happens when you are cold or scared.', parts: ['part_hair', 'part_arrector_pili'], durationSec: 1.6, loop: false, reversible: true },
  { id: 'sweat', label: 'Sweat', description: 'Sweat flows from the coiled gland up the duct and out through the pore, ready to cool the skin as it evaporates.', parts: ['part_sweat_gland'], durationSec: 2.2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_sweat_gland', params: { path: SWEAT, speed: 0.09 } }] },
  { id: 'touch', label: 'Touch signal', description: 'A light touch excites the receptor just under the surface and a signal runs down the nerve towards the spinal cord and the brain.', parts: ['part_nerve_endings'], durationSec: 2.2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_nerve_endings' }, { id: 'electron_flow', part: 'part_nerve_endings', params: { path: TOUCH, speed: 0.1 } }] },
];
