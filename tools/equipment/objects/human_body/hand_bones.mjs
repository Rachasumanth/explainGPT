import { FINGERS, boneBetween, carpalsGeo } from '../../bones.mjs';

// The bones of an adult right hand seen from the palm side, one unit is a centimetre, true size (19 cm from wrist to fingertip).
// The hand stands on its forearm bones, fingers up. 27 bones: 8 carpals, 5 metacarpals and 14 phalanges. The finger joints
// bend, so the hand can make a fist or spread.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'The 27 bones of the hand: eight small wrist bones, five long bones of the palm and the finger bones, three in each finger and two in the thumb. Make a fist, spread the fingers, and see where each finger joint bends.',
};

const WY = 9;
const NAMES = { thumb: 'Thumb', index: 'Index finger', middle: 'Middle finger', ring: 'Ring finger', little: 'Little finger' };
const INFO = {
  thumb: 'The thumb has only two finger bones (phalanges), proximal and distal, and a metacarpal that swings round at the wrist, which is why the thumb can touch each of the other fingers. It is what lets us grip and hold tools. About half the use of the hand is due to the thumb.',
  index: 'The pointing finger. Its three phalanges, proximal, middle and distal, are joined by hinge joints that only bend one way. It is the finger with the finest control, and takes the force in a pinch.',
  middle: 'The longest finger, with the longest metacarpal and phalanges. The three finger bones are joined by two hinge joints (the knuckle in the middle, and one near the tip) and the knuckle joint at the base.',
  ring: 'The ring finger shares the long muscle tendons with the little finger, which is why it is hard to bend it without moving its neighbours. The three phalanges get shorter towards the tip.',
  little: 'The smallest finger, with the shortest bones, but it matters a lot for a firm grip: it holds a tool against the palm. Its metacarpal can swing a little towards the thumb.',
};

