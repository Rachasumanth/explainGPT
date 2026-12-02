import { rodGeo } from '../../chem.mjs';
import { flaskProfile } from '../../lab.mjs';
import { glassWall, liquidIn } from '../../recipes.mjs';

// Simple distillation with a Liebig condenser, metres. The mixture boils on the left, the vapour cools in the
// jacketed tube and the pure liquid drips into the flask on the right.
export const meta = {
  grade: '9-12',
  description: 'A round-bottom flask on a heater, a still head with a thermometer, a Liebig condenser with cooling water and a receiving flask. Heat it to boil the mixture, watch the vapour rise and the pure liquid drip over.',
};

const R = 0.07;
const FX = -0.2;
const FY = 0.078;
const A = [-0.1, 0.4, 0];
const E = [0.19, 0.255, 0];
const lerp = (a, c, t) => a.map((v, i) => v + (c[i] - v) * t);

function roundBottom() {
  const pts = [];
  for (let a = -90; a <= 60; a += 15) pts.push([Math.max(0, R * Math.cos((a * Math.PI) / 180)), R + R * Math.sin((a * Math.PI) / 180)]);
  pts.push([0.0185, 0.158], [0.0165, 0.18], [0.0165, 0.27], [0.019, 0.278]);
  return pts;
}

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const base = b.part('base', root, { label: 'Base and stand', info: 'A bench plate with a steel rod. Clamps on the rod hold the flask neck and the condenser at the right slope.', fixed: true });
  b.add(base, G.rbox(0.66, 0.016, 0.22, 0.004), 'iron', { p: [0.02, 0.008, 0] });
  b.add(base, G.cyl(0.006, 0.006, 0.52, 12), 'steel', { p: [-0.045, 0.276, -0.085] });
  b.add(base, rodGeo([-0.045, 0.32, -0.085], [FX + 0.02, 0.32, -0.01], 0.0035, 8), 'steel');
  b.add(base, G.rbox(0.02, 0.022, 0.02, 0.004), 'iron', { p: [-0.045, 0.32, -0.085] });
  b.add(base, G.rbox(0.02, 0.022, 0.02, 0.004), 'iron', { p: [-0.045, 0.36, -0.085] });
  const mid = lerp(A, E, 0.5);
  b.add(base, rodGeo([-0.045, 0.36, -0.085], [mid[0], mid[1] - 0.03, -0.012], 0.0035, 8), 'steel');
  b.add(base, G.at(G.torus(0.019, 0.003, 6, 20), { r: [Math.PI / 2, 0, 0] }), 'iron', { p: [FX, 0.32, 0] });

  const heater = b.part('heater', root, { label: 'Heating mantle', info: 'An electric heater that curves round the flask. It heats the whole bottom evenly, with no open flame near the vapour.', fixed: true });
  b.add(heater, G.profile([[0, 0.016], [0.082, 0.016], [0.085, 0.022], [0.085, 0.05], [0.07, 0.066], [0.05, 0.07]], { seg: 32, smooth: 1 }), b.std('#3a3d42', { rough: 0.7, metal: 0.4, double: true, name: 'mantle' }), { p: [FX, 0, 0] });
  b.add(heater, G.torus(0.074, 0.004, 6, 36), b.std('#ff7a2a', { emissive: '#ff5a10', rough: 0.6, name: 'coil' }), { p: [FX, 0.06, 0], r: [Math.PI / 2, 0, 0] });

  const prof = roundBottom();
  const flask = b.part('flask', root, { label: 'Round-bottom flask', info: 'A round flask heats evenly and does not crack under heat. The long neck keeps boiling liquid from splashing into the condenser.' });
  glassWall(b, flask, { profile: prof, at: [FX, FY, 0] });
  const mixPv = b.group('pivot_mixture', root, { p: [FX, FY + 0.002, 0] });
  const mixture = b.part('mixture', mixPv, { label: 'Mixture', info: 'Salt water. The water boils off at 100 degrees and the salt stays behind, because salt does not boil until about 1400 degrees.' });
  liquidIn(b, mixture, { profile: prof, h: 0.278, color: '#7ab6e0', level: 0.36, at: [0, -0.002, 0] });
  b.add(mixture, G.sphere(0.0045, 8, 6), 'white', { p: [0.01, 0.006, 0.03] });
  b.add(mixture, G.sphere(0.0045, 8, 6), 'white', { p: [-0.02, 0.005, -0.02] });

  const head = b.part('still_head', root, { label: 'Still head', info: 'A bent glass tube on top of the flask. The vapour goes up, then over and down into the condenser.' });
  const path = [[FX, FY + 0.272, 0], [FX, 0.375, 0], [FX + 0.012, 0.402, 0], [FX + 0.05, 0.415, 0], [A[0] - 0.01, A[1], 0]];
  b.add(head, G.sweep(path, 0.0125, { seg: 30, radial: 12, caps: false }), b.mat('glass!'));
  b.add(head, G.rcyl(0.013, 0.02, 0.003, 16), 'rubber', { p: [FX, 0.388, 0.0] });
  b.add(head, rodGeo([FX + 0.04, 0.416, 0], [A[0] + 0.008, A[1] + 0.001, 0], 0.016, 14), 'rubber');

  // Thermometer through the bung, with a red column that rises while heating.
  const th = b.part('thermometer', root, { label: 'Thermometer', info: 'The bulb sits level with the side arm, where the vapour leaves. It reads the boiling point of what is distilling, and a steady reading means a pure liquid is coming over.' });
  b.add(th, G.cyl(0.0032, 0.0032, 0.2, 10), b.mat('glass'), { p: [FX, 0.43, 0] });
  b.add(th, G.sphere(0.0048, 10, 8), b.mat('glass'), { p: [FX, 0.33, 0] });
  const colPv = b.group('pivot_mercury', root, { p: [FX, 0.33, 0], s: [1, 0.32, 1] });
  const col = b.part('thermometer_column', colPv, { label: 'Temperature column', info: 'The red liquid expands as it warms. It climbs to about 100 degrees while water vapour passes.' });
  b.add(col, G.sphere(0.0036, 10, 8), b.std('#d6232b', { emissive: '#901018', rough: 0.4, name: 'mercury' }));
  b.add(col, G.cyl(0.0014, 0.0014, 0.19, 8), b.std('#d6232b', { emissive: '#901018', rough: 0.4, name: 'mercury' }), { p: [0, 0.095, 0] });

  // Condenser along A -> E, the lower end at the delivery side
  const cond = b.part('condenser', root, { label: 'Liebig condenser', info: 'A glass tube inside a water jacket. Cold water flows through the jacket against the vapour, so the vapour cools below its boiling point and turns back into liquid.' });
  b.add(cond, rodGeo(lerp(A, E, 0.0), lerp(A, E, 1.0), 0.0068, 12), 'glass');
  b.add(cond, rodGeo(lerp(A, E, 0.1), lerp(A, E, 0.9), 0.0235, 24), b.mat('glass!'));
  for (const t of [0.1, 0.9]) b.add(cond, G.rcyl(0.0255, 0.006, 0.002, 20), 'glass', { p: lerp(A, E, t), r: [0, 0, Math.atan2(E[1] - A[1], E[0] - A[0]) - Math.PI / 2] });
  const water = b.part('cooling_water', root, { label: 'Cooling water', info: 'Cold tap water enters at the low end and leaves at the high end, so the jacket stays full and the coldest water meets the coolest vapour.' });
  b.add(water, rodGeo(lerp(A, E, 0.12), lerp(A, E, 0.88), 0.0205, 20), b.std('#5aa8ff', { alpha: 0.4, rough: 0.1, double: true, name: 'cold_water' }));
  const inP = lerp(A, E, 0.84);
  const outP = lerp(A, E, 0.16);
  const hoses = b.part('hoses', root, { label: 'Water hoses', info: 'Rubber hoses carry the water in at the bottom of the jacket and out at the top.' });
  const hoseIn = [[inP[0], inP[1] - 0.02, 0.0], [inP[0] + 0.01, inP[1] - 0.07, 0.05], [inP[0] + 0.02, 0.05, 0.12], [inP[0] + 0.02, 0.02, 0.2]];
  const hoseOut = [[outP[0], outP[1] + 0.02, 0.0], [outP[0] - 0.01, outP[1] + 0.06, -0.04], [outP[0] - 0.04, 0.38, -0.1], [outP[0] - 0.08, 0.3, -0.2]];
  b.add(hoses, rodGeo([inP[0], inP[1] - 0.02, 0], [inP[0], inP[1], 0], 0.004, 8), 'glass');
  b.add(hoses, rodGeo([outP[0], outP[1] + 0.02, 0], [outP[0], outP[1], 0], 0.004, 8), 'glass');
  b.add(hoses, G.sweep(hoseIn, 0.0055, { seg: 16, radial: 8 }), b.std('#2f4f7a', { rough: 0.8, name: 'hose' }));
  b.add(hoses, G.sweep(hoseOut, 0.0055, { seg: 16, radial: 8 }), b.std('#2f4f7a', { rough: 0.8, name: 'hose' }));

  // Vapour: faint white shape in the flask, head and condenser
  const vapPv = b.group('pivot_vapour', root, { p: [FX, FY + 0.14, 0], s: 0.001 });
  const vap = b.part('vapour', vapPv, { label: 'Vapour', info: 'Water vapour rises from the boiling liquid, up the neck, over the still head and into the condenser. It carries no salt.' });
  const vcol = b.std('#f4f8ff', { alpha: 0.5, rough: 1, double: true, name: 'vapour' });
  b.add(vap, G.sphere(0.052, 16, 12), vcol, { p: [0, -0.04, 0] });
  b.add(vap, G.sweep([[0, 0.0, 0], [0, 0.18, 0], [0.012, 0.24, 0], [0.05, 0.27, 0], [A[0] - FX, A[1] - FY - 0.14, 0], [mid[0] - FX, mid[1] - FY - 0.14, 0]], 0.0105, { seg: 30, radial: 10 }), vcol);

  // Delivery to the receiving flask
  const rx = 0.245;
  const adapter = b.part('adapter', root, { label: 'Adapter', info: 'A bent tube that guides the liquid from the end of the condenser down into the flask.' });
  b.add(adapter, G.sweep([[E[0] + 0.01, E[1] - 0.004, 0], [E[0] + 0.03, E[1] - 0.02, 0], [rx, E[1] - 0.05, 0], [rx, 0.21, 0]], 0.0065, { seg: 16, radial: 10 }), 'glass');
  const K = 1.35;
  const prof2 = flaskProfile(K);
  const rflask = b.part('receiving_flask', root, { label: 'Receiving flask', info: 'Catches the pure liquid, called the distillate. A loose plug lets air out so the apparatus is never sealed.' });
  glassWall(b, rflask, { profile: prof2, at: [rx, 0.016, 0] });
  const dPv = b.group('pivot_distillate', root, { p: [rx, 0.018, 0], s: 0.001 });
  const dist = b.part('distillate', dPv, { label: 'Distillate', info: 'Pure water. Its boiling point is exactly 100 degrees, and it leaves the salt behind in the first flask.' });
  liquidIn(b, dist, { profile: prof2, h: 0.14 * K, color: '#aee0ff', level: 0.45, at: [0, -0.002, 0] });

  const drop = b.moving('drop', root, { at: [rx, 0.21, 0], label: 'Distillate drop', info: 'A drop of condensed liquid falling into the receiving flask.' });
  b.add(drop.part, G.sphere(0.0036, 10, 8), b.std('#bfe6ff', { alpha: 0.85, rough: 0.05, name: 'drop' }), { p: [rx, 0.205, 0] });
  b.place(drop.pivot, { p: [rx, 0.21, 0], s: 0.001 });

  // ---- animations
  const off = [0.001, 0.001, 0.001];
  const T = 9;
  const drops = { scale: [[0, off]], move: [[0, [0, 0, 0]]] };
  for (let t = 3.5; t + 0.5 <= T - 0.5; t += 0.5) {
    drops.scale.push([t, off], [t + 0.01, [1, 1, 1]], [t + 0.45, [1, 1, 1]], [t + 0.46, off]);
    drops.move.push([t, [0, 0, 0]], [t + 0.45, [0, -0.12, 0]], [t + 0.5, [0, 0, 0]]);
  }
  drops.scale.push([T, off]);
  drops.move.push([T, [0, 0, 0]]);
  b.clip('distil', [
    { node: vapPv, scale: [[0, off], [1.2, off], [3, [1, 1, 1]], [T, [1, 1, 1]]] },
    { node: colPv, scale: [[0, [1, 0.32, 1]], [3, [1, 0.9, 1]], [T, [1, 0.9, 1]]] },
    { node: drop.pivot, ...drops },
    { node: dPv, scale: [[0, off], [3.6, off], [3.7, [1, 0.001, 1]], [T, [1, 1, 1]]] },
    { node: mixPv, scale: [[0, [1, 1, 1]], [3.6, [1, 1, 1]], [T, [1, 0.55, 1]]] },
  ]);
  b.clip('heat', [
    { node: vapPv, scale: [[0, off], [0.8, off], [2.5, [0.6, 0.35, 0.6]], [4, [1, 1, 1]]] },
    { node: colPv, scale: [[0, [1, 0.32, 1]], [4, [1, 0.9, 1]]] },
  ]);
}

