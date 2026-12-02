import { rod } from '../../mech.mjs';
import { sampleCurve } from '../../shapes.mjs';

// A roller coaster, metres, real size: 60 m long and 35 m high at the top of the lift hill. The train is three cars
// that follow the track. Their speed comes from energy: slow on the lift, fastest at the bottom of the first drop.
export const meta = {
  grade: '6-8',
  description: 'A roller coaster with a chain lift hill, a first drop, a vertical loop, a camel hill and a brake run. The three-car train is hauled up, then runs on gravity alone, trading height for speed and back again.',
};

const G0 = 9.8;
const pts = [[-34, 2.4, 0], [-26, 2.4, 0], [-21, 4, 0], [-14, 17, 0], [-8, 33.5, 0], [-5, 36, 0], [-1.8, 33, 0], [3, 12, 0], [8, 3.2, 0]];
const loop = [];
for (let i = 0; i <= 16; i++) {
  const th = -Math.PI / 2 + (i / 16) * Math.PI * 2;
  loop.push([18 + 8 * Math.cos(th) + 1.6 * (th + Math.PI / 2), 9.6 + 8 * Math.sin(th), 2 * Math.sin((th + Math.PI / 2) / 2)]);
}
const tail = [[37, 3.2, 0], [42, 9, 0], [47, 9.6, 0], [51.5, 5, 0], [56, 2.4, 0], [66, 2.4, 0]];
const path = [...pts.slice(0, -1), ...loop.slice(0, 1).map(() => [8, 2.6, 0]), ...loop.map((p, i) => (i === 0 ? [18, 1.6, 0] : p)), ...tail];
const { curve, samples, length } = sampleCurve(path, 220);
const HMAX = 36;
const ZOFF = 0.65;

// Distance along the track for each sample time, from energy conservation
function timeline() {
  const ds = length / 220;
  const times = [0];
  let t = 0;
  for (let i = 1; i <= 220; i++) {
    const y = samples[i].p[1];
    const lift = samples[i].p[0] < -4.5 && i < 90;
    const brake = samples[i].p[0] > 56;
    const v = lift ? 3.2 : brake ? 6 : Math.max(5, Math.sqrt(Math.max(0, 2 * G0 * (HMAX - y)) * 0.88 + 10));
    t += ds / v;
    times.push(t);
  }
  return { times, ds };
}

