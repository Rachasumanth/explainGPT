import { rod, pipe } from '../../mech.mjs';
import { travelTrack } from '../../lab.mjs';

// A pressurised water reactor power station at true size, metres: a containment building 42 m wide and 68 m tall holding the
// reactor, one steam generator, the pressurizer and a coolant pump (a real plant has three or four loops), and beside it the
// turbine hall with the turbine, generator and condenser. The walls of the containment are drawn see-through. Pipe layout
// and the number of fuel assemblies are simplified, and the containment is thinner than the 1.2 m of concrete in real ones.
export const meta = {
  grade: '9-12',
  unit: 1,
  description: 'A pressurised water reactor power plant at true size: the containment building, the reactor vessel with fuel assemblies and control rods, the steam generator, pressurizer and coolant pump joined by pipes, and the turbine hall with turbine, generator and condenser. Drop the rods, run the coolant, cut it open.',
};

const FLOOR = 2;
const arc = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const concrete = b.std('#c9c6bd', { rough: 0.9, name: 'concrete' });
  const steel = (a) => b.std('#9fa8b2', { metal: 0.8, rough: 0.35, alpha: a, double: true, name: `steel_${a}` });

  const found = b.part('foundation', root, { label: 'Foundation', info: 'A thick slab of reinforced concrete that carries the whole plant. The containment building stands on it, and so does the turbine hall.', fixed: true });
  b.add(found, G.profile([[0, 0], [24, 0], [24, FLOOR], [0, FLOOR]], { seg: 48 }), concrete);
  b.add(found, G.box(40, FLOOR, 18), concrete, { p: [40, FLOOR / 2, 0] });

  const R = 21;
  const contProfile = [[R, FLOOR], [R, 47], ...arc(0, 47, R, 0, Math.PI / 2, 12).slice(1).map(([x, y]) => [x, y])];
  const cont = b.part('containment', root, { label: 'Containment building', info: 'A steel-lined concrete dome that wraps the reactor and the primary loop. It is the last of several barriers: the fuel is in ceramic pellets, the pellets in sealed metal tubes, the tubes in a thick steel vessel, and all of that inside this building, which is built to hold in steam from a pipe break and to survive an aircraft crash.' });
  b.add(cont, G.lathe(contProfile, 64), b.std('#bdbab2', { rough: 0.85, alpha: 0.1, double: true, name: 'containment' }));

  // Reactor vessel
  const vesselProfile = [[0, 5.5], [1.1, 5.65], [1.9, 6.2], [2.2, 7.3], [2.2, 16.6], [1.9, 17.6], [1.1, 18.1], [0, 18.25]];
  const rpv = b.part('reactor_vessel', root, { label: 'Reactor vessel', info: 'A steel pressure vessel 12 metres high with walls 20 centimetres thick. It holds the core in water at 155 times atmospheric pressure, which keeps the water liquid at 320 degrees Celsius. The vessel is made as one forging, with no weld in the part nearest the core, because that part is hit by neutrons for 60 years.' });
  b.add(rpv, G.lathe(vesselProfile, 40), steel(0.28));
  b.add(rpv, G.merge([[2.2, 13.5, 0, 0], [2.2, 11.5, -0.8, 0]].map(([x, y, z]) => G.cyl(0.6, 0.6, 0.6, 16).rotateZ(Math.PI / 2).translate(x + 0.2, y, z))), steel(1));

  const core = b.part('fuel_assemblies', root, { label: 'Fuel assemblies', info: 'The core: about 190 bundles of fuel rods, each bundle 4 metres tall. A rod is a thin metal tube filled with pellets of uranium oxide, each the size of a fingertip, enriched to 4 per cent uranium-235. When a uranium-235 nucleus splits it gives out heat and 2 or 3 neutrons that split more nuclei: a chain reaction. The blue glow is light made by fast particles in the water.' });
  const asm = [];
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
    const x = i * 0.215;
    const z = j * 0.215;
    if (Math.hypot(x, z) < 1.65) asm.push(G.box(0.19, 3.7, 0.19).translate(x, 9.85, z));
  }
  b.add(core, G.merge(asm), b.std('#8cb4e8', { emissive: '#2f6fe0', rough: 0.4, name: 'fuel' }));

  const rods = b.moving('control_rods', root, { at: [0, 14, 0], label: 'Control rods', info: 'Rods of a metal that soaks up neutrons, such as boron or cadmium alloy. Lowered between the fuel bundles, they stop the chain reaction; raised, they let it run. In an emergency they drop in under gravity, a shutdown called a scram.' });
  const cr = [];
  for (let i = -6; i <= 6; i += 2) for (let j = -6; j <= 6; j += 2) if (Math.hypot(i, j) < 7) cr.push(G.cyl(0.035, 0.035, 3.6, 8).translate(i * 0.215, 14.2, j * 0.215));
  b.add(rods.part, G.merge(cr), b.std('#2b2d33', { metal: 0.5, rough: 0.5, name: 'control_rod' }));
  b.add(rods.part, G.merge([[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]].map(([x, z]) => G.cyl(0.07, 0.07, 3.2, 8).translate(x, 17.2, z))), 'steel');
  b.place(rods.pivot, { p: [0, 14, 0] });

  // Primary loop
  const hotLeg = [[2.4, 13.5, 0], [6, 13.5, 0], [8.4, 13, 0], [9.2, 10, 0.9], [9.7, 7.3, 0.9]];
  const coldLeg = [[9.7, 6.4, -0.9], [7.6, 4.6, -2.3], [5.6, 4.9, -3], [3.2, 8, -2.1], [2.4, 11.5, -0.8]];
  const loop = b.part('primary_pipes', root, { label: 'Primary loop pipes', info: 'The pipes of the primary loop. Hot water at 320 degrees Celsius leaves the reactor by the hot leg and goes to the steam generator. Cooled to 290 degrees, it comes back by the cold leg. Pipes of this size are nearly a metre wide, with walls 7 centimetres thick. This water is radioactive, so it never leaves the loop.' });
  b.add(loop, pipe(hotLeg, 0.42, { seg: 40, radial: 14 }), b.std('#d6674a', { metal: 0.5, rough: 0.4, name: 'hot_leg' }));
  b.add(loop, pipe(coldLeg, 0.42, { seg: 40, radial: 14 }), b.std('#4a82c4', { metal: 0.5, rough: 0.4, name: 'cold_leg' }));
  b.add(loop, pipe([[5, 13.5, 0], [0.5, 12, 3], [-4.5, 8, 3.2], [-6, 6.2, 3]], 0.25, { seg: 30, radial: 10 }), b.std('#d6674a', { metal: 0.5, rough: 0.4, name: 'surge_line' }));

  const sg = b.part('steam_generator', root, { label: 'Steam generator', info: 'A huge heat exchanger, 20 metres tall. Hot primary water flows through thousands of U-shaped tubes. Outside the tubes, separate clean water from the secondary loop boils into steam. The two waters never mix, so the steam is not radioactive. The tubes are the thinnest barrier in the loop, so they are checked often.' });
  b.add(sg, G.profile([[0, 5], [2.2, 5], [2.2, 14], [2.9, 15.2], [2.9, 22], [2.3, 24.2], [1.2, 24.9], [0, 25]], { seg: 40 }), steel(0.3), { p: [11, 0, 0] });
  const ut = [];
  for (const [x, z] of [[-0.8, 0.5], [-0.4, 0.5], [0, 0.5], [0.4, 0.5], [0.8, 0.5], [-0.6, -0.1], [-0.2, -0.1], [0.2, -0.1], [0.6, -0.1], [-0.4, -0.7], [0, -0.7], [0.4, -0.7]]) {
    const pts = [[x - 0.35, 7.5, z], [x - 0.35, 21, z], ...Array.from({ length: 7 }, (_, k) => { const th = Math.PI - (Math.PI * (k + 1)) / 8; return [x + 0.35 * Math.cos(th), 21 + 0.35 * Math.sin(th) + 1.2, z]; }), [x + 0.35, 21, z], [x + 0.35, 7.5, z]];
    ut.push(pipe(pts, 0.04, { seg: 24, radial: 6 }));
  }
  b.add(sg, G.merge(ut), 'copper', { p: [11, 0, 0] });

  const prz = b.part('pressurizer', root, { label: 'Pressurizer', info: 'A tank 14 metres tall that holds the pressure of the loop steady. In the lower part heaters boil water to make a steam bubble at the top. Heating the water raises the pressure and spraying cold water into the steam lowers it. Without it the loop would be pressed hard by changes in water temperature.' });
  b.add(prz, G.profile([[0, 5.6], [0.8, 5.7], [1.3, 6.2], [1.3, 16], [0.8, 16.7], [0, 16.8]], { seg: 28 }), steel(0.3), { p: [-6, 0, 3] });
  b.add(prz, G.cyl(1.15, 1.15, 5.2, 24), b.std('#2f78c4', { alpha: 0.7, rough: 0.1, double: true, name: 'water' }), { p: [-6, 8.8, 3] });
  b.add(prz, G.merge([-0.5, 0, 0.5].map((x) => G.cyl(0.07, 0.07, 1.6, 8).translate(x, 6.8, 0))), b.std('#e8892b', { emissive: '#c8501a', rough: 0.5, name: 'heater' }), { p: [-6, 0, 3] });

  const pump = b.part('coolant_pump', root, { label: 'Coolant pump', info: 'A big pump with a 6,000-kilowatt motor that drives about 5 tonnes of water a second round the loop. It has a flywheel to keep the pump running for a short time if the power fails, so cooling carries on while the reactor is shut down.' });
  b.add(pump, G.sphere(1.0, 20, 14), b.std('#4a82c4', { metal: 0.5, rough: 0.4, name: 'volute' }), { p: [5.6, 4.9, -3] });
  b.add(pump, G.cyl(0.85, 0.85, 3.4, 20), b.std('#2f6a4a', { metal: 0.4, rough: 0.5, name: 'pump_motor' }), { p: [5.6, 7.6, -3] });
  b.add(pump, G.cyl(1.0, 1.0, 0.5, 20), b.std('#ba8f26', { rough: 0.5, name: 'flywheel' }), { p: [5.6, 9.5, -3] });

  // Secondary loop and turbine hall
  const steamLine = [[11, 24.8, 0], [11, 30, 0], [21, 32, 0], [27, 25, 0], [30, 11, 0]];
  const sl = b.part('steam_line', root, { label: 'Steam line', info: 'A pipe that carries the steam from the steam generator out of the containment and across to the turbine. The steam is at about 280 degrees Celsius and 70 times atmospheric pressure. A valve in the line shuts in a second if the plant needs to isolate the steam.' });
  b.add(sl, pipe(steamLine, 0.55, { seg: 40, radial: 14 }), b.std('#d9dce0', { metal: 0.4, rough: 0.5, name: 'steam_pipe' }));

  const TY = 8;
  const tc = b.part('turbine_casing', root, { label: 'Turbine casing', info: 'The steel housing round the turbine. Steam goes in at high pressure into the small high-pressure part, then through the big low-pressure turbines, where it expands and slows down.' });
  const cas = b.std('#9fa8b2', { metal: 0.6, rough: 0.4, alpha: 0.35, double: true, name: 'casing' });
  b.add(tc, G.merge([[30.5, 3, 1.35], [36, 6, 2.5], [43, 6, 2.5]].map(([x, l, r]) => G.cyl(r, r, l, 28).rotateZ(Math.PI / 2).translate(x, TY, 0))), cas);
  b.add(tc, G.merge([33.5, 39.5].map((x) => G.cyl(1.0, 1.0, 1.5, 16).translate(x, TY - 3, 0))), cas);

  const tur = b.moving('turbine', root, { at: [40, TY, 0], label: 'Turbine', info: 'A shaft with rings of curved blades, spun by the steam, 1,500 or 1,800 turns a minute. The steam gives up its energy as it goes from the small blades to the big ones. The shaft is about 40 metres long and turns the generator directly.' });
  const rt = [];
  rt.push(G.cyl(0.3, 0.3, 27, 14).rotateZ(Math.PI / 2));
  for (const [x, r, l] of [[30.5, 1.15, 2.6], [36, 2.1, 5], [43, 2.1, 5]]) {
    const n = Math.round(l / 0.6);
    for (let i = 0; i < n; i++) rt.push(G.cyl(r * (0.55 + 0.45 * (i / n)), r * (0.55 + 0.45 * (i / n)), 0.07, 24).rotateZ(Math.PI / 2).translate(x - l / 2 + 0.3 + i * 0.6 - 40, 0, 0));
  }
  b.add(tur.part, G.merge(rt), b.std('#c8ccd2', { metal: 0.9, rough: 0.35, name: 'rotor' }), { p: [40, TY, 0] });
  b.place(tur.pivot, { p: [40, TY, 0] });

  const gen = b.part('generator', root, { label: 'Generator', info: 'The shaft turns a huge electromagnet inside coils of copper, which makes electricity, at about 1,000 megawatts, enough for a city of a million people. It is cooled by hydrogen gas and water, because even at 99 per cent efficiency it heats up by 10 megawatts.' });
  b.add(gen, G.cyl(1.8, 1.8, 9, 28).rotateZ(Math.PI / 2), b.std('#2f6a4a', { metal: 0.4, rough: 0.5, name: 'generator' }), { p: [51.5, TY, 0] });
  b.add(gen, G.merge([48.5, 51.5, 54.5].map((x) => G.cyl(1.9, 1.9, 0.4, 28).rotateZ(Math.PI / 2).translate(x, 0, 0))), b.std('#ba8f26', { metal: 0.5, rough: 0.5, name: 'band' }), { p: [0, TY, 0] });
  b.add(gen, G.rbox(2.6, 2.6, 2.6, 0.2), b.std('#8c9097', { rough: 0.5, name: 'exciter' }), { p: [57.2, TY, 0] });

  const cnd = b.part('condenser', root, { label: 'Condenser', info: 'A box under the low-pressure turbines where the used steam is cooled back into water by thousands of tubes carrying river or sea water. Turning steam into water leaves a vacuum behind, which pulls steam through the turbine. The water then goes back to the steam generators. Two thirds of the heat leaves the plant here.' });
  b.add(cnd, G.rbox(14, 3.3, 6, 0.3), b.std('#6a7f92', { metal: 0.5, rough: 0.5, name: 'condenser' }), { p: [39.5, FLOOR + 1.9, 0] });

  const flow = b.part('coolant_flow', root, { label: 'Moving coolant and steam', info: 'Markers that follow the water round the loops. Red is hot primary water, blue is cooled primary water and white is steam in the secondary loop.' });
  const swarm = (name, path, color, n, size = 0.28) => Array.from({ length: n }, (_, i) => {
    const pv = b.group(`pivot_${name}_${i}`, flow, { p: path[0], s: 0.001 });
    b.add(pv, G.sphere(size, 10, 8), b.std(color, { emissive: color, rough: 0.5, name }), {});
    return { pv, path };
  });
  const hotPath = [...hotLeg, [10.6, 8, 0.9], [10.6, 16, 0.9], [11.4, 17.6, 0], [11.4, 14, -0.9]];
  const coldPath = [[11.4, 8, -0.9], ...coldLeg, [0.6, 9.5, 0], [0.6, 12.5, 0], [1.5, 13.5, 0]];
  const steamPath = steamLine;
  const sw = [...swarm('hot', hotPath, '#ff6a3a', 6), ...swarm('cold', coldPath, '#5ab0ff', 6), ...swarm('steam', steamPath, '#ffffff', 6, 0.4)];
  b.clip('coolant_flow', sw.map(({ pv, path }, i) => travelTrack(pv, path, { phase: (i % 6) / 6, dur: 6, steps: 40 })));
  b.clip('insert_rods', [{ node: rods.pivot, move: [[0, [0, 0, 0]], [1.6, [0, -4.2, 0]], [3.5, [0, -4.2, 0]]] }]);
  b.clip('turbine_spin', [{ node: tur.pivot, rotate: Array.from({ length: 5 }, (_, i) => [i * 0.4, [(Math.PI / 2) * i, 0, 0]]) }]);
  void rod;
}

const shell = ['part_containment'];
export const actions = [
  { id: 'cutaway', label: 'Cut the containment open', description: 'Slices the containment dome in half to show the reactor, the steam generator, the pressurizer and the pump inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.5, loop: false, reversible: true },
  { id: 'insert_rods', label: 'Drop the control rods', description: 'The control rods slide down between the fuel bundles and soak up neutrons, which stops the chain reaction.', parts: ['part_control_rods', 'part_fuel_assemblies'], durationSec: 3.5, loop: false, reversible: true },
  { id: 'coolant_flow', label: 'Coolant and steam flow', description: 'Hot water flows from the reactor to the steam generator, cooled water goes back by the pump, and steam goes out to the turbine.', parts: ['part_coolant_flow', 'part_primary_pipes', 'part_steam_line'], durationSec: 6, loop: true, reversible: true },
  { id: 'turbine_spin', label: 'Turbine spins', description: 'The steam spins the turbine shaft, which turns the generator.', parts: ['part_turbine', 'part_generator'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'core_glow', label: 'The core glows', description: 'The fuel glows blue, the light made by fast particles in the water of the core.', parts: ['part_fuel_assemblies'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_fuel_assemblies' }] },
];
