import { gear, rod, cycle, spin } from '../../mech.mjs';

// Pendulum skeleton clock under a glass dome, one unit is a millimetre. The gear train is drawn with real tooth counts:
// barrel 40 -> pinion 8, wheel 48 -> pinion 12, wheel 48 -> pinion 12, escape wheel 30 teeth. The clip runs it as a
// time-lapse, 8 seconds being the time the minute wheel takes for one turn.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'A skeleton pendulum clock with its gear train in the open: a mainspring barrel, the centre wheel that carries the minute hand, the third wheel, the escape wheel, the pallet fork that lets the teeth go one at a time, and a swinging pendulum. Run it, set the time, and see each wheel turn at its own speed.',
};

const M = 1.6;
const rp = (n) => M * n / 2;
const ro = (n) => rp(n) / 0.91;
const S1 = [0, 290];
const polar = (c, d, deg) => [c[0] + d * Math.cos((deg * Math.PI) / 180), c[1] + d * Math.sin((deg * Math.PI) / 180)];
const BAR = polar(S1, rp(8) + rp(40), 140);
const S2 = polar(S1, rp(48) + rp(12), -60);
const S3 = polar(S2, rp(48) + rp(12), -100);
const PAL = [S3[0] + 36, S3[1]];
const BASE = 22;
const ZB = -6;
const ZF = 14;
let G_at;

