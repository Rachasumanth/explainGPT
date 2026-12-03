// An orb web strung between two plant stems, one unit is a centimetre: the web is 44 cm across and hangs in a vertical plane (X-Y), 26 cm above the ground,
// with 24 radial threads and a spiral of sticky thread with dew drops. A spider sits at the hub and a fly is caught on the lower right. In the
// 'catch' clip the web shivers and the spider runs along a radial thread to the fly.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A round spider web held between two plant stems, with straight radial threads, a spiral of sticky thread covered in dew drops, a spider at the middle and a caught fly. Make the web shiver and watch the spider run out to wrap up its meal.',
};

const CY = 30;
const SPOKES = 24;
const FLY = { ang: -0.7, r: 13 };

export async function build(b) {
  const { G } = b;
  const base = b.part('stems', b.root, { label: 'Plant stems', info: 'Two stalks of a plant that the spider has anchored the web to. The spider first floats a thread on the wind until it sticks to something, and then builds the frame from that bridge.', fixed: true });
  b.add(base, G.rcyl(16, 1.4, 0.5, 36), b.std('#4a5a35', { rough: 1, name: 'meadow' }), { p: [0, 0.7, 0] });
  const stemMat = b.std('#6a8a3a', { rough: 0.8, name: 'web_stem' });
  b.add(base, G.sweep([[-17, 1, 0], [-17.4, 14, 0], [-17.8, 30, 0], [-17.5, 43, 0], [-16.5, 50, 0]], 0.6, { seg: 24, radial: 8 }), stemMat);
  b.add(base, G.sweep([[17, 1, 0], [17.4, 16, 0], [17.8, 32, 0], [17.5, 45, 0], [16.5, 52, 0]], 0.6, { seg: 24, radial: 8 }), stemMat);
  const leaf = [[0, 0], [1.2, 1.2], [3.8, 1.8], [6, 0], [3.8, -1.8], [1.2, -1.2]];
  b.add(base, G.merge([[-17.4, 16, 1], [-17.8, 34, -1], [17.4, 20, -1], [17.8, 38, 1]].map(([x, y, s], i) => G.at(G.extrudeB(leaf, 0.12, { bevel: 0.04 }), { p: [x, y, 0], r: [0.2, s > 0 ? 0 : Math.PI, 0.6 * (i % 2 ? 1 : -1)] }))), b.std('#4f9a3a', { rough: 0.7, double: true, name: 'web_leaf' }));

  const web = b.moving('web', b.root, { at: [0, CY, 0], label: 'Web', info: 'The whole net. The spider makes it from silk, a protein thread spun from glands at the tip of its body. Silk is thinner than hair yet, weight for weight, stronger than steel.' });
  const silk = b.std('#aab4bc', { rough: 0.4, name: 'web_silk' });
  const frame = b.part('frame_threads', web.part, { label: 'Frame and radial threads', info: 'The strong, dry threads that make the skeleton of the web: a frame round the edge, and straight spokes from the middle. They are not sticky, so the spider can walk on them without being caught.' });
  const frameGeo = [];
  const R = (a) => 21 + 0.8 * Math.sin(a * 2);
  frameGeo.push(G.sweep(Array.from({ length: SPOKES + 1 }, (_, i) => { const a = (i / SPOKES) * Math.PI * 2; return [Math.cos(a) * R(a), CY + Math.sin(a) * R(a), 0]; }), 0.12, { seg: 96, radial: 5 }));
  for (let i = 0; i < SPOKES; i++) { const a = (i / SPOKES) * Math.PI * 2; frameGeo.push(G.sweep([[0, CY, 0], [Math.cos(a) * R(a) * 0.5, CY + Math.sin(a) * R(a) * 0.5, 0.0], [Math.cos(a) * R(a), CY + Math.sin(a) * R(a), 0]], 0.1, { seg: 4, radial: 4 })); }
  frameGeo.push(G.sweep([[-17.4, 28, 0], [-20, 29, 0], [-21.5, CY, 0]], 0.18, { seg: 8, radial: 5 }), G.sweep([[17.4, 31, 0], [20, 30.5, 0], [21.5, CY, 0]], 0.18, { seg: 8, radial: 5 }));
  b.add(frame, G.merge(frameGeo), silk);
  const spiral = b.part('spiral_thread', web.part, { label: 'Sticky spiral', info: 'A thread coated with tiny drops of glue, laid in a spiral from the outside inwards. Insects that blunder into it stick fast. The spider takes care to walk only on the dry spokes.' });
  const pts = [];
  const turns = 11;
  for (let i = 0; i <= turns * 96; i++) { const t = i / (turns * 96); const a = t * turns * Math.PI * 2; const r = 3.4 + (1 - t) * 17.5; pts.push([Math.cos(a) * r * (1 + 0.04 * Math.sin(a * 3)), CY + Math.sin(a) * r * (1 + 0.04 * Math.sin(a * 3)), 0.05]); }
  b.add(spiral, G.sweep(pts, 0.07, { seg: turns * 96, radial: 4 }), b.std('#b9c4cc', { rough: 0.3, name: 'web_sticky' }));
  const dew = b.part('dew_drops', web.part, { label: 'Dew drops', info: 'Drops of dew sit like beads on the spiral thread. Water pulls itself into balls because of surface tension, and it clings to the silk. In the morning sun the drops sparkle and make the web easy to see.' });
  const drops = [];
  for (let i = 0; i < 130; i++) { const t = (i + 0.5) / 130; const a = t * turns * Math.PI * 2; const r = 3.4 + (1 - t) * 17.5; drops.push(G.at(G.sphere(0.2, 7, 5), { p: [Math.cos(a) * r * (1 + 0.04 * Math.sin(a * 3)), CY + Math.sin(a) * r * (1 + 0.04 * Math.sin(a * 3)), 0.05] })); }
  b.add(dew, G.merge(drops), b.std('#cfe8ff', { alpha: 0.55, rough: 0.05, coat: 0.5, name: 'dew' }));

  const fx = Math.cos(FLY.ang) * FLY.r;
  const fy = CY + Math.sin(FLY.ang) * FLY.r;
  const fly = b.moving('fly', web.part, { at: [fx, fy, 0.3], label: 'Caught fly', info: 'A fly that has flown into the sticky spiral. It struggles, and its buzzing shakes the threads, which tells the spider that dinner has arrived.' });
  b.add(fly.part, G.blob(1, { seed: 3, amp: 0.08, ws: 10, hs: 8, squash: [1.6, 0.75, 0.75] }), b.std('#1f2226', { rough: 0.4, coat: 0.3, name: 'fly_body' }), { p: [fx, fy, 0.3], r: [0, 0, 0.5] });
  b.add(fly.part, G.merge([-1, 1].map((s) => G.sphere(1, 8, 6).scale(1.2, 0.04, 0.5).translate(fx - 0.2, fy + s * 0.8, 0.6))), b.std('#d3dce6', { alpha: 0.6, rough: 0.2, double: true, name: 'fly_wing' }));

  const sp = b.moving('spider', web.part, { at: [0, CY - 0.8, 0.4], label: 'Spider', info: 'An orb-weaver spider. It has eight legs, and two body parts, not three like an insect: the front part with the eyes and legs, and the abdomen at the back, which makes the silk. It waits at the hub with its feet on the spokes, feeling for shakes.' });
  b.add(sp.part, G.blob(1, { seed: 5, amp: 0.05, ws: 14, hs: 10, squash: [1.6, 2.1, 1.3] }), b.std('#6a4a2a', { rough: 0.8, name: 'spider_abdomen' }), { p: [0, CY - 2.2, 0.4] });
  b.add(sp.part, G.blob(1, { seed: 6, amp: 0.05, ws: 10, hs: 8, squash: [1.1, 1.1, 0.9] }), b.std('#4a3320', { rough: 0.8, name: 'spider_head' }), { p: [0, CY - 0.1, 0.4] });
  const legs = [];
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const dy = -0.9 + k * 0.6; legs.push(G.sweep([[s * 0.5, CY + dy * 0.5, 0.4], [s * 2.6, CY + dy * 0.5 + 1.4 - k * 0.2, 0.5], [s * 4.4, CY + dy * 2 - 0.5 - k * 1.1, 0.35]], 0.2, { seg: 8, radial: 5 })); }
  b.add(sp.part, G.merge(legs), b.std('#3a2a1c', { rough: 0.7, name: 'spider_leg' }));
  b.add(sp.part, G.merge([-0.25, 0.25].map((x) => G.sphere(0.12, 6, 5).translate(x, CY + 0.35, 0.95))), b.std('#101010', { rough: 0.2, coat: 0.5, name: 'spider_eye' }));

  const T = 4;
  const sx = fx * 0.78;
  const sy = fy - (CY - 0.8) - 0.0;
  b.clip('catch', [
    { node: web.pivot, rotate: [[0, [0, 0, 0]], [0.15, [0, 0.05, 0.015]], [0.3, [0, -0.05, -0.015]], [0.45, [0, 0.04, 0.012]], [0.6, [0, -0.04, -0.012]], [0.8, [0, 0, 0]], [T, [0, 0, 0]]] },
    { node: fly.pivot, rotate: [[0, [0, 0, 0]], [0.1, [0.5, 0, 0.3]], [0.2, [-0.5, 0, -0.3]], [0.3, [0.5, 0, 0.3]], [0.4, [-0.5, 0, -0.3]], [0.8, [0, 0, 0]], [T, [0, 0, 0]]] },
    { node: sp.pivot, move: [[0, [0, 0, 0]], [0.8, [0, 0, 0]], [2.4, [sx, sy + 0.8, 0]], [3.0, [sx, sy + 0.8, 0]], [T, [0, 0, 0]]], rotate: [[0, [0, 0, 0]], [0.8, [0, 0, 0]], [1.0, [0, 0, Math.atan2(sy, sx) + Math.PI / 2 - Math.PI]], [3.0, [0, 0, Math.atan2(sy, sx) - Math.PI / 2 + Math.PI]], [3.4, [0, 0, 0]], [T, [0, 0, 0]]] },
  ]);
  b.clip('shiver', [{ node: web.pivot, rotate: [[0, [0, 0, 0]], [0.2, [0, 0.04, 0.01]], [0.4, [0, -0.04, -0.01]], [0.6, [0, 0.03, 0.008]], [0.8, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'catch', label: 'Catch the fly', description: 'The fly struggles and the web shivers. The spider feels the shaking in its feet, runs along a spoke to the fly, and then goes back to the middle.', parts: ['part_web', 'part_fly', 'part_spider'], durationSec: 4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'shiver', label: 'Shiver in the breeze', description: 'The whole web sways a little, as a breeze or a small insect would set it moving.', parts: ['part_web', 'part_frame_threads', 'part_spiral_thread'], durationSec: 0.8, loop: true, reversible: true },
  { id: 'sparkle', label: 'Sparkle with dew', description: 'The dew drops on the sticky spiral glint, as they do on a sunny morning.', parts: ['part_dew_drops', 'part_spiral_thread'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_dew_drops' }] },
];
