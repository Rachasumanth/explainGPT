import { rod } from '../../mech.mjs';

// Six-wheeled Mars rover about the size of a small car, metres, facing +X. It is 3 m long, 2.8 m wide over the wheels
// and the mast reaches 2.2 m. The rocker-bogie suspension lets it climb over rocks as big as a wheel.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A Mars rover with six aluminium wheels on a rocker-bogie suspension, a warm electronics box, a mast with two cameras, a robot arm with a drill turret, a dish antenna and a nuclear power unit. Drive it, turn the mast, reach out the arm and look inside.',
};

const WR = 0.25;
const ZW = 1.05;
const WX = [1.15, 0.0, -1.15];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const dust = b.part('martian_soil', root, { label: 'Martian soil', info: 'Fine red dust and rock. It is red because of iron oxide, rust, in the soil. The ground here is a little firmer than a sand dune but still soft enough to leave tracks.', fixed: true });
  b.add(dust, G.rcyl(3.8, 0.03, 0.01, 40), b.std('#a4583a', { rough: 1, name: 'soil' }), { p: [0, 0.015, 0] });

  const rv = b.group('pivot_rover', root, {});
  const body = b.part('body', rv, { label: 'Warm electronics box', info: 'An insulated box that keeps the computers and batteries warm, because the night temperature on Mars drops to about -80 degrees Celsius. Heat from the power unit is piped through it.' });
  b.add(body, G.rbox(2.3, 0.8, 1.5, 0.08), b.std('#d9d6cf', { rough: 0.45, coat: 0.3, double: true, name: 'body' }), { p: [-0.1, 1.15, 0] });
  b.add(body, G.rbox(2.5, 0.06, 1.7, 0.02), b.std('#7d8187', { metal: 0.5, rough: 0.5, name: 'deck' }), { p: [-0.1, 1.58, 0] });

  const inside = b.part('computer_and_battery', rv, { label: 'Computer and batteries', info: 'The rover\'s brain and its batteries. The computer runs the rover and takes pictures, and the batteries store power from the nuclear generator for the busiest hours.' });
  b.add(inside, G.rbox(0.9, 0.35, 0.8, 0.03), b.std('#2e7d4f', { rough: 0.5, name: 'board' }), { p: [0.2, 1.2, 0] });
  b.add(inside, G.rbox(0.7, 0.3, 0.6, 0.03), b.std('#3b73d1', { rough: 0.5, name: 'battery' }), { p: [-0.7, 1.2, 0] });

  const susp = b.part('suspension', rv, { label: 'Rocker-bogie suspension', info: 'Two linked rocker arms on each side and no springs. When one wheel climbs a rock the arm tips and the body only rises half as much, so the rover stays level and all six wheels keep touching the ground.' });
  const sm = b.std('#9ea4ab', { metal: 0.8, rough: 0.4, name: 'strut' });
  for (const s of [-1, 1]) {
    const z = s * ZW;
    const arms = [
      rod([0.55, 0.95, s * 0.8], [WX[0], 0.3, z], 0.05, 6),
      rod([0.55, 0.95, s * 0.8], [-0.35, 0.65, z], 0.05, 6),
      rod([-0.35, 0.65, z], [WX[1], 0.28, z], 0.04, 6),
      rod([-0.35, 0.65, z], [WX[2], 0.28, z], 0.04, 6),
      rod([0.55, 0.95, s * 0.8], [0.55, 0.95, s * (ZW - 0.02)], 0.06, 6),
    ];
    b.add(susp, G.merge(arms), sm);
  }
  b.add(susp, rod([0.55, 0.95, -0.8], [0.55, 0.95, 0.8], 0.04, 8), sm);

  const wheelPivots = [];
  const wheels = b.part('wheels', rv, { label: 'Wheels', info: 'Six machined aluminium wheels, each half a metre across with its own motor. Zig-zag ridges called grousers grip the soil. The wheels can drive and also turn the front and back ones to steer on the spot.' });
  for (const x of WX) for (const s of [-1, 1]) {
    const pv = b.group(`pivot_wheel_${x}_${s}`, wheels, { p: [x, WR, s * (ZW + 0.1)] });
    b.add(pv, G.at(G.rcyl(WR, 0.22, 0.02, 24), { r: [Math.PI / 2, 0, 0] }), b.std('#b8bdc2', { metal: 0.8, rough: 0.4, double: true, name: 'wheel' }));
    b.add(pv, G.merge(Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return G.at(G.box(0.05, 0.035, 0.23), { p: [Math.cos(a) * WR, Math.sin(a) * WR, 0], r: [0, 0, a] }); })), 'steel');
    b.add(pv, G.at(G.cyl(0.07, 0.07, 0.3, 10), { r: [Math.PI / 2, 0, 0] }), 'iron');
    wheelPivots.push(pv);
  }

  const mastPv = b.moving('mast', rv, { at: [0.85, 1.6, 0.45], label: 'Mast and cameras', info: 'A pole 2 metres up carrying the rover\'s eyes: two colour cameras side by side like a pair of eyes, and a laser that zaps rocks to read what they are made of. It turns to look around.' });
  b.add(mastPv.part, G.cyl(0.04, 0.05, 0.75, 10), 'aluminium', { p: [0.85, 1.98, 0.45] });
  b.add(mastPv.part, G.rbox(0.18, 0.2, 0.5, 0.03), b.std('#d9d6cf', { rough: 0.4, name: 'head' }), { p: [0.85, 2.45, 0.45] });
  b.add(mastPv.part, G.merge([-0.15, 0.15].map((z) => G.at(G.cyl(0.07, 0.07, 0.1, 14), { p: [1.0, 2.46, 0.45 + z], r: [0, 0, Math.PI / 2] }))), b.std('#17181a', { rough: 0.3, coat: 0.5, name: 'lens' }));

  const arm = b.moving('arm', rv, { at: [1.2, 1.0, -0.55], label: 'Robotic arm', info: 'A 2 metre arm with three joints, like a human arm. At its end a turret holds a drill, a brush, a scoop and a camera. It reaches out to rocks and soil in front of the rover.' });
  b.add(arm.part, rod([1.2, 1.0, -0.55], [2.0, 1.3, -0.55], 0.06, 8), 'aluminium');
  b.add(arm.part, rod([2.0, 1.3, -0.55], [2.6, 0.8, -0.55], 0.05, 8), 'aluminium');
  b.add(arm.part, G.sphere(0.09, 12, 8), 'steel', { p: [2.0, 1.3, -0.55] });
  b.add(arm.part, G.at(G.rcyl(0.17, 0.28, 0.03, 16), { p: [2.65, 0.75, -0.55], r: [0, 0, 0.8] }), b.std('#6e737a', { metal: 0.7, rough: 0.4, name: 'turret' }));
  b.add(arm.part, G.at(G.cone(0.035, 0.28, 8), { p: [2.82, 0.55, -0.55], r: [0, 0, Math.PI + 0.8] }), 'steel');

  const rtg = b.part('power_unit', rv, { label: 'Nuclear power unit', info: 'There is too little sunlight and too much dust for solar panels at this size, so a generator turns the heat from decaying plutonium into 110 watts of electricity, day and night, for more than ten years.' });
  b.add(rtg, G.at(G.rcyl(0.26, 0.9, 0.03, 18), { p: [-1.5, 1.25, 0], r: [0, 0, Math.PI / 2 + 0.12] }), b.std('#2a2d33', { metal: 0.6, rough: 0.5, name: 'rtg' }));
  b.add(rtg, G.merge(Array.from({ length: 6 }, (_, i) => G.at(G.cyl(0.38, 0.38, 0.03, 18), { p: [-1.5 - 0.35 + i * 0.14 - 0.3, 1.25 - 0.07, 0], r: [0, 0, Math.PI / 2 + 0.12] }))), 'aluminium');

  const ant = b.part('antenna', rv, { label: 'High-gain antenna', info: 'A six-sided dish that sends a narrow radio beam straight at the Earth. Messages take between 4 and 24 minutes to cross the gap between the planets, depending on where each planet is on its orbit.' });
  b.add(ant, rod([-0.55, 1.58, -0.5], [-0.55, 1.85, -0.5], 0.04, 6), 'steel');
  b.add(ant, G.at(G.profile([[0, 0], [0.18, 0.02], [0.3, 0.08]], { seg: 6, smooth: 2 }), { p: [-0.55, 1.9, -0.5], r: [-0.4, 0, 0.2] }), b.std('#e9edf0', { metal: 0.4, rough: 0.3, double: true, name: 'dish' }));
  b.add(ant, rod([0.0, 1.58, 0.65], [0.0, 2.1, 0.65], 0.015, 5), 'steel');

  const turns = 3 / (2 * Math.PI * WR);
  const ang = (t, T) => 2 * Math.PI * turns * (t / T);
  const smp = (T) => Array.from({ length: 25 }, (_, i) => (i / 24) * T);
  b.clip('drive', [{ node: rv, move: [[0, [-1.5, 0, 0]], [4, [1.5, 0, 0]]] }, ...wheelPivots.map((pv) => ({ node: pv, rotate: smp(4).map((t) => [t, [0, 0, -ang(t, 4)]]) }))]);
  b.clip('look_around', [{ node: mastPv.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, 1.2, 0]], [3.5, [0, -1.2, 0]], [5, [0, 0, 0]]] }]);
  b.clip('reach_arm', [{ node: arm.pivot, rotate: [[0, [0, 0, 0.9]], [1, [0, 0, 0.9]], [3, [0, 0.4, 0]], [4, [0, 0.4, 0]], [6, [0, 0, 0.9]]] }]);
}

const shell = ['part_body'];
export const actions = [
  { id: 'drive', label: 'Drive', description: 'All six wheels turn and the rover rolls forward 3 metres. The rover is slow: about 4 centimetres a second, so that it can stop in time for any rock.', parts: ['part_wheels', 'part_suspension', 'part_body'], durationSec: 4, loop: true, reversible: true },
  { id: 'look_around', label: 'Look around', description: 'The mast turns left and right so the cameras can scan the horizon.', parts: ['part_mast'], durationSec: 5, loop: true, reversible: true },
  { id: 'reach_arm', label: 'Reach with the arm', description: 'The arm unfolds from its stowed position and puts its turret down on a rock.', parts: ['part_arm'], durationSec: 6, loop: false, reversible: true },
  { id: 'cutaway', label: 'Open the warm box', description: 'Slices the insulated box to show the computer and the batteries inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
  { id: 'power', label: 'Power unit glow', description: 'The generator warms the box and charges the batteries.', parts: ['part_power_unit'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_power_unit' }] },
];
