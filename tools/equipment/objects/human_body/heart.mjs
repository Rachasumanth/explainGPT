import { noise3 } from '../../kit.mjs';

// Human heart, front view, one unit is a centimetre. Each chamber is a wall with a lining inside it, so the cutaway
// shows the valves, the septum and the muscles that hold the valve flaps.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A human heart on a stand: four chambers, four valves, the big vessels and the arteries on its surface. Cut it open, watch it beat and follow the blood through it.',
};

const FLESH = [0.64, 0.2, 0.21];
const FAT = [0.86, 0.66, 0.34];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export async function build(b) {
  const { G } = b;
  const nz = noise3(5);
  const root = b.root;

  // Display stand
  const stand = b.part('stand', root, { label: 'Stand', info: 'A base that holds the model so every side can be seen.', fixed: true });
  b.add(stand, G.rcyl(7.5, 1.0, 0.25, 40), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 0.5, 0] });
  b.add(stand, G.cyl(0.9, 1.4, 3.6, 16), 'steel', { p: [1.5, 2.8, -1.0] });
  b.add(stand, G.rcyl(2.2, 0.5, 0.15, 24), 'steel', { p: [1.5, 4.8, -1.0] });

  // A pivot that scales about the centre of a group of parts, for the beat.
  const pivotAt = (name, c) => {
    const pivot = b.group(`pivot_${name}`, root, { p: c });
    return { pivot, inner: b.group('', pivot, { p: c.map((v) => 0 - v) }) };
  };
  const atria = pivotAt('atria', [0, 17, -1]);
  const ventricles = pivotAt('ventricles', [2.5, 11, 0]);

  // Chamber: outer wall (painted muscle) and a lining just inside it.
  const chamber = (parent, name, label, info, at, r, squash, rot, lining, seed) => {
    const part = b.part(name, parent, { label, info });
    const wall = G.blob(r, { seed, amp: 0.07, freq: 2.2, ws: 36, hs: 24, squash });
    G.paint(wall, (x, y, z) => mix(mix(FLESH, [0.5, 0.12, 0.16], nz(x * 0.3, y * 0.3, z * 0.3) * 0.5 + 0.5), FAT, Math.max(0, nz(x * 0.6 + 4, y * 0.6, z * 0.6)) * 0.3));
    b.add(part, wall, b.std('#ffffff', { rough: 0.5, coat: 0.3, double: true, name: 'muscle' }), { p: at, r: rot });
    const inner = G.blob(r * 0.86, { seed: seed + 1, amp: 0.05, freq: 2, ws: 28, hs: 18, squash });
    b.add(part, inner, b.std(lining, { rough: 0.35, coat: 0.5, double: true, name: 'lining' }), { p: at, r: rot });
    return part;
  };
  const RV = chamber(ventricles.inner, 'right_ventricle', 'Right ventricle', 'Pumps blood without oxygen to the lungs. Its wall is thin because the lungs are close and the pressure is low.', [-1.6, 11.3, 2.0], 4.1, [0.95, 1.35, 0.8], [0, 0, 0.12], '#6a74c4', 41);
  const LV = chamber(ventricles.inner, 'left_ventricle', 'Left ventricle', 'Pumps blood with oxygen to the whole body. It has the thickest wall of the four chambers because it has to push blood the furthest.', [3.4, 10.6, -0.4], 4.7, [0.92, 1.4, 0.95], [0, 0, 0.28], '#c23838', 43);
  const RA = chamber(atria.inner, 'right_atrium', 'Right atrium', 'Receives blood without oxygen from the body through the two venae cavae.', [-4.5, 16.2, 0.3], 3.2, [0.9, 1.05, 0.95], [0, 0, 0], '#6a74c4', 45);
  const LA = chamber(atria.inner, 'left_atrium', 'Left atrium', 'Receives blood with oxygen from the lungs through the pulmonary veins.', [3.9, 17.2, -2.6], 3.1, [1.1, 0.9, 0.95], [0, 0, 0], '#c23838', 47);
  // Auricles: the small ears on the front of the atria
  b.add(RA, G.blob(1.5, { seed: 2, amp: 0.1, ws: 16, hs: 12, squash: [1.2, 0.8, 0.7] }), b.std('#b04040', { rough: 0.5, double: true, name: 'auricle' }), { p: [-2.0, 18.6, 2.6], r: [0, 0, -0.5] });
  b.add(LA, G.blob(1.4, { seed: 3, amp: 0.1, ws: 16, hs: 12, squash: [1.3, 0.75, 0.7] }), b.std('#b04040', { rough: 0.5, double: true, name: 'auricle' }), { p: [3.8, 19.2, 1.6], r: [0, 0, 0.6] });

  // Septum, the wall between the two ventricles
  const septum = b.part('septum', ventricles.inner, { label: 'Septum', info: 'The muscular wall between the left and right sides. It keeps blood with oxygen apart from blood without.' });
  b.add(septum, G.blob(1, { seed: 9, amp: 0.05, ws: 24, hs: 16, squash: [0.7, 4.6, 3.6] }), b.std('#9a2f33', { rough: 0.5, coat: 0.3, name: 'septum' }), { p: [1.1, 10.8, 0], r: [0, 0, 0.18] });

  // Valves: a ring and three flaps each
  const valve = (name, label, info, at, r, rot, color) => {
    const v = b.part(name, root, { label, info });
    b.add(v, G.torus(r, r * 0.16, 8, 28), b.std('#e8dcc8', { rough: 0.5, name: 'valve_ring' }), { p: at, r: rot });
    for (let i = 0; i < 3; i++) {
      b.add(v, G.at(G.profile([[0, 0], [r * 0.95, 0.02]], { seg: 6, phiStart: (i * Math.PI * 2) / 3 + 0.08, phiLen: (Math.PI * 2) / 3 - 0.16 }), { r: [Math.PI / 2, 0, 0] }), b.std(color, { rough: 0.4, coat: 0.4, double: true, name: 'valve_flap' }), { p: at, r: rot });
    }
    return v;
  };
  valve('tricuspid_valve', 'Tricuspid valve', 'Three flaps between the right atrium and the right ventricle. They let blood through one way.', [-2.3, 14.0, 1.0], 1.35, [1.45, 0.1, 0.2], '#d8c6a8');
  valve('mitral_valve', 'Mitral valve', 'Two flaps between the left atrium and the left ventricle. They close when the ventricle squeezes, so blood goes out to the body and not back.', [3.2, 14.2, -1.3], 1.25, [1.45, -0.1, -0.15], '#d8c6a8');
  valve('aortic_valve', 'Aortic valve', 'Three cup-shaped flaps at the start of the aorta. They stop blood from falling back into the left ventricle.', [1.5, 16.2, 0.2], 1.0, [1.5, 0, 0.05], '#e8dcc8');
  valve('pulmonary_valve', 'Pulmonary valve', 'Three cups at the start of the pulmonary trunk, on the way to the lungs.', [-0.8, 16.0, 2.3], 0.95, [1.3, 0, -0.1], '#e8dcc8');

  // Chordae and the muscles that anchor them
  const chordae = b.part('chordae', ventricles.inner, { label: 'Papillary muscles and chordae', info: 'Small muscles pull on thin cords attached to the valve flaps so the flaps cannot flip back into the atrium.' });
  for (const [x0, x1, z, y0] of [[-2.3, -2.6, 1.4, 14.0], [3.2, 3.6, -1.0, 14.2]]) {
    for (const dx of [-0.5, 0.5]) {
      b.add(chordae, G.cone(0.45, 1.7, 8), b.std('#8a2a2e', { rough: 0.6, name: 'papillary' }), { p: [x1 + dx, y0 - 3.4, z + dx * 0.4], r: [Math.PI, 0, 0] });
      b.add(chordae, G.sweep([[x0 + dx * 0.8, y0 - 0.2, z], [x1 + dx * 0.9, y0 - 1.6, z + dx * 0.3], [x1 + dx, y0 - 2.7, z + dx * 0.4]], 0.05, { seg: 6, radial: 5 }), b.std('#efe6d2', { rough: 0.6, name: 'cord' }));
    }
  }

  // Great vessels
  const art = b.std('#c4302f', { rough: 0.5, coat: 0.25, name: 'artery' });
  const vein = b.std('#4a5fc0', { rough: 0.5, coat: 0.25, name: 'vein' });
  const aorta = b.part('aorta', root, { label: 'Aorta', info: 'The largest artery. It leaves the left ventricle, arches over the top of the heart and runs down the body. Three branches on the arch feed the head and arms.' });
  b.add(aorta, G.sweep([[1.6, 16.0, 0], [1.4, 20.5, -0.4], [2.6, 23.4, -1.4], [5.2, 23.0, -2.8], [6.6, 20.2, -3.2], [6.8, 14.0, -3.6]], 1.25, { seg: 36, radial: 16 }), art);
  for (const [x, z] of [[1.2, 0], [2.6, -1.3], [4.1, -2.4]]) b.add(aorta, G.sweep([[x, 23.0, z - 0.2], [x - 0.1, 25.2, z - 0.2]], 0.55, { seg: 4, radial: 10 }), art);
  const trunk = b.part('pulmonary_trunk', root, { label: 'Pulmonary trunk', info: 'The artery from the right ventricle. It splits into one branch for each lung and is the only artery that carries blood without oxygen.' });
  b.add(trunk, G.sweep([[-0.8, 16.0, 2.3], [-0.5, 19.0, 1.6], [-0.2, 20.8, 0.6]], 1.1, { seg: 12, radial: 14 }), vein);
  b.add(trunk, G.sweep([[-0.2, 20.8, 0.6], [-4, 21.8, -0.6], [-8.5, 21.4, -1.6]], 0.8, { seg: 12, radial: 12 }), vein);
  b.add(trunk, G.sweep([[-0.2, 20.8, 0.6], [3.5, 21.0, -0.8], [8.8, 20.0, -2.8]], 0.8, { seg: 12, radial: 12 }), vein);
  const svc = b.part('superior_vena_cava', root, { label: 'Superior vena cava', info: 'The big vein that brings blood from the head and arms down to the right atrium.' });
  b.add(svc, G.sweep([[-5.0, 18.0, 0], [-5.0, 24.5, -0.2]], 1.05, { seg: 6, radial: 14 }), vein);
  const ivc = b.part('inferior_vena_cava', root, { label: 'Inferior vena cava', info: 'The big vein that brings blood from the lower body up to the right atrium.' });
  b.add(ivc, G.sweep([[-4.9, 14.3, -0.3], [-4.8, 9.0, -1.4]], 1.15, { seg: 6, radial: 14 }), vein);
  const pv = b.part('pulmonary_veins', root, { label: 'Pulmonary veins', info: 'Four veins that carry blood with oxygen from the lungs to the left atrium. They are the only veins that carry blood with oxygen.' });
  for (const [y, z, s] of [[18.6, -3.4, 1], [16.2, -3.6, 1], [18.6, -3.4, -1], [16.2, -3.6, -1]]) b.add(pv, G.sweep([[s * 3.0 + 3.9, y, z], [s * 7.4 + 3.9, y + 0.6, z - 0.8]], 0.55, { seg: 5, radial: 10 }), art);

  const cor = b.part('coronary_arteries', root, { label: 'Coronary arteries', info: 'Arteries on the surface that feed the heart muscle itself. A blockage here causes a heart attack.' });
  b.add(cor, G.sweep([[1.3, 17.2, 2.9], [1.2, 14.2, 3.7], [1.4, 10.6, 4.3], [2.4, 6.9, 3.2]], 0.28, { seg: 22, radial: 8 }), art);
  b.add(cor, G.sweep([[-1.6, 17.5, 3.0], [-5.0, 16.0, 3.6], [-6.2, 12.4, 3.3], [-4.6, 8.4, 3.0]], 0.28, { seg: 22, radial: 8 }), art);
  b.add(cor, G.sweep([[3.2, 15.4, 3.4], [6.6, 13.6, 2.6], [7.0, 10.0, 1.6]], 0.24, { seg: 14, radial: 8 }), art);

  // ---- animations ----
  const T = 0.857;
  const sq = (s) => [s, s, s];
  b.clip('beat', [
    { node: atria.pivot, scale: [[0, sq(1)], [0.07, sq(0.93)], [0.2, sq(1)], [T, sq(1)]] },
    { node: ventricles.pivot, scale: [[0, sq(1)], [0.17, sq(1)], [0.3, sq(0.9)], [0.46, sq(1)], [T, sq(1)]] },
  ]);
}

