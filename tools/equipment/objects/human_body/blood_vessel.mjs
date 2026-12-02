import { noise3 } from '../../kit.mjs';
import { pivotAt } from '../../anatomy.mjs';

// An artery, a bed of capillaries and a vein joined in a U, enlarged about 200 times so the wall layers can be seen. The
// artery is on the left and carries blood away from the heart, the vein on the right brings it back. The cutaway opens
// the walls lengthways.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'An enlarged artery with three wall layers, a capillary bed and a vein with a valve, with red cells, a white cell and platelets inside. Watch the artery pulse, follow the blood round the U, close the vein valve and cut the walls open.',
};

const AX = -10;
const VX = 10;

export async function build(b) {
  const { G } = b;
  const nz = noise3(19);
  const root = b.root;

  const base = b.part('base', root, { label: 'Base', info: 'A plate that holds the model.', fixed: true });
  b.add(base, G.rbox(34, 2, 14, 0.7), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 1, 0] });

  const tube = (x, y0, y1, r, mat, { caps = false, seg = 12, radial = 28 } = {}) => G.sweep([[x, y1, 0], [x, (y0 + y1) / 2, 0], [x, y0, 0]], r, { seg, radial, caps });
  const A = pivotAt(b, root, 'artery', [AX, 20, 0]);
  const wallSkin = (o) => b.std(o.c, { rough: o.r ?? 0.5, coat: o.coat ?? 0.3, alpha: o.a, double: true, name: o.n });

  const adv = b.part('artery_outer_layer', A.inner, { label: 'Outer layer (adventitia)', info: 'The tough outer coat of the artery, made of collagen fibres. It holds the shape of the vessel and anchors it to the tissue round it.' });
  b.add(adv, tube(AX, 9, 31, 3.1), wallSkin({ c: '#c9a06a', n: 'adventitia' }));
  const med = b.part('artery_muscle_layer', A.inner, { label: 'Muscle layer (media)', info: 'The thick middle layer of springy elastic fibres and smooth muscle. It stretches with each heartbeat and springs back, which pushes the blood on. Narrowing or widening it changes blood pressure.' });
  const mg = G.displace(tube(AX, 9, 31, 2.6, null, { seg: 40, radial: 36 }), (x, y, z) => 0.1 * Math.sin(y * 7) + nz(x, y, z) * 0.04);
  b.add(med, mg, wallSkin({ c: '#b02a30', n: 'media', coat: 0.4 }));
  const intima = b.part('artery_inner_layer', A.inner, { label: 'Lining (intima)', info: 'A smooth layer of flat cells, the endothelium, that lines the inside so blood slides along without clotting. Fatty deposits here cause hardening of the arteries.' });
  b.add(intima, tube(AX, 9, 31, 2.15), wallSkin({ c: '#f0b6b0', n: 'intima', coat: 0.6, r: 0.25 }));
  b.add(root, G.sweep([[AX, 9.5, 0], [AX, 7.4, 0], [AX + 1.2, 5.4, 0]], (t) => 3.0 - 2.3 * t, { seg: 10, radial: 24, caps: false }), wallSkin({ c: '#b02a30', n: 'media' }));

  // Vein: thin wall, wider, with a valve of two flaps
  const vein = b.part('vein_wall', root, { label: 'Vein wall', info: 'Thinner than an artery because the pressure is low, with a floppier muscle layer, so a vein can hold much more blood. It is blue only in drawings: the blood inside is dark red.' });
  b.add(vein, tube(VX, 9, 31, 3.4), wallSkin({ c: '#7e8fcf', n: 'vein_outer', a: 0.55 }));
  b.add(vein, tube(VX, 9, 31, 3.1), wallSkin({ c: '#5a6fc4', n: 'vein_media' }));
  b.add(vein, tube(VX, 9, 31, 2.9), wallSkin({ c: '#c4cbee', n: 'vein_lining', r: 0.25 }));
  b.add(root, G.sweep([[VX - 1.2, 5.4, 0], [VX, 7.4, 0], [VX, 9.5, 0]], (t) => 0.7 + 2.3 * t, { seg: 10, radial: 24, caps: false }), wallSkin({ c: '#5a6fc4', n: 'vein_media' }));

  const valve = b.part('vein_valve', root, { label: 'Valve', info: 'Two flaps that act as a one-way door. Blood in the legs has to climb back to the heart against gravity, and the muscles squeeze it up. When it tries to fall back, the flaps meet and shut.' });
  const flaps = [-1, 1].map((s) => {
    const hinge = pivotAt(b, valve, s < 0 ? 'flap_a' : 'flap_b', [VX + s * 2.8, 17.6, 0]);
    b.add(hinge.inner, G.at(G.hemi(1, 18, 8), { r: [0, 0, -s * 0.55 + (s < 0 ? 0 : 0)], s: [1.35, 3.6, 1.9], p: [VX + s * 1.9, 18.3, 0] }), b.std('#e8d2d8', { rough: 0.35, coat: 0.4, double: true, alpha: 0.9, name: 'valve_flap' }));
    return hinge;
  });

  // Capillaries
  const cap = b.part('capillaries', root, { label: 'Capillaries', info: 'The finest vessels, thinner than a hair. Their walls are one cell thick, so oxygen and food pass out to the tissue and waste passes in. Red cells squeeze through them in single file.' });
  const capPaths = [];
  for (let k = 0; k < 5; k++) {
    const z = (k - 2) * 1.5;
    const d = 0.6 * Math.sin(k * 1.9);
    const pts = [[AX + 1.1, 5.6, z * 0.4], [AX + 4.4, 3.6 + d, z], [AX + 10, 3.2 - d, z * 1.1], [VX - 4.4, 3.6 + d, z], [VX - 1.1, 5.6, z * 0.4]];
    capPaths.push(pts);
    b.add(cap, G.sweep(pts, 0.62, { seg: 28, radial: 10 }), b.std('#f0a6a6', { alpha: 0.6, rough: 0.25, coat: 0.5, double: true, name: 'capillary' }));
  }

  // Blood cells
  const rbcGeo = () => G.profile([[0, 0.2], [0.45, 0.33], [0.85, 0.27], [1.0, 0.02], [0.85, -0.27], [0.45, -0.33], [0, -0.2]], { seg: 14, smooth: 2 });
  const rbcs = b.part('red_blood_cells', root, { label: 'Red blood cells', info: 'Discs shaped like doughnuts without a hole, about 7 millionths of a metre across. They carry oxygen on a red protein, haemoglobin. There are about five million in a drop of blood.' });
  const redMat = b.std('#c2181f', { rough: 0.35, coat: 0.5, name: 'rbc' });
  const cells = [];
  let i = 0;
  const dropIn = (x, y, z, sc, tiltAx) => { cells.push(G.at(rbcGeo(), { p: [x, y, z], r: [tiltAx, i * 0.7, i * 0.9], s: sc })); i++; };
  for (let y = 12; y < 30; y += 2.9) dropIn(AX + Math.sin(y * 1.7) * 1.1, y, Math.cos(y * 1.3) * 1.0, 0.95, 0.4 + (y % 3));
  for (let y = 11; y < 30; y += 3.1) dropIn(VX + Math.sin(y * 1.9) * 1.2, y + 0.4, Math.cos(y * 1.1) * 1.1, 0.95, 0.5 + (y % 2));
  capPaths.forEach((pts, k) => { for (const f of [0.28, 0.72]) { const p = pts[Math.round(f * 4)]; dropIn(p[0], p[1], p[2], 0.55, Math.PI / 2 + 0.3 * k); } });
  b.add(rbcs, G.merge(cells), redMat);

  const wbc = b.part('white_blood_cell', root, { label: 'White blood cell', info: 'A defender, larger than a red cell. It can squeeze out through the vessel wall and attack bacteria and viruses in the tissue.' });
  b.add(wbc, G.blob(1.55, { seed: 4, amp: 0.1, ws: 18, hs: 12 }), b.std('#e8e4ef', { alpha: 0.8, rough: 0.3, coat: 0.4, double: true, name: 'wbc' }), { p: [VX - 1.0, 25, 0.6] });
  for (const [dx, dy, dz] of [[-0.5, 0.4, 0.2], [0.3, -0.2, 0.5], [0.4, 0.5, -0.3]]) b.add(wbc, G.blob(0.62, { seed: 8, amp: 0.1, ws: 10, hs: 8 }), b.std('#6a4a9a', { rough: 0.6, name: 'nucleus' }), { p: [VX - 1.0 + dx, 25 + dy, 0.6 + dz] });

  const plt = b.part('platelets', root, { label: 'Platelets', info: 'Tiny fragments of cells that stick to a cut in a vessel and to each other, and start to plug the hole so you stop bleeding.' });
  const pl = [];
  for (const [x, y, z] of [[AX + 1.2, 16.4, -1.1], [AX - 1.0, 22, 0.6], [AX + 0.6, 27.5, -0.9], [VX - 1.4, 14, 0.8], [VX + 0.9, 19.5, -1.2]]) pl.push(G.at(G.sphere(0.34, 8, 6), { p: [x, y, z], s: [1, 0.5, 1], r: [0.4, 0, 0.6] }));
  b.add(plt, G.merge(pl), b.std('#e9c34a', { rough: 0.45, name: 'platelet' }));

  // ---- animations
  const T = 0.9;
  b.clip('pulse', [{ node: A.pivot, scale: [[0, [1, 1, 1]], [0.2, [1.1, 1.0, 1.1]], [0.55, [1, 1, 1]], [T, [1, 1, 1]]] }]);
  b.clip('close_valve', [
    { node: flaps[0].pivot, rotate: [[0, [0, 0, 0]], [0.8, [0, 0, 0.58]]] },
    { node: flaps[1].pivot, rotate: [[0, [0, 0, 0]], [0.8, [0, 0, -0.58]]] },
  ]);
}

