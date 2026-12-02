import * as THREE from 'three';
import { noise3 } from '../../kit.mjs';
import { displayStand, mix, smoothstep as sm, splitGeo } from '../../anatomy.mjs';

// Human brain from the left side, front towards +X, one unit is a centimetre. One folded surface is cut into the four
// lobes, which are separate parts, and the cutaway opens the middle so the deep structures show.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A human brain with the four lobes in different colours, the cerebellum and brain stem, and the corpus callosum, thalamus, hippocampus, pituitary and ventricles inside. Cut it down the middle, light up the thinking areas and follow a signal up from the body.',
};

const YC = 16;
const A = [8.3, 5.9, 6.8];
const LOBE = { frontal: [0.93, 0.62, 0.62], parietal: [0.95, 0.84, 0.5], temporal: [0.55, 0.78, 0.9], occipital: [0.7, 0.62, 0.88] };

export async function build(b) {
  const { G } = b;
  const nz = noise3(31);
  const nz2 = noise3(77);
  const root = b.root;

  displayStand(b, { radius: 10, top: 4.2, x: -2.4 });

  // Surface of the cerebrum in unit coordinates, scaled up afterwards. Both hemispheres are one shell with a deep
  // groove between them, so the folds, the side fissure and the groove across the top are all displacement.
  const sphere = new THREE.SphereGeometry(1, 150, 100);
  const pp = sphere.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    let x = pp.getX(i); let y = pp.getY(i); let z = pp.getZ(i);
    const e = (v) => Math.sign(v) * Math.abs(v) ** 0.9;
    x = e(x); y = e(y); z = e(z);
    if (y < 0) y *= 0.72;
    const front = smoothstep(0.35, 1, x);
    const back = smoothstep(-0.2, -1, x);
    z *= 1 - 0.28 * front - 0.12 * back;
    if (y < -0.1 && x > -0.5 && x < 0.55) z *= 1 + 0.1 * Math.exp(-(((y + 0.35) / 0.3) ** 2));
    pp.setXYZ(i, x, y, z);
  }
  function smoothstep(a, c, v) { return sm(a, c, v); }
  const groove = (v, w) => Math.exp(-((v / w) ** 2));
  const folds = (x, y, z) => 1 - sm(0.025, 0.1, Math.abs(nz(x * 4.2 + 9, y * 4.2, z * 4.2) + 0.3 * nz2(x * 8.5, y * 8.5, z * 8.5)));
  const cortex = G.displace(sphere, (x, y, z) => {
    let d = -0.085 * folds(x, y, z) + nz2(x * 2, y * 2, z * 2) * 0.01;
    d -= 0.2 * groove(z, 0.035) * sm(-0.35, 0.1, y);
    const sylvian = Math.abs(y - (-0.1 - 0.4 * x));
    d -= 0.14 * groove(sylvian, 0.04) * sm(0.35, 0.65, Math.abs(z)) * sm(-0.6, -0.4, x) * (1 - sm(0.5, 0.6, x));
    const central = Math.abs(x - (0.15 - 0.3 * y));
    d -= 0.07 * groove(central, 0.03) * sm(0.05, 0.3, y) * sm(0.08, 0.2, Math.abs(z));
    return d;
  });
  const lobeOf = (x, y, z) => {
    if (y < -0.1 - 0.4 * x - 0.02 && y < -0.02 && x < 0.6) return 2;
    if (x < -0.55) return 3;
    if (x < 0.15 - 0.3 * y) return 1;
    return 0;
  };
  const names = ['frontal', 'parietal', 'temporal', 'occipital'];
  const infos = [
    'Behind the forehead. It is used for planning, deciding, solving problems and controlling movement and behaviour. It is the last part to finish growing, in the early twenties.',
    'On the top and back. It handles touch, pressure, temperature, pain and the sense of where your body is in space.',
    'Above the ears. It handles hearing, and has a role in memory and in understanding language.',
    'At the back. It processes what the eyes see, so damage here can cause blindness even when the eyes are healthy.',
  ];
  const lobes = splitGeo(cortex, 4, lobeOf);
  lobes.forEach((geo, i) => {
    G.paint(geo, (x, y, z) => {
      const g = folds(x, y, z);
      return mix(LOBE[names[i]], [LOBE[names[i]][0] * 0.4, LOBE[names[i]][1] * 0.36, LOBE[names[i]][2] * 0.42], g * 0.9);
    });
    const part = b.part(`${names[i]}_lobe`, root, { label: `${names[i][0].toUpperCase()}${names[i].slice(1)} lobe`, info: infos[i] });
    b.add(part, G.at(geo, { s: A, p: [0, YC, 0] }), b.std('#ffffff', { rough: 0.55, coat: 0.3, double: true, name: `${names[i]}_lobe` }));
  });
  // Lining under the cortex so the cutaway has an inner wall to look at.
  const liner = b.part('white_matter', root, { label: 'White matter', info: 'Under the grey folded surface lies white matter, bundles of nerve fibres wrapped in fat that connect the different areas.' });
  b.add(liner, G.at(G.sphere(1, 36, 24), { s: [A[0] * 0.9, A[1] * 0.58, A[2] * 0.9], p: [0, YC - 0.2, 0] }), b.std('#f2e6d8', { rough: 0.7, double: true, name: 'white_matter' }));

  // Cerebellum: tucked under the back, with fine parallel folds.
  const cb = G.displace(G.sphere(1, 56, 36), (x, y, z) => Math.sin(y * 34 + nz(x * 3, y, z * 3) * 1.2) * 0.04 + nz2(x * 4, y * 4, z * 4) * 0.01);
  G.paint(cb, (x, y, z) => mix([0.78, 0.55, 0.45], [0.5, 0.32, 0.28], 0.5 + 0.5 * Math.sin(y * 34 + nz(x * 3, y, z * 3) * 1.2)));
  const cereb = b.part('cerebellum', root, { label: 'Cerebellum', info: 'The little brain at the back and underneath. It fine-tunes movement, balance and coordination, so you can walk, catch a ball and write without thinking about each muscle.' });
  b.add(cereb, G.at(cb, { s: [3.3, 2.3, 5.0] }), b.std('#ffffff', { rough: 0.6, coat: 0.2, name: 'cerebellum' }), { p: [-4.4, YC - 3.9, 0] });

  const stem = b.part('brainstem', root, { label: 'Brain stem', info: 'Joins the brain to the spinal cord. It controls breathing, heart rate and swallowing, which go on without you thinking, and every signal between brain and body passes through it.' });
  const stemR = (t) => 1.25 + 0.65 * Math.exp(-(((t - 0.28) / 0.13) ** 2)) - 0.3 * t;
  b.add(stem, G.sweep([[-0.6, YC - 2.2, 0], [-1.6, YC - 5.4, 0], [-2.4, YC - 8.4, 0], [-2.6, YC - 11.4, 0]], stemR, { seg: 20, radial: 18 }), b.std('#d9b6a0', { rough: 0.55, coat: 0.2, name: 'stem' }));

  // Deep structures
  const cc = b.part('corpus_callosum', root, { label: 'Corpus callosum', info: 'A thick band of about 200 million nerve fibres joining the left and right halves of the brain so they can share information.' });
  b.add(cc, G.at(G.sweep([[-3.5, YC + 0.6, 0], [-3.1, YC + 2.2, 0], [-1.2, YC + 3.0, 0], [1.4, YC + 2.8, 0], [3.2, YC + 1.7, 0], [3.5, YC + 0.5, 0]], (t) => 0.5 + 0.45 * Math.sin(t * Math.PI) ** 0.5 * 0.4, { seg: 24, radial: 10 }), { s: [1, 1, 2.6] }), b.std('#f6f0e6', { rough: 0.5, coat: 0.2, name: 'callosum' }));
  const vent = b.part('ventricles', root, { label: 'Ventricles', info: 'Four connected chambers filled with clear fluid that cushions the brain and carries away waste. The two big ones curve like a butterfly.' });
  for (const s of [-1, 1]) {
    b.add(vent, G.sweep([[2.6, YC + 1.2, s * 0.9], [0.8, YC + 1.7, s * 1.3], [-1.6, YC + 1.2, s * 1.9], [-3.0, YC - 0.2, s * 2.4], [-2.4, YC - 1.8, s * 3.2]], (t) => 0.5 - 0.25 * t, { seg: 16, radial: 8 }), b.std('#7fc0e8', { alpha: 0.65, rough: 0.1, double: true, name: 'fluid' }));
  }
  const thal = b.part('thalamus', root, { label: 'Thalamus', info: 'A relay station deep in the middle. Nearly all signals from the senses stop here first and are passed on to the right part of the cortex.' });
  for (const s of [-1, 1]) b.add(thal, G.at(G.blob(1, { seed: 3, amp: 0.05, ws: 20, hs: 14, squash: [1.4, 0.95, 0.85] }), { p: [-0.1, YC - 0.3, s * 0.9] }), b.std('#c9885e', { rough: 0.5, coat: 0.2, name: 'thalamus' }));
  const hyp = b.part('hypothalamus', root, { label: 'Hypothalamus and pituitary', info: 'The hypothalamus, no bigger than an almond, keeps body temperature, hunger and thirst in balance. It controls the pea-sized pituitary gland, which releases hormones.' });
  b.add(hyp, G.blob(0.9, { seed: 4, amp: 0.05, ws: 16, hs: 12, squash: [1, 0.75, 0.85] }), b.std('#d98d6a', { rough: 0.5, name: 'hypothalamus' }), { p: [1.3, YC - 1.9, 0] });
  b.add(hyp, G.sweep([[1.4, YC - 2.5, 0], [1.7, YC - 3.5, 0]], 0.17, { seg: 4, radial: 8 }), b.std('#e8c7a8', { rough: 0.5, name: 'stalk' }));
  b.add(hyp, G.blob(0.62, { seed: 6, amp: 0.04, ws: 14, hs: 10, squash: [1, 0.8, 1.15] }), b.std('#e4b04a', { rough: 0.45, coat: 0.2, name: 'pituitary' }), { p: [1.7, YC - 3.9, 0] });
  const hip = b.part('hippocampus', root, { label: 'Hippocampus', info: 'A curled structure shaped like a seahorse, one in each temporal lobe. It turns short-term experiences into long-term memories and helps you find your way around.' });
  for (const s of [-1, 1]) b.add(hip, G.sweep([[-2.6, YC - 0.7, s * 3.3], [-1.2, YC + 0.1, s * 3.7], [0.6, YC - 0.4, s * 3.9], [1.9, YC - 1.6, s * 3.5], [2.5, YC - 2.2, s * 3.0]], (t) => 0.62 - 0.3 * t, { seg: 20, radial: 10 }), b.std('#d8573e', { rough: 0.45, coat: 0.3, name: 'hippocampus' }));

  // ---- animations: the stem rocks a little so the brain can be seen from different sides on the stand, nothing else moves
}