// Route of the blood in metres of the model, the lungs sit in the gap between the trunk and the veins.
const cm = (pts) => pts.map(([x, y, z]) => [x * 0.01, y * 0.01, z * 0.01]);
const RIGHT = cm([[-5, 24, 0], [-5, 18, 0.2], [-4.5, 16, 0.4], [-2.3, 14, 1.0], [-1.8, 11.4, 2.0], [-1.0, 14.5, 2.2], [-0.8, 16.5, 2.3], [-0.3, 20.5, 0.8], [-8.4, 21.4, -1.5]]);
const LEFT = cm([[8.6, 20, -2.8], [6, 18.6, -3.4], [3.9, 17.2, -2.6], [3.2, 14.2, -1.3], [3.4, 10.6, -0.4], [2.2, 14.8, 0], [1.6, 17, 0], [1.4, 21, -0.4], [4.4, 23.4, -2.2], [6.6, 20, -3.2]]);
const shell = ['part_right_atrium', 'part_left_atrium', 'part_right_ventricle', 'part_left_ventricle'];

export const actions = [
  { id: 'beat', label: 'Beat', description: 'The heart beats at about 70 times a minute: the atria squeeze first, then the ventricles.', parts: ['part_right_atrium', 'part_left_atrium', 'part_right_ventricle', 'part_left_ventricle'], durationSec: 1.7, loop: true, reversible: true },
  { id: 'blood_flow', label: 'Blood flow', description: 'Dots follow the blood: in from the body to the right side, out to the lungs, back to the left side and out to the body.', parts: ['part_aorta', 'part_pulmonary_trunk', 'part_superior_vena_cava'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_right_atrium', params: { path: RIGHT, speed: 0.12 } }, { id: 'electron_flow', part: 'part_left_atrium', params: { path: LEFT, speed: 0.12 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the front of all four chambers to show the valves, the septum and the muscles inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
