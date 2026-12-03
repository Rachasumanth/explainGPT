// The school-science volcano, one unit is a centimetre: a papier-mache cone 30 cm across on a tray, with a cup of baking soda sunk in the top. Adding vinegar
// makes carbon dioxide, which pushes foam up and over the rim. The foam and three streams are scaled up from the crater lip in the 'erupt' clip.
import { noise3 } from '../../kit.mjs';

export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A model volcano made of painted papier-mache on a tray, with a cup of baking soda and vinegar hidden in the crater. Pour in the vinegar and red foam bubbles up and runs down the sides. Cut it open to see the cup and the mixture inside.',
};

const CUP_R = 3;

export async function build(b) {
  const { G } = b;
  const tray = b.part('tray', b.root, { label: 'Tray', info: 'A tray with a raised edge to catch the foam, because the reaction is messy.', fixed: true });
  b.add(tray, G.rbox(40, 1.6, 40, 0.5), b.std('#3f5566', { rough: 0.6, name: 'tray' }), { p: [0, 0.8, 0] });
  const cone = b.part('cone', b.root, { label: 'Volcano cone', info: 'A cone of paper strips and paste, painted brown, that sits over a plastic bottle. A real volcano is a mountain built from layers of lava and ash from earlier eruptions.' });
  const nz = noise3(8);
  const cg = G.profile([[CUP_R + 0.6, 14.2], [5.6, 13.6], [9, 10], [13.5, 5.2], [16.5, 2.2], [17, 1.6]], { seg: 64, smooth: 8 });
  G.paint(cg, (x, y, z) => {
    const n = 0.8 + 0.4 * nz(x * 0.7, y * 0.7, z * 0.7);
    const t = Math.min(1, Math.max(0, (y - 1.6) / 12.6));
    const grass = Math.max(0, 1 - (y - 1.6) / 3.2);
    const rock = [0.34 * n, 0.24 * n, 0.17 * n];
    const dark = [0.14 * n, 0.1 * n, 0.08 * n];
    const gr = [0.2 * n, 0.4 * n, 0.14 * n];
    return [0, 1, 2].map((i) => (rock[i] * (1 - t) + dark[i] * t) * (1 - grass) + gr[i] * grass);
  });
  b.add(cone, cg, b.std('#ffffff', { rough: 0.95, double: true, name: 'volcano_paint' }));
  b.add(cone, G.profile([[17, 1.6], [16.9, 1.7], [0, 1.7]], { seg: 6 }), b.std('#3d6a2c', { rough: 1, double: true, name: 'volcano_grass' }));
  const cup = b.part('cup', b.root, { label: 'Cup of baking soda', info: 'A cup hidden in the crater holding baking soda, which is sodium bicarbonate. It is a weak base. Vinegar is a weak acid, and when the two meet they make a salt, water and carbon dioxide gas.' });
  b.add(cup, G.profile([[0, 6], [CUP_R, 6], [CUP_R, 14.4], [CUP_R + 0.25, 14.5]], { seg: 24 }), b.std('#d8ecff', { alpha: 0.35, rough: 0.05, double: true, name: 'cup_glass' }));
  b.add(cup, G.cyl(CUP_R - 0.15, CUP_R - 0.15, 4, 22), b.std('#f2f0e8', { rough: 1, name: 'baking_soda' }), { p: [0, 8, 0] });
  const vinegar = b.part('vinegar', b.root, { label: 'Vinegar', info: 'Vinegar is acetic acid in water. Poured on the baking soda it makes a fizz at once, as bubbles of carbon dioxide gas are made.' });
  b.add(vinegar, G.cyl(CUP_R - 0.15, CUP_R - 0.15, 3.2, 22), b.std('#e8d5a0', { alpha: 0.65, rough: 0.1, double: true, name: 'vinegar' }), { p: [0, 11.6, 0] });
  const foam = b.moving('foam', b.root, { at: [0, 14.3, 0], label: 'Foam', info: 'Foam made of carbon dioxide bubbles trapped in soapy liquid, coloured red with food dye. The foam rises because the gas needs more room than the liquid, and it spills out of the crater like lava.' });
  const fm = b.std('#d6453d', { rough: 0.55, coat: 0.15, emissive: '#601008', name: 'foam' });
  b.add(foam.part, G.blob(1, { seed: 3, amp: 0.2, ws: 20, hs: 14, squash: [4.2, 2.6, 4.2] }), fm, { p: [0, 15.2, 0] });
  const sflow = b.moving('flows', b.root, { at: [0, 14.3, 0], label: 'Foam flows', info: 'Streams of foam running down the slope, as lava runs down the sides of a real volcano.' });
  const surf = (r) => { const pts = [[3.6, 14.2], [5.6, 13.6], [9, 10], [13.5, 5.2], [16.5, 2.2], [17, 1.6]]; for (let i = 1; i < pts.length; i++) if (r <= pts[i][0]) { const t = (r - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); return pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1]); } return 1.6; };
  [0.4, 2.5, 4.5].forEach((a, k) => {
    const rs = [4.2, 6.2, 9, 12, 14.5 + k * 0.4];
    b.add(sflow.part, G.sweep(rs.map((r) => [Math.cos(a) * r, surf(r) + 0.35, Math.sin(a) * r]), 0.6, { seg: 20, radial: 8 }), fm);
  });
  foam.pivot.setScale([0.001, 0.001, 0.001]);
  sflow.pivot.setScale([0.001, 0.001, 0.001]);
  b.clip('erupt', [
    { node: foam.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.2, [1, 1, 1]], [4, [1, 1.15, 1]]] },
    { node: sflow.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.2, [0.001, 0.001, 0.001]], [3.6, [1, 1, 1]]] },
  ]);
}

const shell = ['part_cone'];
export const actions = [
  { id: 'erupt', label: 'Pour in the vinegar', description: 'Red foam swells up out of the crater, then three streams of it run down the sides of the cone and stop at the tray.', parts: ['part_foam', 'part_flows', 'part_vinegar', 'part_cup'], durationSec: 4, loop: false, reversible: true, params: { clipLoop: false }, effects: [{ id: 'bubble_rise', part: 'part_cup' }] },
  { id: 'fizz', label: 'Fizz', description: 'Bubbles of carbon dioxide rise through the vinegar as it reacts with the baking soda.', parts: ['part_vinegar', 'part_cup'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'bubble_rise', part: 'part_vinegar' }] },
  { id: 'cutaway', label: 'Cut the volcano open', description: 'Cuts the cone in half to show the cup of baking soda sunk in the middle, with the vinegar ready to be poured in.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
