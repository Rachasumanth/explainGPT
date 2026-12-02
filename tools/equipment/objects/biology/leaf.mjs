import { noise3 } from '../../kit.mjs';
import { mix, pivotAt } from '../../anatomy.mjs';
import { addChloroplast, bladeGeo, veinsGeo } from '../../plantparts.mjs';

// A leaf and, beside it, a slice through the leaf magnified about 100 times, one unit is a centimetre. Light, water and air
// meet in the layers of the slice: palisade cells full of chloroplasts, loose spongy cells, veins and the pores underneath.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A whole leaf with its veins and stalk, and a magnified slice through it: waxy cuticle, epidermis, tall palisade cells packed with chloroplasts, airy spongy cells, a vein with xylem and phloem, and a stoma with two guard cells. Open the pore, follow the water and watch the leaf breathe.',
};

const BX = 12;

export async function build(b) {
  const { G } = b;
  const nz = noise3(17);
  const root = b.root;
  const base = b.part('base', root, { label: 'Base', info: 'A plate that holds the model.', fixed: true });
  b.add(base, G.rbox(46, 1.6, 20, 0.6, 2), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [-1, 0.8, 0] });

  // The whole leaf, tilted up towards the viewer
  const tilt = b.group('', root, { p: [-4, 6.8, -2.5], r: [0.35, -1.25, 0.1] });
  const blade = b.part('blade', tilt, { label: 'Blade', info: 'The flat part of the leaf. It is thin and wide to catch as much light as possible, and its top face is waxy to keep water in.' });
  const bg = bladeGeo(G, 13.5, 7.6, 0.22, { belly: 0.45 });
  G.paint(bg, (x, y, z) => mix([0.2, 0.52, 0.2], [0.14, 0.4, 0.17], 0.5 + 0.5 * nz(x * 0.4, y * 2, z * 0.4)));
  b.add(blade, bg, b.std('#ffffff', { rough: 0.45, coat: 0.25, double: true, name: 'blade' }), { p: [0, 0, 2.6] });
  const veins = b.part('veins', tilt, { label: 'Veins', info: 'The leaf\'s pipes. They bring water and minerals in from the stem and carry the sugar the leaf makes out to the rest of the plant. They also hold the blade flat.' });
  b.add(veins, veinsGeo(G, 13.5, 7.6, 0.22, 8), b.std('#8fcf78', { rough: 0.45, coat: 0.3, name: 'vein' }), { p: [0, 0, 2.6] });
  const pet = b.part('petiole', tilt, { label: 'Stalk (petiole)', info: 'The stalk that joins the blade to the stem. It turns the leaf towards the light and holds it away from the shade of the branch.' });
  b.add(pet, G.sweep([[0, 0, -3], [0.1, 0.05, 0], [0, 0, 2.7]], 0.28, { seg: 8, radial: 8 }), b.std('#6fb55c', { rough: 0.5, name: 'petiole' }));
  b.add(pet, G.sweep([[0, -0.3, -3], [0.3, -2.8, -4], [0.6, -5.2, -4.6]], 0.4, { seg: 8, radial: 8 }), b.std('#7a5a36', { rough: 0.8, name: 'twig' }));

  // ---- slice: cells are single rows lying in the plane facing the viewer
  const Y0 = 1.8;
  const cuticle = b.part('cuticle', root, { label: 'Cuticle', info: 'A waxy film over the top. It makes the leaf waterproof, so rain runs off and water inside the leaf does not evaporate in the sun.' });
  b.add(cuticle, G.rbox(15.4, 0.24, 5.2, 0.08, 1), b.std('#d8f0c0', { alpha: 0.7, rough: 0.12, coat: 0.7, name: 'cuticle' }), { p: [BX, Y0 + 9.82, 0] });
  const upper = b.part('upper_epidermis', root, { label: 'Upper epidermis', info: 'One layer of flat, clear cells with no chloroplasts. They protect the leaf and let the light through to the cells beneath.' });
  const ug = [];
  for (let i = 0; i < 7; i++) ug.push(G.at(G.rbox(2.1, 0.8, 4.8, 0.2, 2), { p: [BX - 6.6 + i * 2.2, Y0 + 9.2, 0] }));
  b.add(upper, G.merge(ug), b.std('#d0ecc4', { alpha: 0.78, rough: 0.2, coat: 0.5, double: true, name: 'epidermis' }));
  const pal = b.part('palisade_mesophyll', root, { label: 'Palisade layer', info: 'Tall cells standing side by side like a fence. They sit just under the light and are crammed with chloroplasts, so most photosynthesis happens here.' });
  const pg = [];
  for (let i = 0; i < 9; i++) pg.push(G.at(G.rcyl(0.85, 3.4, 0.5, 14), { p: [BX - 7 + i * 1.75, Y0 + 7.1, (i % 2) * 0.5 - 0.25] }));
  b.add(pal, G.merge(pg), b.std('#7fc766', { alpha: 0.55, rough: 0.3, coat: 0.4, double: true, name: 'palisade' }));
  const cp = b.part('chloroplasts', root, { label: 'Chloroplasts', info: 'The green discs where photosynthesis happens. They hold chlorophyll, which absorbs the red and blue light and reflects green, so leaves look green.' });
  for (let i = 0; i < 9; i++) for (const dy of [-1.2, -0.3, 0.7]) addChloroplast(b, cp, [BX - 7 + i * 1.75 + (dy * 0.2), Y0 + 7.1 + dy, 0.4 + (i % 2) * 0.3], 0.34, [0.3, 0, 0.4 * i]);
  const sp = b.part('spongy_mesophyll', root, { label: 'Spongy layer', info: 'Loose, round cells with air spaces between them. Carbon dioxide drifts through the gaps to reach every cell, and oxygen and water vapour drift out.' });
  const sg = [];
  [[-6.6, 3.7], [-4.7, 3.4], [-3, 3.2], [-0.9, 3.6], [1.2, 3.8], [3.2, 3.3], [5.2, 3.5], [6.9, 3.6], [-5.6, 5.6], [-3.5, 5.9], [1.8, 5.8], [3.9, 5.6], [6.1, 5.9], [-0.6, 2.7], [-6.3, 5.8]].forEach(([x, y], i) => sg.push(G.at(G.blob(1.0, { seed: i + 4, amp: 0.1, ws: 14, hs: 10, squash: [1.15, 0.9, 1.0] }), { p: [BX + x, Y0 + y + 0.1, 0] })));
  b.add(sp, G.merge(sg), b.std('#b8e0a0', { alpha: 0.5, rough: 0.3, coat: 0.4, double: true, name: 'spongy' }));
  const lower = b.part('lower_epidermis', root, { label: 'Lower epidermis', info: 'The bottom layer of skin. It is dotted with tiny pores, the stomata, where air goes in and out. A leaf can have a hundred thousand of them in a square centimetre.' });
  const lg = [];
  for (let i = 0; i < 7; i++) { const x = BX - 6.6 + i * 2.2; if (Math.abs(x - (BX + 2.2)) > 1.4) lg.push(G.at(G.rbox(2.1, 0.8, 4.8, 0.2, 2), { p: [x, Y0 + 0.4, 0] })); }
  b.add(lower, G.merge(lg), b.std('#d0ecc4', { alpha: 0.78, rough: 0.2, coat: 0.5, double: true, name: 'epidermis' }));

  // Stoma: two bean-shaped guard cells with the pore between them
  const SXc = BX + 2.2;
  const stoma = b.part('stoma', root, { label: 'Stoma and guard cells', info: 'A pore in the lower skin with a guard cell on each side. When they fill with water they bow apart and the pore opens to let carbon dioxide in. When the plant is short of water they go slack and shut it.' });
  const guards = [-1, 1].map((s) => {
    const gp = pivotAt(b, stoma, s < 0 ? 'guard_left' : 'guard_right', [SXc + s * 0.35, Y0 + 0.4, 0]);
    b.add(gp.inner, G.blob(0.5, { seed: 3, amp: 0.05, ws: 12, hs: 10, squash: [0.8, 0.85, 2.6] }), b.std('#3f9a4a', { rough: 0.5, coat: 0.25, name: 'guard' }), { p: [SXc + s * 0.62, Y0 + 0.4, 0] });
    return gp;
  });

  // Vein in the middle of the spongy layer
  const VX = BX - 1.2;
  const vb = b.part('vascular_bundle', root, { label: 'Vein (xylem and phloem)', info: 'A cut across a vein. Xylem tubes, dead hollow cells, bring water up from the roots. Phloem tubes carry the sugar made in the leaf away to the rest of the plant.' });
  b.add(vb, G.at(G.torus(1.35, 0.2, 6, 24), { r: [0, 0, 0], p: [VX, Y0 + 4.5, 0] }), b.std('#4a8a3a', { rough: 0.5, name: 'sheath' }));
  b.add(vb, G.at(G.sphere(1.3, 18, 12), { p: [VX, Y0 + 4.5, 0], s: [1, 1, 0.9] }), b.std('#d6efc4', { alpha: 0.35, rough: 0.2, double: true, name: 'bundle' }));
  b.add(vb, G.merge([[-0.55, 0.55], [0, 0.65], [0.55, 0.55]].map(([x, y], i) => G.at(G.cyl(0.32 - i * 0.03, 0.32 - i * 0.03, 4.4, 10), { r: [Math.PI / 2, 0, 0], p: [VX + x, Y0 + 4.5 + y, 0] }))), b.std('#4a8fd6', { alpha: 0.85, rough: 0.3, name: 'xylem' }), { });
  b.add(vb, G.merge([[-0.5, -0.5], [0.2, -0.55], [0.7, -0.4]].map(([x, y]) => G.at(G.cyl(0.22, 0.22, 4.4, 10), { r: [Math.PI / 2, 0, 0], p: [VX + x, Y0 + 4.5 + y, 0] }))), b.std('#f0a63a', { rough: 0.5, name: 'phloem' }));

  const O = [0, 0, 0];
  b.clip('open_stoma', [
    { node: guards[0].pivot, move: [[0, O], [1.2, [-0.45, 0, 0]], [2, [-0.45, 0, 0]]], scale: [[0, [1, 1, 1]], [1.2, [1, 1, 1.15]], [2, [1, 1, 1.15]]] },
    { node: guards[1].pivot, move: [[0, O], [1.2, [0.45, 0, 0]], [2, [0.45, 0, 0]]], scale: [[0, [1, 1, 1]], [1.2, [1, 1, 1.15]], [2, [1, 1, 1.15]]] },
  ]);
}

