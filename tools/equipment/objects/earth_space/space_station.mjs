// The International Space Station at true size, metres. The truss is 109 m long. The display stand is not part of the
// station. The pressurised modules sit on the axis at y=7 so a cutaway plane through the middle of the model opens them.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'The International Space Station at true size: the 109 m truss, four pairs of solar arrays, radiators, modules with racks inside, the robotic arm and a docked Soyuz. Cut the modules open, track the Sun, swing the arm, undock the Soyuz.',
};

const YM = 7;
const YT = 13.5;
const RM = 2.15;
const ZT = 1.1;
const TAU = Math.PI * 2;
const spin = (k, T) => Array.from({ length: 5 }, (_, i) => [(T * i) / 4, [(TAU / 4) * i * k, 0, 0]]);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const hull = b.std('#e8e6df', { rough: 0.55, double: true, name: 'hull' });

  const stand = b.part('display_stand', root, { label: 'Display stand', info: 'A stand for the model. The real station is in orbit, 400 kilometres above the ground, falling round the Earth at 7.7 kilometres a second.', fixed: true });
  b.add(stand, G.rcyl(9, 0.7, 0.2, 40), b.std('#2a2d34', { rough: 0.5, metal: 0.6, name: 'stand' }), { p: [0, 0.35, 0] });
  for (const z of [-12, 9]) b.add(stand, G.cyl(0.35, 0.45, YM - RM - 0.7, 12), 'iron', { p: [0, 0.7 + (YM - RM - 0.7) / 2, z] });

  // Modules: [z start, z end, radius]
  const MODS = [[-30, -17, 2.1], [-17, -4.4, 2.0], [-4.4, 1.1, 2.3], [1.1, 9.6, 2.15], [9.6, 16.8, 2.2]];
  const hullGeo = MODS.map(([z0, z1, r]) => G.at(G.cyl(r, r, z1 - z0 - 0.1, 28), { p: [0, 0, (z0 + z1) / 2], r: [Math.PI / 2, 0, 0] }));
  hullGeo.push(G.at(G.cyl(2.1, 2.1, 6.9, 24), { p: [5.7, 0, 13.2], r: [0, 0, Math.PI / 2] }), G.at(G.cyl(2.1, 2.1, 11.2, 24), { p: [-8.3, 0, 13.2], r: [0, 0, Math.PI / 2] }));
  const mods = b.part('pressurized_modules', root, { label: 'Pressurised modules', info: 'The living and working part, about the volume of a large house. Zvezda at the back is the crew quarters, then Zarya and Unity, the Destiny laboratory, Harmony, and on its sides the European Columbus and Japanese Kibo laboratories. Air, heat and light inside are kept as on the ground, and the walls are thin metal covered by shields against dust and space debris.' });
  b.add(mods, G.merge(hullGeo), hull, { p: [0, YM, 0] });
  b.add(mods, G.merge([[-30, -4.4], [9.6, 16.8]].map(([a, c]) => G.at(G.cyl(0.8, 0.8, 0.5, 14), { p: [0, 0, (a + c) / 2], r: [Math.PI / 2, 0, 0] }))), b.std('#b8bcc2', { metal: 1, rough: 0.4, name: 'ring' }), { p: [0, YM + RM + 0.1, 0] });

  const cup = b.part('cupola', root, { label: 'Cupola', info: 'A dome of seven windows on the Earth-facing side of Unity. The crew look out of it to guide the robotic arm and to watch the Earth.' });
  b.add(cup, G.hemi(1.5, 20, 6), b.std('#cfd6de', { alpha: 0.55, metal: 0.2, rough: 0.1, double: true, name: 'cupola_glass' }), { p: [0, YM - RM - 0.2, -1.6], r: [Math.PI, 0, 0] });

  const racks = b.part('interior_racks', root, { label: 'Racks and equipment inside', info: 'Cabinet-sized racks line the walls of the modules. They hold science experiments, life-support machines that clean the air and recycle water, computers and the crew\'s sleeping stations. Since there is no up in orbit, racks are fixed on all four sides of the corridor.' });
  const rk = [];
  for (const [z0, z1, r] of MODS) {
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      rk.push(G.at(G.box(1.0, 1.7, z1 - z0 - 0.8), { p: [Math.cos(a) * (r - 0.95), Math.sin(a) * (r - 0.95), (z0 + z1) / 2], r: [0, 0, a - Math.PI / 2] }));
    }
  }
  b.add(racks, G.merge(rk), b.std('#7e8794', { rough: 0.6, name: 'rack' }), { p: [0, YM, 0] });
  b.add(racks, G.merge([-3, 0, 3].map((z) => G.box(0.8, 0.5, 0.15).translate(0, -0.5, z + 5))), b.std('#2f6fd1', { emissive: '#1a4aa0', rough: 0.5, name: 'screens' }), { p: [0, YM, 0] });

  // Truss
  const truss = b.part('truss', root, { label: 'Integrated truss', info: 'The backbone, a 109 metre girder of aluminium frames that carries the solar arrays, radiators, cooling pipes and power cables. It is about as long as a football pitch.' });
  const L = 109;
  const tr = [];
  for (const [y, z] of [[1.5, 1.5], [1.5, -1.5], [-1.5, 1.5], [-1.5, -1.5]]) tr.push(G.box(L, 0.26, 0.26).translate(0, y, z));
  for (let x = -L / 2 + 2.25; x < L / 2; x += 4.5) {
    tr.push(G.box(0.2, 3, 0.2).translate(x, 0, 1.5), G.box(0.2, 3, 0.2).translate(x, 0, -1.5), G.box(0.2, 0.2, 3).translate(x, 1.5, 0), G.box(0.2, 0.2, 3).translate(x, -1.5, 0));
  }
  b.add(truss, G.merge(tr), b.std('#c8ccd2', { metal: 0.7, rough: 0.45, name: 'truss' }), { p: [0, YT, ZT] });
  b.add(truss, G.box(3.4, YT - YM - RM + 0.1, 3.4), b.std('#c8ccd2', { metal: 0.7, rough: 0.45, name: 'truss' }), { p: [0, (YT + YM + RM) / 2 - 0.05, ZT] });

  const rad = b.part('radiators', root, { label: 'Radiators', info: 'Big white panels that give off the station\'s waste heat. Machines and people make heat, and in a vacuum there is no air to carry it away, so it must be pumped out as ammonia coolant and shed as infrared light.' });
  b.add(rad, G.merge([-20, -14, -8, 8, 14, 20].map((x) => G.rbox(3.4, 0.2, 13.6, 0.05).translate(x, 0, 0))), b.std('#f4f4f2', { rough: 0.5, double: true, name: 'radiator' }), { p: [0, YT - 3.2, ZT + 0.2] });

  // Solar array wings: a pair of blankets on a mast, turning about the truss axis
  const cell = b.std('#1d2e63', { rough: 0.35, metal: 0.2, double: true, coat: 0.4, name: 'solar_cells' });
  const frame = b.std('#d6d2c4', { rough: 0.6, name: 'array_frame' });
  const arrays = [];
  for (const [id, x, label] of [['a', -47.5, 'Outer port array'], ['b', -33.5, 'Inner port array'], ['c', 33.5, 'Inner starboard array'], ['d', 47.5, 'Outer starboard array']]) {
    const pv = b.moving('solar_array_' + id, root, { at: [x, YT, ZT], label, info: 'A pair of solar wings, 35 metres long and 12 metres wide each, covered with tens of thousands of cells. All eight together make up to 120 kilowatts in sunlight. The mast turns the pair to face the Sun while the station goes round the Earth every 90 minutes.' });
    b.add(pv.part, G.cyl(0.35, 0.35, 3.2, 12), 'steel', { p: [x, YT, ZT] });
    for (const s of [-1, 1]) {
      b.add(pv.part, G.box(11.6, 0.12, 35), cell, { p: [x, YT, ZT + s * 19.5] });
      b.add(pv.part, G.box(11.9, 0.14, 0.3), frame, { p: [x, YT, ZT + s * 2.2] });
      b.add(pv.part, G.box(11.9, 0.14, 0.3), frame, { p: [x, YT, ZT + s * 37] });
      b.add(pv.part, G.box(0.25, 0.14, 35), frame, { p: [x, YT, ZT + s * 19.5] });
    }
    arrays.push(pv.pivot);
  }

  // Canadarm2 on a base on top of Destiny; the lower and upper boom are separate hinges
  const armBase = b.group('', root, { p: [0, YM + RM + 0.4, 6] });
  const L1 = 8.8;
  const lower = b.moving('arm_lower', armBase, { at: [0, 0, 0], label: 'Robotic arm, lower boom', info: 'Canadarm2, a 17.6 metre robot arm with seven joints. It lifts cargo ships, moves equipment and carries astronauts on spacewalks. It can pass itself along the station, from one anchor point to another.' });
  b.place(lower.pivot, { p: [0, 0, 0], r: [0, 0, 0.55] });
  b.add(lower.part, G.sphere(0.5, 14, 10), 'steel');
  b.add(lower.part, G.cyl(0.32, 0.32, L1, 12), b.std('#ececec', { rough: 0.45, name: 'arm' }), { p: [L1 / 2, 0, 0], r: [0, 0, Math.PI / 2] });
  const upper = b.moving('arm_upper', lower.pivot, { at: [L1, 0, 0], label: 'Robotic arm, upper boom', info: 'The outer boom with the wrist and the hand, called the latching end effector. The hand grabs special pins on the cargo and on the station.' });
  b.place(upper.pivot, { p: [L1, 0, 0], r: [0, 0, -1.15] });
  b.add(upper.part, G.sphere(0.45, 14, 10), 'steel', { p: [L1, 0, 0] });
  b.add(upper.part, G.cyl(0.3, 0.3, L1, 12), b.std('#ececec', { rough: 0.45, name: 'arm' }), { p: [L1 * 1.5, 0, 0], r: [0, 0, Math.PI / 2] });
  b.add(upper.part, G.cyl(0.55, 0.45, 0.9, 12), 'iron', { p: [L1 * 2 + 0.3, 0, 0], r: [0, 0, Math.PI / 2] });
  b.add(lower.part, G.cyl(0.9, 1.1, 0.6, 14), 'steel', { p: [0, -0.3, 0] });

  // Soyuz crew ship docked at the back of Zvezda, nose into the port
  const soy = b.moving('soyuz', root, { at: [0, YM, -30], label: 'Soyuz spacecraft', info: 'A Russian ship that carries three crew to the station and brings them home. It is the lifeboat as well: one is always docked in case the crew must leave quickly. Only the small bell-shaped middle part comes back to Earth, under a parachute.' });
  b.add(soy.part, G.sphere(1.1, 18, 12), b.std('#d6d2c4', { rough: 0.6, name: 'soyuz' }), { p: [0, YM, -31.9] });
  b.add(soy.part, G.cyl(1.05, 1.05, 0.4, 18), 'steel', { p: [0, YM, -30.3], r: [Math.PI / 2, 0, 0] });
  b.add(soy.part, G.cyl(1.1, 1.05, 2.1, 18), b.std('#c9c5b6', { rough: 0.6, name: 'soyuz' }), { p: [0, YM, -34.2], r: [Math.PI / 2, 0, 0] });
  b.add(soy.part, G.cyl(1.35, 1.4, 2.6, 18), b.std('#a9a69a', { rough: 0.6, name: 'soyuz_service' }), { p: [0, YM, -37.1], r: [Math.PI / 2, 0, 0] });
  b.add(soy.part, G.merge([-1, 1].map((s) => G.box(7.5, 0.1, 2).translate(s * 5.2, 0, 0))), cell, { p: [0, YM, -37.1] });

  b.clip('track_sun', arrays.map((node) => ({ node, rotate: spin(1, 20) })));
  b.clip('move_arm', [
    { node: lower.pivot, rotate: [[0, [0, 0, 0]], [3, [0, 0.55, -0.45]], [6, [0, 0, 0]]] },
    { node: upper.pivot, rotate: [[0, [0, 0, 0]], [3, [0, 0, 1.0]], [6, [0, 0, 0]]] },
  ]);
  b.clip('undock', [{ node: soy.pivot, move: [[0, [0, 0, 0]], [4, [0, 0, -45]], [6, [0, 0, -45]]] }]);
}

const shell = ['part_pressurized_modules', 'part_cupola'];
export const actions = [
  { id: 'cutaway', label: 'Cut the modules open', description: 'Slices the hull of the modules to show the racks, the corridor and the computer screens inside.', parts: shell, params: { shell, axis: 'y' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'track_sun', label: 'Turn the arrays to the Sun', description: 'The four pairs of solar arrays rotate about the truss to keep facing the Sun as the station moves round the Earth.', parts: ['part_solar_array_a', 'part_solar_array_b', 'part_solar_array_c', 'part_solar_array_d'], durationSec: 20, loop: true, reversible: true },
  { id: 'move_arm', label: 'Swing the robot arm', description: 'The shoulder and the elbow of the robotic arm bend to reach out and come back, as when it grabs a cargo ship.', parts: ['part_arm_lower', 'part_arm_upper'], durationSec: 6, loop: false, reversible: true },
  { id: 'undock', label: 'Undock the Soyuz', description: 'The Soyuz backs away from the station along its line of approach.', parts: ['part_soyuz'], durationSec: 6, loop: false, reversible: true },
];