const FLOW = [[AX, 31, 0], [AX, 22, 0], [AX, 9, 0], [AX + 1.2, 5.4, 0], [AX + 4.4, 3.8, 0], [AX + 10, 3.2, 0], [VX - 4.4, 3.8, 0], [VX - 1.2, 5.4, 0], [VX, 9, 0], [VX, 20, 0], [VX, 31, 0]].map(([x, y, z]) => [x * 0.01, y * 0.01, z * 0.01]);
const shell = ['part_artery_outer_layer', 'part_artery_muscle_layer', 'part_artery_inner_layer', 'part_vein_wall'];

export const actions = [
  { id: 'pulse', label: 'Pulse', description: 'The artery widens with each heartbeat as the surge of blood arrives, and springs back. That is the pulse you feel in your wrist.', parts: ['part_artery_outer_layer', 'part_artery_muscle_layer', 'part_artery_inner_layer'], durationSec: 0.9, loop: true, reversible: true },
  { id: 'blood_flow', label: 'Blood flow', description: 'Dots flow down the artery, through the capillaries where oxygen is handed over, and up the vein.', parts: ['part_capillaries', 'part_red_blood_cells'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_capillaries', params: { path: FLOW, speed: 0.16 } }] },
  { id: 'close_valve', label: 'Close the valve', description: 'If blood starts to fall back, the two flaps of the vein valve swing together and shut it.', parts: ['part_vein_valve'], durationSec: 0.8, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the walls of the artery and the vein lengthways to show the layers and the cells inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