const { times, ds } = timeline();
const RIDE = Number((times[220] + 1).toFixed(1));

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const cut = (a, c) => samples.filter((_, i) => i >= a && i <= c).map((s) => s.p);
  const railPair = (arr, part, mat) => {
    for (const z of [-ZOFF, ZOFF]) {
      b.add(part, G.sweep(arr.map((p) => [p[0], p[1], p[2] + z]), 0.14, { seg: Math.max(8, arr.length * 2), radial: 6 }), mat);
    }
    const spine = G.sweep(arr.map((p) => [p[0], p[1] - 0.55, p[2]]), 0.22, { seg: Math.max(8, arr.length * 2), radial: 6 });
    b.add(part, spine, mat);
  };
  const red = b.std('#c43c33', { rough: 0.5, metal: 0.3, name: 'rail' });
  const steelM = b.std('#9aa1a9', { rough: 0.45, metal: 0.8, name: 'steel_rail' });
  const iLift = samples.findIndex((s) => s.p[0] > -22);
  const iTop = samples.findIndex((s) => s.p[0] > -3);
  const iLoop0 = samples.findIndex((s) => s.p[0] > 12 && s.p[1] > 3 && s.u > 0.3);
  const iLoop1 = samples.findIndex((s, i) => i > iLoop0 && s.p[0] > 29);
  const iBrake = samples.findIndex((s) => s.p[0] > 54);

  const station = b.part('station', root, { label: 'Station', info: 'Where the train stops and people get on and off. The platform is level and the train starts and ends here.', fixed: true });
  b.add(station, G.rbox(18, 1.6, 6, 0.2), 'concrete', { p: [-27, 0.8, 0] });
  b.add(station, G.rbox(18, 0.4, 6.4, 0.1), 'paint:#3b4a63', { p: [-27, 5.6, 0] });
  for (const x of [-35, -19]) for (const z of [-2.7, 2.7]) b.add(station, G.cyl(0.18, 0.18, 4.2, 8), 'steel', { p: [x, 3.7, z] });

  const lift = b.part('lift_hill', root, { label: 'Lift hill', info: 'A steep climb where a chain under the track hooks onto the train and drags it to the top. This is the only time energy is put in. Everything after is gravity.', fixed: true });
  railPair(cut(iLift - 2, iTop + 2), lift, red);
  const chain = [];
  for (let i = iLift; i < iTop; i += 1) { const p = samples[i].p; chain.push(G.at(G.box(0.5, 0.14, 0.7), { p: [p[0], p[1] - 0.2, 0], r: [0, 0, samples[i].ang] })); }
  b.add(lift, G.merge(chain), 'iron');

  const track = b.part('track', root, { label: 'Track', info: 'Two steel rails on a central steel spine. Wheels run on top, under and to the side of the rail, so the cars cannot come off even upside down.', fixed: true });
  railPair(cut(0, iLift + 2), track, steelM);
  railPair(cut(iTop - 2, iLoop0 + 2), track, red);
  railPair(cut(iLoop1 - 2, iBrake + 2), track, red);
  const lp = b.part('loop', root, { label: 'Vertical loop', info: 'A loop shaped like a teardrop, not a circle. Tight at the top and wider at the bottom keeps the push on riders gentle, and the train needs enough speed that it stays pressed into the track at the top.', fixed: true });
  railPair(cut(iLoop0 - 2, iLoop1 + 2), lp, red);
  const brk = b.part('brake_run', root, { label: 'Brake run', info: 'A straight stretch with brake fins that squeeze the train to a stop. The brakes turn the train\'s energy of motion into heat.', fixed: true });
  railPair(cut(iBrake - 2, 220), brk, steelM);
  for (let i = iBrake; i < 220; i += 3) { const p = samples[i].p; b.add(brk, G.box(0.3, 0.3, 1.8), 'iron', { p: [p[0], p[1] - 0.4, 0] }); }

  const sup = b.part('supports', root, { label: 'Supports', info: 'Steel columns that hold the track up. The tall ones near the top carry the weight of the whole train and its riders.', fixed: true });
  const cols = [];
  for (let i = 4; i < 220; i += 9) {
    const p = samples[i].p;
    if (p[0] > 14 && p[0] < 30 && p[1] > 3.5) continue;
    if (p[1] < 3) continue;
    for (const z of [-ZOFF, ZOFF]) cols.push(rod([p[0], 0, p[2] + z * 0.8], [p[0], p[1] - 0.6, p[2] + z * 0.9], 0.18 + Math.min(0.2, p[1] * 0.006), 6));
  }
  for (const x of [11, 25]) for (const z of [-ZOFF * 2, ZOFF * 2]) cols.push(rod([x, 0, z], [x, 3.2, z * 0.4], 0.3, 6));
  b.add(sup, G.merge(cols), 'paint:#cfd3d8');

  // Train: three cars
  const p0 = samples[0].p;
  const cars = [0, 1, 2].map((k) => {
    const car = b.moving(`car_${k + 1}`, root, { at: [p0[0], p0[1] + 0.9, 0], label: `Car ${k + 1}`, info: k === 0 ? 'The front car. Riders here see the track drop away first.' : 'A car with two rows of seats and a lap bar. Cars are joined with a pivot so the train can bend through curves.' });
    const c = [p0[0] - k * 3.4, p0[1] + 0.9, 0];
    b.add(car.part, G.rbox(3, 0.8, 1.7, 0.2), k === 0 ? 'paint:#f2cf2e' : 'paint:#f0902b', { p: [c[0], c[1], 0] });
    b.add(car.part, G.rbox(1.0, 0.5, 1.5, 0.15), 'paint:#2f5aa8', { p: [c[0] - 0.7, c[1] + 0.6, 0] });
    b.add(car.part, G.rbox(1.0, 0.5, 1.5, 0.15), 'paint:#2f5aa8', { p: [c[0] + 0.7, c[1] + 0.6, 0] });
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) b.add(car.part, G.cyl(0.22, 0.22, 0.2, 10), 'rubber', { p: [c[0] + sx * 1.0, c[1] - 0.5, sz * ZOFF], r: [Math.PI / 2, 0, 0] });
    return { car };
  });
  const tracks = cars.map(({ car }, k) => {
    const mv = [];
    const rot = [];
    for (let i = 0; i <= 220; i += 2) {
      const sIdx = Math.max(0, i - Math.round((k * 3.4) / ds));
      const s = samples[sIdx];
      mv.push([times[i], [s.p[0] - p0[0], s.p[1] - p0[1], s.p[2]]]);
      rot.push([times[i], [0, 0, s.ang]]);
    }
    return { node: car.pivot, move: mv, rotate: rot };
  });
  b.clip('ride', tracks);
  b.clip('haul', cars.map(({ car }, k) => {
    const mv = [];
    const rot = [];
    for (let i = 0; i <= iTop; i += 2) {
      const s = samples[Math.max(0, i - Math.round((k * 3.4) / ds))];
      mv.push([(times[i] / times[iTop]) * 5, [s.p[0] - p0[0], s.p[1] - p0[1], s.p[2]]]);
      rot.push([(times[i] / times[iTop]) * 5, [0, 0, s.ang]]);
    }
    return { node: car.pivot, move: mv, rotate: rot };
  }));
}

export const actions = [
  { id: 'ride', label: 'Ride the circuit', description: 'The train leaves the station, is hauled up the lift hill, drops, goes round the loop, over the hill and into the brakes. It is fastest at the bottom of the first drop.', parts: ['part_car_1', 'part_car_2', 'part_car_3'], durationSec: RIDE, loop: true, reversible: true },
  { id: 'haul', label: 'Climb the lift hill', description: 'The chain pulls the train slowly up the lift hill. It gains height, which is stored energy for the rest of the ride.', parts: ['part_car_1', 'part_car_2', 'part_car_3', 'part_lift_hill'], durationSec: 5, loop: false, reversible: true },
  { id: 'energy', label: 'Energy at the top', description: 'The lift hill glows to show where all of the ride\'s energy is put in. At the top the train has the most stored energy and the least speed.', parts: ['part_lift_hill'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_lift_hill' }] },
];