const BXc = BX;
const Y0c = 1.8;
const cm = (pts) => pts.map(([x, y, z = 0]) => [x * 0.01, y * 0.01, z * 0.01]);
const WATER = cm([[BXc - 1.2, Y0c + 0.2], [BXc - 1.2, Y0c + 2.6], [BXc - 1.2, Y0c + 4.5], [BXc - 1.2, Y0c + 7], [BXc - 4, Y0c + 7.6], [BXc - 5, Y0c + 6.6]]);

export const actions = [
  { id: 'open_stoma', label: 'Open the pore', description: 'The two guard cells fill with water and bow apart, and the pore between them opens to let carbon dioxide in and water vapour and oxygen out. Reverse it and the pore shuts.', parts: ['part_stoma'], durationSec: 2, loop: false, reversible: true },
  { id: 'transpiration', label: 'Transpiration', description: 'Water vapour streams out of the open pores on the underside of the leaf. This pulls more water up the veins from the roots.', parts: ['part_stoma', 'part_lower_epidermis'], durationSec: 2.4, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_stoma' }] },
  { id: 'sunlight', label: 'Sunlight', description: 'Rays of light pass through the clear skin into the palisade cells, where the chloroplasts catch them.', parts: ['part_palisade_mesophyll', 'part_chloroplasts'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'light_ray', part: 'part_upper_epidermis' }, { id: 'glow_pulse', part: 'part_chloroplasts' }] },
  { id: 'water_up', label: 'Water in the vein', description: 'Dots rise through the xylem of the vein and spread out into the cells, the way water travels from the roots to the leaf.', parts: ['part_vascular_bundle'], durationSec: 2.4, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_vascular_bundle', params: { path: WATER, speed: 0.08 } }] },
];