export async function build(b) {
  const { G } = b;
  const bone = b.std('#d6cbb0', { rough: 0.62, coat: 0.15, name: 'bone' });
  const base = b.part('stand', b.root, { label: 'Stand', info: 'A round base that holds the forearm bones upright.', fixed: true });
  b.add(base, G.rcyl(8, 1.2, 0.35, 36), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 0.6, 0] });
  const hand = b.group('', b.root, { p: [0, WY, 0], r: [0, 0, Math.PI] });

  const fa = b.part('forearm_ends', hand, { label: 'Radius and ulna', info: 'The two bones of the forearm. The radius, on the thumb side, is the one that makes the wrist joint with the wrist bones. The ulna is on the little-finger side. Only about 8 cm of each is shown.' });
  b.add(fa, boneBetween(G, [2.2, 0.2, 0], [2.0, 8.2, 0.2], 1.0, 1.55), bone);
  b.add(fa, boneBetween(G, [-1.8, 0.4, -0.4], [-2.1, 8.2, -0.5], 0.7, 1.0), bone);

  const cp = b.part('carpals', hand, { label: 'Carpals (wrist bones)', info: 'Eight small, roundish bones in two rows of four: scaphoid, lunate, triquetrum and pisiform, then trapezium, trapezoid, capitate and hamate. They let the wrist bend and twist, and the scaphoid is the one broken most often in a fall on the hand.' });
  b.add(cp, carpalsGeo(G, 1), bone);

  const mc = b.part('metacarpals', hand, { label: 'Metacarpals (palm bones)', info: 'Five long bones fanning out from the wrist to the knuckles, forming the frame of the palm. The knuckles you see when you make a fist are their heads. The numbers go from the thumb, first, to the little finger, fifth.' });
  const mcs = [];
  const fingerData = [];
  for (const f of FINGERS) {
    let p = [f.x, -2.6, f.z];
    let a = f.tilt;
    const lens = [f.meta, ...f.ph.filter(Boolean)];
    const pts = [p];
    lens.forEach((l) => { p = [p[0] + Math.sin(a) * l, p[1] - Math.cos(a) * l, p[2]]; pts.push(p); });
    mcs.push(boneBetween(G, pts[0], pts[1], 0.42, 0.55));
    fingerData.push({ f, pts, a: f.tilt });
  }
  b.add(mc, G.merge(mcs), bone);

  const joints = [];
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  for (const { f, pts } of fingerData) {
    const name = f.name === 'thumb' ? 'thumb' : `${f.name}_finger`;
    // The part holds the geometry in hand coordinates, its pivot sits at the knuckle (end of the metacarpal).
    const mv = b.moving(name, hand, { at: pts[1], label: NAMES[f.name], info: INFO[f.name] });
    b.add(mv.part, G.sphere(0.5, 8, 6), bone, { p: pts[1] });
    b.add(mv.part, boneBetween(G, pts[1], pts[2], 0.3, 0.45), bone);
    const j2 = b.group(`pivot_${name}_b`, mv.part, { p: pts[2] });
    b.add(j2, boneBetween(G, [0, 0, 0], sub(pts[3], pts[2]), 0.28, 0.4), bone);
    let j3 = null;
    if (pts.length > 4) {
      j3 = b.group(`pivot_${name}_c`, j2, { p: sub(pts[3], pts[2]) });
      b.add(j3, boneBetween(G, [0, 0, 0], sub(pts[4], pts[3]), 0.25, 0.36), bone);
    }
    joints.push({ mcp: mv.pivot, pip: j2, dip: j3, f });
  }

  const fist = (k) => joints.flatMap(({ mcp, pip, dip, f }) => {
    const thumb = f.name === 'thumb';
    const tr = [
      { node: mcp, rotate: [[0, [0, 0, 0]], [1.2, [thumb ? -0.5 : -1.35, 0, 0]], [2.4, [0, 0, 0]]].map(([t, v]) => [t * k, v]) },
      { node: pip, rotate: [[0, [0, 0, 0]], [1.2, [thumb ? -0.6 : -1.7, 0, 0]], [2.4, [0, 0, 0]]].map(([t, v]) => [t * k, v]) },
    ];
    if (dip) tr.push({ node: dip, rotate: [[0, [0, 0, 0]], [1.2, [-1.0, 0, 0]], [2.4, [0, 0, 0]]].map(([t, v]) => [t * k, v]) });
    return tr;
  });
  b.clip('fist', fist(1));
  const spread = [-0.0, -0.18, 0, 0.12, 0.26];
  b.clip('spread', joints.map(({ mcp }, i) => ({ node: mcp, rotate: [[0, [0, 0, 0]], [1.2, [0, 0, [0.5, 0.14, 0, -0.14, -0.3][i]]], [2.4, [0, 0, 0]]] })));
  b.clip('wave', joints.flatMap(({ mcp, pip }, i) => [
    { node: mcp, rotate: [[0, [0, 0, 0]], [0.3 + i * 0.25, [0, 0, 0]], [0.8 + i * 0.25, [-0.9, 0, 0]], [1.4 + i * 0.25, [0, 0, 0]], [3, [0, 0, 0]]] },
    { node: pip, rotate: [[0, [0, 0, 0]], [0.3 + i * 0.25, [0, 0, 0]], [0.8 + i * 0.25, [-1.0, 0, 0]], [1.4 + i * 0.25, [0, 0, 0]], [3, [0, 0, 0]]] },
  ]));
}

const fingers = ['part_thumb', 'part_index_finger', 'part_middle_finger', 'part_ring_finger', 'part_little_finger'];
export const actions = [
  { id: 'fist', label: 'Make a fist', description: 'All the fingers bend at the knuckle and the two finger joints and curl into the palm, and then open again. The thumb has only one joint beyond the knuckle.', parts: fingers, durationSec: 2.4, loop: true, reversible: true },
  { id: 'spread', label: 'Spread the fingers', description: 'The fingers fan apart at the knuckles, and return. Each knuckle joint can move sideways as well as bend, but the middle and tip joints can only bend.', parts: fingers, durationSec: 2.4, loop: true, reversible: true },
  { id: 'wave', label: 'Ripple the fingers', description: 'The fingers bend one after the other, from the thumb to the little finger, like fingers drumming on a table.', parts: fingers, durationSec: 3, loop: true, reversible: true },
];
