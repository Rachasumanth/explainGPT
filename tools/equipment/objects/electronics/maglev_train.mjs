
// A magnetic levitation train on its elevated guideway, metres, true size: a 26 m car 3.7 m wide on a 36 m length of guideway 5 m up.
// The train wraps round the T-shaped beam. Magnets in the skirts of the car are pulled up towards the iron stator packs under the
// edges of the beam, which holds the car up with a gap of about 10 mm. The same stator coils carry a travelling wave of current that pulls the
// car along. The gap and the pier spacing are true, the guideway is cut off after 36 m.
export const meta = {
  grade: '9-12',
  unit: 1,
  description: 'A maglev train on a raised guideway: a streamlined car, support magnets that hold it up with a 10 mm gap, guidance magnets at its sides, stator coils in the guideway that pull it along, and the piers. Run the train, show the magnetic field, or cut the car and guideway open.',
};

const GY = 5.0;
const L = 26;
const GL = 36;
const GAP = 0.01;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const pier = b.part('piers', root, { label: 'Piers', info: 'Concrete columns every 25 to 31 metres that hold the guideway up. Raising the track lets it cross roads, rivers and fields without stopping any of them and keeps people off the line.', fixed: true });
  for (const x of [-12, 12]) { b.add(pier, G.rbox(1.6, GY - 0.3, 1.6, 0.1), 'concrete', { p: [x, (GY - 0.3) / 2, 0] }); b.add(pier, G.rbox(3.0, 0.4, 3.4, 0.1), 'concrete', { p: [x, GY - 0.5, 0] }); }
  const gw = b.part('guideway', root, { label: 'Guideway beam', info: 'A hollow concrete or steel beam shaped like an upside-down T. Its sides stick out in two lips with the stator under them. It has to be built very accurately, within 1 millimetre, since the train is only 10 millimetres away from it.' });
  b.add(gw, G.rbox(GL, 0.9, 2.2, 0.08), b.std('#a8a8a4', { rough: 0.9, name: 'concrete' }), { p: [0, GY + 0.45, 0] });
  b.add(gw, G.rbox(GL, 0.4, 3.9, 0.06), b.std('#a8a8a4', { rough: 0.9, name: 'concrete' }), { p: [0, GY - 0.05, 0] });
  b.add(gw, G.box(GL, 0.08, 0.3), 'steel', { p: [0, GY + 0.94, 1.0] });
  b.add(gw, G.box(GL, 0.08, 0.3), 'steel', { p: [0, GY + 0.94, -1.0] });

  const st = b.part('stator', root, { label: 'Stator coils', info: 'Strips of iron with slots, under each lip of the guideway, wound with copper cable. A three-phase current in them makes a magnetic wave that moves along the track at the speed of the train. The magnets on the train follow it, like a surfer riding a wave. Reverse the wave and the train brakes.' });
  for (const z of [-1, 1]) {
    b.add(st, G.box(GL, 0.14, 0.55), b.std('#4a4a50', { metal: 0.8, rough: 0.4, name: 'stator_iron' }), { p: [0, GY - 0.32, z * 1.55] });
    b.add(st, G.merge(Array.from({ length: Math.round(GL / 0.258) }, (_, i) => G.box(0.1, 0.07, 0.62).translate(-GL / 2 + 0.13 + i * 0.258, 0, 0))), b.std('#c0703f', { metal: 1, rough: 0.35, name: 'coil' }), { p: [0, GY - 0.41, z * 1.55] });
  }

  const car = b.group('pivot_car', root, {});
  const cb = b.part('car_body', car, { label: 'Car body', info: 'A light aluminium or composite shell shaped to cut through the air. Because there are no wheels, nothing touches the track and friction is almost zero, so the only drag is the air, which is why the nose is so long. The car is 26 metres long and has 90 seats.' });
  const bodyTop = GY + 1.2;
  b.add(cb, G.rbox(L, 3.0, 3.7, 0.4), b.std('#f2f2f0', { rough: 0.3, coat: 0.8, name: 'car' }), { p: [0, bodyTop + 1.5, 0] });
  b.add(cb, G.at(G.profile([[1.85, 0], [1.6, 2.6], [1.0, 4.8], [0.4, 6.6], [0, 7.0]], { seg: 20, smooth: 3 }), { r: [0, 0, -Math.PI / 2], s: [1, 0.78, 1] }), b.std('#f2f2f0', { rough: 0.3, coat: 0.8, name: 'car' }), { p: [L / 2 - 0.2, bodyTop + 1.5, 0] });
  b.add(cb, G.at(G.profile([[1.85, 0], [1.6, 2.6], [1.0, 4.8], [0.4, 6.6], [0, 7.0]], { seg: 20, smooth: 3 }), { r: [0, 0, Math.PI / 2], s: [1, 0.78, 1] }), b.std('#f2f2f0', { rough: 0.3, coat: 0.8, name: 'car' }), { p: [-L / 2 + 0.2, bodyTop + 1.5, 0] });
  b.add(cb, G.merge(Array.from({ length: 11 }, (_, i) => G.box(1.5, 0.9, 0.05).translate(-9.5 + i * 1.9, 0, 0))), b.std('#1a2a3a', { rough: 0.1, coat: 1, name: 'windows' }), { p: [0, bodyTop + 1.8, 1.86] });
  b.add(cb, G.box(L - 6, 0.25, 0.04), b.std('#3b73d1', { rough: 0.4, name: 'stripe' }), { p: [0, bodyTop + 0.8, 1.87] });
  for (const z of [-1, 1]) b.add(cb, G.rbox(L - 4, 0.9, 0.18, 0.04), b.std('#f2f2f0', { rough: 0.3, coat: 0.8, name: 'car' }), { p: [0, GY - 0.3 + 0.45 + 0.05, z * 2.0] });

  const sm = b.part('support_magnets', root, { label: 'Support magnets', info: 'A row of electromagnets under the stator iron. They are pulled upwards towards the iron, which lifts the car. Sensors measure the gap 1,000 times a second and a computer changes the current to keep it at 10 millimetres: a magnet alone cannot hold a stable gap, because the nearer it is the harder it pulls.' });
  const smg = [];
  for (const z of [-1, 1]) for (let i = 0; i < 18; i++) smg.push(G.rbox(1.2, 0.18, 0.8, 0.03).translate(-12.5 + i * 1.45, 0, z * 1.55));
  b.add(sm, G.merge(smg), b.std('#d6453d', { metal: 0.5, rough: 0.4, name: 'support_magnet' }), { p: [0, GY - 0.32 - 0.07 - GAP - 0.09, 0] });
  b.add(sm, G.merge([-1, 1].map((z) => G.box(L - 3, 0.12, 1.0).translate(0, 0.0, z * 1.7))), b.std('#4a4a50', { metal: 0.8, rough: 0.4, name: 'magnet_frame' }), { p: [0, GY - 0.32 - 0.07 - GAP - 0.3, 0] });
  const gm = b.part('guidance_magnets', root, { label: 'Guidance magnets', info: 'Magnets on the inner sides of the skirts facing the sides of the guideway. They keep the car in the middle of the track and hold it as it goes round bends, the same way as the support magnets do from below.' });
  const gmg = [];
  for (const z of [-1, 1]) for (let i = 0; i < 14; i++) gmg.push(G.rbox(1.4, 0.8, 0.12, 0.02).translate(-12 + i * 1.8, 0, z * 1.2));
  b.add(gm, G.merge(gmg), b.std('#3b73d1', { metal: 0.5, rough: 0.4, name: 'guidance_magnet' }), { p: [0, GY + 0.5, 0] });
  const gap = b.part('gap_marker', root, { label: 'Levitation gap', info: 'The gap between the magnets and the iron, 10 millimetres wide. It is shown as a thin bright line. The car is held up by the magnetic pull alone, with nothing touching.' });
  for (const z of [-1, 1]) b.add(gap, G.box(L - 6, 0.01, 0.5), b.std('#ffe890', { emissive: '#ffd040', rough: 0.5, name: 'gap' }), { p: [0, GY - 0.32 - 0.07 - GAP / 2, z * 1.55] });

  const run = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [t * 5, [(t * t * (3 - 2 * t)) * 8 - 4, 0, 0]]; });
  b.clip('run', [{ node: car, move: run }]);
  b.clip('levitate', [{ node: car, move: [[0, [0, -GAP, 0]], [1.5, [0, 0, 0]]] }]);
}

const shell = ['part_car_body', 'part_guideway'];
export const actions = [
  { id: 'run', label: 'Run', description: 'The car speeds along the guideway under the pull of the travelling wave in the stator, with no contact and almost no noise except for the air.', parts: ['part_car_body', 'part_support_magnets', 'part_guidance_magnets'], durationSec: 5, loop: true, reversible: true },
  { id: 'levitate', label: 'Lift off', description: 'When the magnets switch on the car rises the 10 millimetres from its resting skids and floats.', parts: ['part_car_body', 'part_support_magnets', 'part_gap_marker'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'field', label: 'Magnetic field', description: 'Lines of magnetic field loop between the support magnets and the stator iron above them and hold the car up.', parts: ['part_support_magnets', 'part_stator'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'magnet_field_lines', part: 'part_support_magnets' }] },
  { id: 'cutaway', label: 'Cut the car and track open', description: 'Slices the car and the guideway through the middle: the T-shaped beam, the stator coils under its lips, and the support magnets of the car.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
