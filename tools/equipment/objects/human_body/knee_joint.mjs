import { boneBetween } from '../../bones.mjs';
import { displayStand, pivotAt } from '../../anatomy.mjs';

// The right knee from the front, one unit is a centimetre. Thigh bone above, shin bone and the thin fibula below, the
// kneecap in front, and the cartilage, menisci and four ligaments that hold it together.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A knee joint with the femur, tibia, fibula and kneecap, the cartilage and the two menisci, the four ligaments and the tendons. Bend it, kick, and light up the ligaments that stop it from collapsing.',
};

const K = 33;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const bone = b.std('#ece3cc', { rough: 0.62, coat: 0.15, name: 'bone' });
  const lig = b.std('#efe9d8', { rough: 0.5, coat: 0.25, name: 'ligament' });

  const st = displayStand(b, { radius: 14, top: 4, z: -7 });
  b.add(st, G.cyl(0.9, 0.9, 30, 12), 'steel', { p: [0, 17, -7] });

  // Pivots at the centre of the joint: the lower leg and the things attached to it swing together.
  const KNEE = [0, K, -0.2];
  const lower = pivotAt(b, root, 'tibia', KNEE);
  const fibulaP = pivotAt(b, root, 'fibula', KNEE);
  const menisciP = pivotAt(b, root, 'menisci', KNEE);
  const tendonP = pivotAt(b, root, 'patellar_tendon', KNEE);
  const patellaP = pivotAt(b, root, 'patella', KNEE);
  const aclP = pivotAt(b, root, 'acl', KNEE);
  const pclP = pivotAt(b, root, 'pcl', KNEE);
  const mclP = pivotAt(b, root, 'mcl', KNEE);
  const lclP = pivotAt(b, root, 'lcl', KNEE);

  const femur = b.part('femur', root, { label: 'Femur', info: 'The thigh bone, the longest and strongest bone in the body. Its lower end has two rounded knuckles, the condyles, that roll on the shin bone.' });
  b.add(femur, boneBetween(G, [0.4, K + 31, 0], [0, K + 5, 0], 1.7, 3.3), bone);
  for (const s of [-1, 1]) b.add(femur, G.blob(1, { seed: 3 + s, amp: 0.03, ws: 20, hs: 14, squash: [3.2, 3.5, 4.2] }), bone, { p: [s * 3.1, K + 0.6, -0.2] });
  b.add(femur, G.blob(1, { seed: 9, amp: 0.02, ws: 14, hs: 10, squash: [2.6, 2.0, 2.6] }), bone, { p: [0, K + 5.2, 0.8] });
  const cart = b.part('articular_cartilage', root, { label: 'Articular cartilage', info: 'A smooth, slippery layer, a few millimetres thick, on the ends of the bones. It lets them glide with very little friction and absorbs some of the shock.' });
  for (const s of [-1, 1]) b.add(cart, G.at(G.hemi(1, 20, 8), { r: [Math.PI, 0, 0], s: [3.3, 3.7, 4.3], p: [s * 3.1, K + 0.5, -0.2] }), b.std('#bfe6ee', { alpha: 0.78, rough: 0.12, coat: 0.6, double: true, name: 'cartilage' }));

  const tibia = b.part('tibia', lower.inner, { label: 'Tibia', info: 'The shin bone. Its flat top, the plateau, takes the whole weight of the body. The bump at the front, the tibial tuberosity, is where the kneecap tendon attaches.' });
  b.add(tibia, G.at(G.rbox(10.8, 1.9, 7.8, 0.7, 2), {}), bone, { p: [0, K - 1.6, -0.2] });
  b.add(tibia, boneBetween(G, [0, K - 2.4, -0.2], [0, 4, 0], 1.7, 2.4), bone);
  b.add(tibia, G.blob(1, { seed: 6, amp: 0.05, ws: 12, hs: 10, squash: [1.0, 2.2, 1.0] }), bone, { p: [0, K - 6.6, 3.3] });
  for (const s of [-1, 1]) b.add(tibia, G.cone(0.8, 1.2, 8), bone, { p: [s * 0.9, K - 0.4, -0.2] });

  const fibula = b.part('fibula', fibulaP.inner, { label: 'Fibula', info: 'The thin bone beside the shin bone. It carries little weight but anchors muscles and the outer ligament, and forms the outer part of the ankle.' });
  b.add(fibula, G.blob(1, { seed: 2, amp: 0.05, ws: 12, hs: 10, squash: [1.1, 1.3, 1.1] }), bone, { p: [6.6, K - 4.4, -0.7] });
  b.add(fibula, boneBetween(G, [6.4, K - 5.4, -0.8], [6.0, 5, -0.6], 0.6, 1.1), bone);

  const men = b.part('menisci', menisciP.inner, { label: 'Menisci', info: 'Two C-shaped pads of tough cartilage on the shin bone. They deepen the sockets for the femur, spread the load and act as shock absorbers. A torn meniscus is a common sports injury.' });
  const mm = b.std('#e8d9b4', { rough: 0.45, coat: 0.3, name: 'meniscus' });
  b.add(men, G.at(G.torus(2.6, 0.85, 8, 22, Math.PI * 1.65), { r: [Math.PI / 2, 0, 0], s: [1, 1, 0.6] }), mm, { p: [-3.3, K - 0.5, -0.2] });
  b.add(men, G.at(G.torus(2.5, 0.85, 8, 22, Math.PI * 1.65), { r: [Math.PI / 2, Math.PI, 0], s: [1, 1, 0.6] }), mm, { p: [3.3, K - 0.5, -0.2] });

  const patella = b.part('patella', patellaP.inner, { label: 'Kneecap', info: 'A small flat bone inside the big tendon at the front of the knee. It works like a pulley and makes the thigh muscle more powerful when you straighten your leg.' });
  b.add(patella, G.blob(1, { seed: 12, amp: 0.04, ws: 16, hs: 12, squash: [2.5, 2.9, 1.5] }), bone, { p: [0, K + 2.6, 4.9] });
  const qt = b.part('quadriceps_tendon', root, { label: 'Thigh muscle and tendon', info: 'The big muscle at the front of the thigh, the quadriceps, joins a strong tendon that passes over the kneecap. When the muscle tightens it pulls the leg straight.' });
  b.add(qt, G.sweep([[0, K + 21, 3.6], [0, K + 14, 4.4], [0, K + 7.4, 4.9]], (t) => 2.5 - 1.7 * t * t, { seg: 18, radial: 14 }), b.std('#a63a3a', { rough: 0.55, coat: 0.3, name: 'muscle' }));
  b.add(qt, G.at(G.rbox(3.8, 6.6, 0.9, 0.3, 1), {}), lig, { p: [0, K + 6.4, 5.5] });
  const pt = b.part('patellar_tendon', tendonP.inner, { label: 'Patellar tendon', info: 'Joins the bottom of the kneecap to the shin bone. A tap on it with a hammer makes the leg kick, the knee-jerk reflex.' });
  b.add(pt, G.at(G.rbox(2.6, 7.4, 0.9, 0.3, 1), {}), lig, { p: [0, K - 1.6, 4.6] });

  const acl = b.part('acl', aclP.inner, { label: 'Anterior cruciate ligament', info: 'A strong cord in the middle of the knee that runs from the back of the femur to the front of the tibia. It stops the shin sliding forward, and is the ligament most often torn in football and skiing.' });
  b.add(acl, G.sweep([[1.4, K + 3.6, -1.6], [0.6, K + 1.5, 0], [-0.4, K - 0.9, 1.4]], 0.5, { seg: 8, radial: 8 }), lig);
  const pcl = b.part('pcl', pclP.inner, { label: 'Posterior cruciate ligament', info: 'Crosses behind the ACL and stops the shin sliding backward. The two cross like the letter X, which is why they are called cruciate, from the Latin for cross.' });
  b.add(pcl, G.sweep([[-1.4, K + 3.6, 1.4], [-0.5, K + 1.5, 0], [0.5, K - 0.9, -1.6]], 0.55, { seg: 8, radial: 8 }), b.std('#e2dbc4', { rough: 0.5, coat: 0.25, name: 'ligament_b' }));
  const mcl = b.part('mcl', mclP.inner, { label: 'Medial collateral ligament', info: 'A broad band on the inner side that stops the knee bending inwards.' });
  b.add(mcl, G.at(G.rbox(1.4, 9, 0.5, 0.2, 1), {}), lig, { p: [-5.9, K - 1.2, 0.9] });
  const lcl = b.part('lcl', lclP.inner, { label: 'Lateral collateral ligament', info: 'A thin cord on the outer side that runs from the femur to the fibula and stops the knee bending outwards.' });
  b.add(lcl, G.sweep([[6.4, K + 1.8, 0.8], [6.7, K - 1.6, 0.8], [6.9, K - 4.0, 0.2]], 0.34, { seg: 8, radial: 8 }), lig);

  const T = 2.4;
  const up = (a) => [[0, [0, 0, 0]], [1.2, [a, 0, 0]], [T, [0, 0, 0]]];
  b.clip('bend', [
    { node: lower.pivot, rotate: [[0, [0, 0, 0]], [1.5, [1.15, 0, 0]]] },
    { node: fibulaP.pivot, rotate: [[0, [0, 0, 0]], [1.5, [1.15, 0, 0]]] },
    { node: menisciP.pivot, rotate: [[0, [0, 0, 0]], [1.5, [1.15, 0, 0]]] },
    { node: tendonP.pivot, rotate: [[0, [0, 0, 0]], [1.5, [1.15, 0, 0]]] },
    { node: patellaP.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0.7, 0, 0]]] },
    { node: aclP.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0.55, 0, 0]]] },
    { node: pclP.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0.4, 0, 0]]] },
    { node: mclP.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0.35, 0, 0]]] },
    { node: lclP.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0.35, 0, 0]]] },
  ]);
  const cyc = (a) => [[0, [0, 0, 0]], [0.8, [a, 0, 0]], [1.6, [0, 0, 0]]];
  b.clip('kick', [
    { node: lower.pivot, rotate: cyc(1.0) }, { node: fibulaP.pivot, rotate: cyc(1.0) }, { node: menisciP.pivot, rotate: cyc(1.0) }, { node: tendonP.pivot, rotate: cyc(1.0) },
    { node: patellaP.pivot, rotate: cyc(0.6) }, { node: aclP.pivot, rotate: cyc(0.5) }, { node: pclP.pivot, rotate: cyc(0.35) }, { node: mclP.pivot, rotate: cyc(0.3) }, { node: lclP.pivot, rotate: cyc(0.3) },
  ]);
}

export const actions = [
  { id: 'bend', label: 'Bend the knee', description: 'The shin swings back about the knee, the kneecap slides down over the end of the femur and the ligaments twist. Reverse it to straighten the leg.', parts: ['part_tibia', 'part_fibula', 'part_patella', 'part_menisci'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'kick', label: 'Kick', description: 'The lower leg swings back and forth about the knee, the way it does in each step of a walk.', parts: ['part_tibia', 'part_fibula', 'part_patella'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'ligaments', label: 'Show the ligaments', description: 'The four ligaments glow: the crossed pair in the middle and the two on the sides that stop the knee bending the wrong way.', parts: ['part_acl', 'part_pcl', 'part_mcl', 'part_lcl'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_acl' }, { id: 'glow_pulse', part: 'part_pcl' }, { id: 'glow_pulse', part: 'part_mcl' }, { id: 'glow_pulse', part: 'part_lcl' }] },
];