const P = (pts) => pts.map(([x, y, z]) => [x * 0.01, (YC + y) * 0.01, z * 0.01]);
const SIGNAL = P([[-2.6, -11.5, 0], [-2.4, -8.4, 0], [-1.6, -5.4, 0], [-0.6, -2.2, 0], [-0.1, -0.3, 0.9], [-0.5, 2.5, 1.5], [-1.0, 5.0, 2.0]]);
const SIGNAL_2 = P([[-2.6, -11.5, 0], [-2.4, -8.4, 0], [-1.6, -5.4, 0], [-0.6, -2.2, 0], [-0.1, -0.3, -0.9], [-0.5, 2.5, -1.5], [-1.0, 5.0, -2.0]]);
const shell = ['part_frontal_lobe', 'part_parietal_lobe', 'part_temporal_lobe', 'part_occipital_lobe', 'part_white_matter', 'part_cerebellum'];

export const actions = [
  { id: 'cutaway', label: 'Cut down the middle', description: 'Removes the near half of the brain so the corpus callosum, thalamus, hippocampus, ventricles and pituitary can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'think', label: 'Think', description: 'The frontal and parietal lobes glow, the areas that plan, decide and put together what the senses report.', parts: ['part_frontal_lobe', 'part_parietal_lobe'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_frontal_lobe' }, { id: 'glow_pulse', part: 'part_parietal_lobe' }] },
  { id: 'sense_signal', label: 'Follow a signal', description: 'Dots rise from the spinal cord through the brain stem to the thalamus and on to the cortex, the route a touch signal takes.', parts: ['part_brainstem', 'part_thalamus', 'part_parietal_lobe'], durationSec: 2.5, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_brainstem', params: { path: SIGNAL, speed: 0.13 } }, { id: 'electron_flow', part: 'part_thalamus', params: { path: SIGNAL_2, speed: 0.13 } }] },
  { id: 'memory', label: 'Make a memory', description: 'The hippocampus glows. It is where a new experience is turned into a long-term memory.', parts: ['part_hippocampus'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_hippocampus' }] },
];