export async function build(b) {
  const { G } = b;
  G_at = (geo, z, [x, y]) => G.at(geo, { p: [x, y, z], r: [-Math.PI / 2, 0, 0] });
  const root = b.root;
  const brassM = b.std('#d4a63a', { metal: 1, rough: 0.3, coat: 0.3, name: 'brass_gear' });
  const steelM = b.std('#9aa0a8', { metal: 1, rough: 0.35, name: 'steel_shaft' });

  const base = b.part('base', root, { label: 'Base', info: 'A heavy walnut base. A clock must stand level and not shake, because the swinging pendulum is what sets the time.', fixed: true });
  b.add(base, G.rcyl(165, BASE, 4, 56), b.std('#5b3a22', { rough: 0.6, coat: 0.4, name: 'walnut' }), { p: [0, BASE / 2, 0] });
  b.add(base, G.torus(147, 3, 8, 56), 'brass', { p: [0, BASE + 1, 0], r: [Math.PI / 2, 0, 0] });

  const fr = b.part('frame', root, { label: 'Frame', info: 'Two brass posts and a set of thin bars hold every shaft in the right place. In a closed clock these are two flat plates, here they are cut away so you can see the gears.', fixed: true });
  const pts = [[-100, 340], BAR, S1, S2, S3, PAL, [100, PAL[1]]];
  const bars = [];
  for (const z of [ZB, ZF]) for (let i = 0; i < pts.length - 1; i++) bars.push(rod([pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z], 3, 6));
  b.add(fr, G.merge(bars), 'brass');
  b.add(fr, G.merge([-100, 100].map((x) => G.cyl(4, 4, 345 - BASE, 10).translate(x, (BASE + 345) / 2, 0))), 'brass');
  b.add(fr, rod([-100, 345, 0], [100, 345, 0], 3, 8), 'brass');
  for (const p of [BAR, S1, S2, S3]) b.add(fr, G.cyl(2, 2, ZF - ZB + 4, 8), steelM, { p: [p[0], p[1], (ZF + ZB) / 2 + 2], r: [Math.PI / 2, 0, 0] });

  const barrel = b.moving('mainspring_barrel', root, { at: [BAR[0], BAR[1], 0], label: 'Mainspring barrel', info: 'A drum holding a coiled steel spring. Winding it stores energy, and as it slowly uncoils it turns the first gear. A typical spring drives the clock for eight days. The barrel here has 40 teeth.' });
  b.add(barrel.part, G_at(gear(40, ro(40), 4, { hole: 8 }), 0, BAR), brassM);
  b.add(barrel.part, G.at(G.rcyl(rp(40) * 0.7, 8, 1, 28), { p: [BAR[0], BAR[1], -6], r: [Math.PI / 2, 0, 0] }), b.std('#b8bcc2', { metal: 0.8, rough: 0.4, name: 'drum' }));

  const centre = b.moving('centre_wheel', root, { at: [S1[0], S1[1], 0], label: 'Centre wheel', info: 'A 48 tooth wheel driven by an 8 tooth pinion, so it turns 5 times for every turn of the barrel. It makes exactly one turn an hour and carries the minute hand.' });
  b.add(centre.part, G_at(gear(8, ro(8), 4, {}), 0, S1), brassM);
  b.add(centre.part, G_at(wheelGeo(48), 8, S1), brassM);
  const third = b.moving('third_wheel', root, { at: [S2[0], S2[1], 0], label: 'Third wheel', info: 'Its 12 tooth pinion is turned by the centre wheel and its own 48 tooth wheel turns the next one. Every step down the train the shafts turn four times faster, while the force they carry gets smaller.' });
  b.add(third.part, G_at(gear(12, ro(12), 4, {}), 8, S2), brassM);
  b.add(third.part, G_at(wheelGeo(48), 0, S2), brassM);
  const esc = b.moving('escape_wheel', root, { at: [S3[0], S3[1], 0], label: 'Escape wheel', info: 'The last wheel of the train, with 30 sharp teeth. It wants to spin freely, and the pallet fork holds it back and releases one tooth at a time. Each release gives the pendulum a tiny push.' });
  b.add(esc.part, G_at(gear(12, ro(12), 4, {}), 0, S3), brassM);
  b.add(esc.part, G_at(gear(30, ro(30), 3, { hole: 5, web: 6 }), 8, S3), b.std('#c9a24a', { metal: 1, rough: 0.3, name: 'escape' }));

  const pp = b.group('pivot_pallet', root, { p: [PAL[0], PAL[1], 8] });
  const fork = b.part('pallet_fork', pp, { p: [-PAL[0], -PAL[1], -8], label: 'Pallet fork', info: 'An anchor-shaped arm that rocks to and fro with the pendulum. Its two stone pallets catch the escape wheel teeth in turn: each swing lets one tooth slip past, and the clock goes tick, then tock.' });
  const fg = [rod([PAL[0], PAL[1], 8], [S3[0] + 25, S3[1] + 14, 8], 2, 6), rod([PAL[0], PAL[1], 8], [S3[0] + 25, S3[1] - 14, 8], 2, 6), G.box(5, 2, 3).translate(S3[0] + 25, S3[1] + 14, 8), G.box(5, 2, 3).translate(S3[0] + 25, S3[1] - 14, 8)];
  b.add(fork, G.merge(fg), b.std('#b8bcc2', { metal: 1, rough: 0.3, name: 'fork' }));
  b.add(fork, G.cyl(3, 3, 16, 10), steelM, { p: [PAL[0], PAL[1], 8], r: [Math.PI / 2, 0, 0] });
  const pend = b.part('pendulum', pp, { p: [-PAL[0], -PAL[1], -8], label: 'Pendulum', info: 'A rod with a heavy brass bob. A pendulum swings back and forth in a time that depends only on its length, not on how far it swings, so every swing takes the same time. This one is 150 millimetres long and swings about twice a second. This is the part that keeps the time.' });
  b.add(pend, rod([PAL[0], PAL[1], 8], [PAL[0], PAL[1] - 150, 8], 1.4, 6), steelM);
  b.add(pend, G.at(G.rcyl(24, 6, 2, 36), { p: [PAL[0], PAL[1] - 160, 8], r: [Math.PI / 2, 0, 0] }), 'brass');
  b.add(pend, G.at(G.torus(14, 1.5, 6, 24), { p: [PAL[0], PAL[1] - 160, 12] }), 'copper');

  const dial = b.part('dial_ring', root, { label: 'Dial', info: 'A ring marked with the twelve hours. The hour hand goes round once in 12 hours and the minute hand once an hour.', fixed: true });
  const D = [S1[0], S1[1], 20];
  b.add(dial, G.profile([[62, 0], [74, 0], [74, 3], [62, 3]], { seg: 48 }).rotateX(Math.PI / 2).translate(D[0], D[1], D[2]), b.std('#f2efe6', { rough: 0.5, coat: 0.4, double: true, name: 'ring' }));
  b.add(dial, G.merge(Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * Math.PI * 2; const l = i % 5 === 0 ? 5 : 2.5; return G.box(0.8, l, 1).translate(0, 74 - l / 2 - 1, 3.2).rotateZ(-a).translate(D[0], D[1], D[2]); })), 'black');
  for (const [h, x, y] of [[12, 0, 1], [3, 1, 0], [6, 0, -1], [9, -1, 0]]) b.add(dial, G.text(String(h), { size: 7, depth: 0.8, weight: 0.8 }), 'black', { p: [D[0] + x * 55 - (h > 9 ? 5 : 2.5), D[1] + y * 55 - 3.5, D[2] + 3.6] });

  const mh = b.moving('minute_hand', root, { at: [S1[0], S1[1], 24], label: 'Minute hand', info: 'The long hand, fixed to the centre wheel. It goes once round the dial every hour.' });
  b.add(mh.part, G.box(3, 62, 0.8).translate(0, 25, 0).translate(S1[0], S1[1], 24), 'black');
  b.add(mh.part, G.cyl(4, 4, 2, 14).rotateX(Math.PI / 2).translate(S1[0], S1[1], 24), 'brass');
  const hh = b.moving('hour_hand', root, { at: [S1[0], S1[1], 22], label: 'Hour hand', info: 'The short hand. A set of three small gears behind the dial, called the motion work, slows it to one twelfth of the minute hand\'s speed.' });
  b.add(hh.part, G.box(5, 40, 0.8).translate(0, 16, 0).translate(S1[0], S1[1], 22), b.std('#c9a24a', { metal: 1, rough: 0.3, name: 'hour' }));

  const dome = b.part('glass_dome', root, { label: 'Glass dome', info: 'A glass cover that keeps dust out of the mechanism and lets you watch it run. Dust and oil are the usual cause of a clock stopping.' });
  b.add(dome, G.profile([[145, BASE], [145, 330], [130, 358], [90, 378], [0, 388]], { seg: 48, smooth: 3 }), b.std('#d8ecff', { alpha: 0.14, rough: 0.04, coat: 1, double: true, name: 'dome' }));

  const T = 8;
  b.clip('run', [
    { node: barrel.pivot, rotate: spin(T, 2, 1 / 5, 1, 4) },
    { node: centre.pivot, rotate: spin(T, 2, 1, -1, 8) },
    { node: mh.pivot, rotate: spin(T, 2, 1, -1, 8) },
    { node: third.pivot, rotate: spin(T, 2, 4, 1, 32) },
    { node: esc.pivot, rotate: spin(T, 2, 16, -1, 128) },
    { node: pp, rotate: cycle(T, 64, (a) => [0, 0, 0.2 * Math.sin(a)], 8) },
  ]);
  b.clip('set_time', [
    { node: mh.pivot, rotate: spin(4, 2, 12, -1, 96) },
    { node: hh.pivot, rotate: spin(4, 2, 1, -1, 12) },
  ]);
  b.clip('swing', [{ node: pp, rotate: cycle(4, 32, (a) => [0, 0, 0.3 * Math.sin(a)], 4) }]);
}

function wheelGeo(n) { return gear(n, ro(n), 4, { hole: rp(n) * 0.2, web: 6 }); }

const shell = ['part_glass_dome'];
export const actions = [
  { id: 'run', label: 'Run the clock', description: 'Time-lapse of the whole movement: the barrel unwinds, each wheel in the train turns at its own speed, the escape wheel is held and released by the pallet fork and the pendulum swings.', parts: ['part_mainspring_barrel', 'part_centre_wheel', 'part_third_wheel', 'part_escape_wheel', 'part_pallet_fork', 'part_pendulum'], durationSec: 8, loop: true, reversible: true },
  { id: 'swing', label: 'Swing the pendulum', description: 'Only the pendulum and the pallet fork move, so the tick and the tock can be followed one at a time.', parts: ['part_pendulum', 'part_pallet_fork'], durationSec: 4, loop: true, reversible: true },
  { id: 'set_time', label: 'Set the time', description: 'The minute hand goes round twelve times while the hour hand goes round once.', parts: ['part_minute_hand', 'part_hour_hand'], durationSec: 4, loop: false, reversible: true },
  { id: 'cutaway', label: 'Lift the dome', description: 'Slices the glass dome open so nothing is between you and the movement.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1, loop: false, reversible: true },
];