const IN = (() => {
  const a = [-0.1, 0.4, 0];
  const e = [0.19, 0.255, 0];
  return [0.9, 0.1].map((t) => a.map((v, i) => v + (e[i] - v) * t));
})();

export const actions = [
  { id: 'heat', label: 'Heat the flask', description: 'The mantle heats the mixture until it boils. Bubbles rise, vapour fills the flask and the thermometer climbs towards the boiling point.', parts: ['part_heater', 'part_mixture', 'part_vapour', 'part_thermometer_column'], durationSec: 4, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'bubble_rise', part: 'part_mixture' }, { id: 'vapor_plume', part: 'part_still_head', params: { scale: 0.3 } }] },
  { id: 'distil', label: 'Distil', description: 'The whole process in nine seconds: the mixture boils, vapour passes over, cools in the condenser and drips into the receiving flask while the flask on the left runs low.', parts: ['part_mixture', 'part_vapour', 'part_condenser', 'part_drop', 'part_distillate'], durationSec: 9, loop: false, reversible: true, effects: [{ id: 'bubble_rise', part: 'part_mixture' }] },
  { id: 'cool_water', label: 'Run cooling water', description: 'Cold water flows in at the bottom of the condenser jacket and out at the top, against the direction of the vapour.', parts: ['part_cooling_water', 'part_hoses', 'part_condenser'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_cooling_water', params: { speed: 0.2, path: [[IN[0][0], IN[0][1] - 0.02, 0.0], IN[0], IN[1], [IN[1][0], IN[1][1] + 0.02, 0.0]] } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the condenser jacket and the glassware to show the inner vapour tube, the cooling water and the liquid inside.', parts: ['part_condenser', 'part_cooling_water', 'part_flask', 'part_receiving_flask'], params: { shell: ['part_condenser', 'part_flask', 'part_receiving_flask'], axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
