import { rod, pipe, spin } from '../../mech.mjs';

// A coal-fired steam power station, metres, about 190 m long on a site 80 m deep: the hyperbolic cooling tower is 70 m tall, the chimney
// 90 m. It makes about 500 megawatts from 1,300 tonnes of coal an hour. Coal is burned in the boiler, steam turns the turbine, the
// turbine turns the generator, and the steam is condensed and cooled before it goes round again.
export const meta = {
  grade: '9-12',
  unit: 1,
  description: 'A steam power station: a coal store and conveyor, the boiler house with furnace, water tubes and steam drum, steam pipes, a turbine hall with turbine and generator, a condenser, a cooling tower, a chimney, and a transformer yard with a pylon. Run the plant, send power down the line, or cut the buildings open.',
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const gr = b.part('ground', root, { label: 'Site', info: 'The ground and the roads of the power station. A big plant needs flat land, a railway or ship for coal, a river or sea for cooling water, and a link to the power grid.', fixed: true });
  b.add(gr, G.rbox(200, 1, 90, 0.4), b.std('#6a7a4a', { rough: 1, name: 'ground' }), { p: [0, 0.5, 0] });
  b.add(gr, G.box(190, 0.1, 6), b.std('#3a3a3c', { rough: 0.9, name: 'road' }), { p: [0, 1.05, 34] });

  const coal = b.part('coal_yard', root, { label: 'Coal yard', info: 'The coal store and a conveyor belt. Coal arrives by train or ship and is piled up. It is crushed to a fine powder in mills before burning, which makes it burn quickly like a gas. A plant like this burns a trainload every hour.' });
  b.add(coal, G.blob(12, { ws: 14, hs: 8, amp: 0.15, squash: [1.5, 0.6, 1.1] }), b.std('#1e1e20', { rough: 0.95, name: 'coal' }), { p: [-84, 8, 8] });
  b.add(coal, G.merge([rod([-72, 6, 8], [-46, 24, 8], 0.35, 6), rod([-72, 7.5, 6.8], [-46, 25.5, 6.8], 0.15, 4), rod([-72, 7.5, 9.2], [-46, 25.5, 9.2], 0.15, 4)]), b.std('#6a6e74', { rough: 0.5, metal: 0.5, name: 'conveyor' }));
  const cf = b.moving('coal_feed', root, { at: [-72, 7, 8], label: 'Coal on the belt', info: 'Lumps of coal on the conveyor going up to the boiler house.' });
  b.add(cf.part, G.merge([0, 1, 2].map((k) => G.blob(0.8, { ws: 6, hs: 5, amp: 0.3 }).translate(-72 + k * 8, 6.9 + k * 4.3, 8))), b.std('#1e1e20', { rough: 0.95, name: 'coal' }));

  const bh = b.part('boiler_house', root, { label: 'Boiler house', info: 'A tall steel-framed building around the boiler. It has to be tall because the boiler hangs from the top frame: as it heats up, it expands by many centimetres downwards.' });
  const wall = b.std('#c0c4c8', { rough: 0.6, alpha: 0.35, double: true, name: 'wall' });
  b.add(bh, G.box(26, 44, 24), wall, { p: [-30, 23, 0] });
  const bo = b.part('boiler', root, { label: 'Boiler', info: 'A tall furnace whose walls are lined with vertical steel tubes full of water. Burning coal dust heats them to over 500 degrees Celsius and boils the water into high-pressure steam. The steam is then heated again to 540 degrees in superheater tubes at the top.' });
  b.add(bo, G.merge(Array.from({ length: 14 }, (_, i) => G.cyl(0.35, 0.35, 28, 6).translate(-37 + (i % 7) * 2.2, 17, i < 7 ? -4.5 : 4.5))), b.std('#c0703f', { metal: 1, rough: 0.35, name: 'water_tubes' }));
  b.add(bo, G.cyl(1.6, 1.6, 18, 16).rotateZ(Math.PI / 2).translate(-30, 40, 0), b.std('#8a8e94', { metal: 0.9, rough: 0.35, name: 'drum' }));
  const fn = b.part('furnace', root, { label: 'Furnace flame', info: 'The fire box at the bottom, where the pulverised coal and air burn in a huge ball of flame at 1,500 degrees Celsius. The heat reaches the tubes in the walls as radiation.' });
  b.add(fn, G.blob(3.4, { ws: 12, hs: 10, amp: 0.2, squash: [1.1, 1.6, 1.1] }), b.std('#ff8a1a', { emissive: '#ff5a10', alpha: 0.85, rough: 0.8, name: 'flame' }), { p: [-30, 8.5, 0] });

  const pi = b.part('steam_pipes', root, { label: 'Steam pipes', info: 'Thick-walled steel pipes that carry the steam from the boiler to the turbine at over 160 times atmospheric pressure. Steam that has done its work in the high-pressure part is led back to the boiler to be reheated before the next part.' });
  b.add(pi, pipe([[-28, 40, 0], [-20, 44, 0], [-10, 38, 0], [-8, 14, 0], [-5, 9, 0]], 0.7, { seg: 36, radial: 10 }), b.std('#c8a040', { metal: 0.9, rough: 0.35, name: 'steam_pipe' }));

  const th = b.part('turbine_hall', root, { label: 'Turbine hall', info: 'A long hall with the turbine and generator on a heavy concrete table, with an overhead crane for lifting parts. The foundation is kept free of the building so that vibration does not shake it.' });
  b.add(th, G.box(46, 20, 22), wall, { p: [4, 11, 0] });
  const tu = b.moving('turbine_rotor', root, { at: [4, 8, 0], label: 'Turbine', info: 'Steam rushes over rings of curved blades fixed to a shaft, and turns it at 3,000 revolutions a minute. Three sections in a row, high-pressure, intermediate and low-pressure, get bigger as the steam spreads out and cools. The last blades are over a metre long.' });
  [[-8, 1.4], [2, 2.0], [14, 3.0]].forEach(([x, r], i) => { b.add(tu.part, G.cyl(r, r, 7 + i * 2, 20).rotateZ(Math.PI / 2).translate(x, 8, 0), b.std('#d6453d', { metal: 0.7, rough: 0.4, name: 'casing' })); b.add(tu.part, G.cyl(r * 0.5, r * 0.5, 9 + i * 2, 12).rotateZ(Math.PI / 2).translate(x, 8, 0), 'steel'); });
  b.add(tu.part, G.cyl(0.5, 0.5, 40, 10).rotateZ(Math.PI / 2).translate(8, 8, 0), 'steel');
  const ge = b.moving('generator', root, { at: [28, 8, 0], label: 'Generator', info: 'A huge electromagnet spun inside coils of copper wire at 50 turns a second. As the magnetic field sweeps past the copper, it pushes current round the wires, which makes about 500 megawatts at 22,000 volts. It is cooled by hydrogen gas and water.' });
  b.add(ge.part, G.cyl(2.6, 2.6, 12, 24).rotateZ(Math.PI / 2).translate(28, 8, 0), b.std('#2f5a9a', { metal: 0.6, rough: 0.4, name: 'generator' }));
  b.add(ge.part, G.cyl(1.4, 1.4, 14, 14).rotateZ(Math.PI / 2).translate(28, 8, 0), 'copper');

  const co = b.part('condenser', root, { label: 'Condenser', info: 'A big box under the low-pressure turbine with thousands of thin tubes of cold water. The used steam touches them and turns back to water, which creates a vacuum, and so the steam is pulled through the turbine harder. The water is then pumped back to the boiler.' });
  b.add(co, G.rbox(12, 4, 7, 0.4), b.std('#8a8e94', { metal: 0.8, rough: 0.4, name: 'condenser' }), { p: [14, 3.2, 0] });
  b.add(co, G.merge(Array.from({ length: 10 }, (_, i) => G.cyl(0.15, 0.15, 13, 5).rotateZ(Math.PI / 2).translate(14, 1.8 + (i % 4) * 0.9, -2.6 + (i % 3) * 2.6))), b.std('#6ab0ff', { metal: 1, rough: 0.3, name: 'tubes' }));
  b.add(co, pipe([[14, 3, 3.5], [14, 1.6, 12], [40, 1.6, 12], [48, 2, 14]], 0.9, { seg: 24, radial: 10 }), b.std('#5a8ac8', { metal: 0.7, rough: 0.4, name: 'cooling_pipe' }));

  const ct = b.part('cooling_tower', root, { label: 'Cooling tower', info: 'The huge curved tower is a chimney for the heat of the water. Warm water from the condenser is sprayed inside and cooled by air rising through it, and a fraction evaporates, which makes the white cloud. The curved shape is strong and speeds the draught. It is not smoke.' });
  const prof = Array.from({ length: 16 }, (_, i) => { const t = i / 15; const r = 11 + 10 * (1 - t) ** 2 * (t < 1 ? 1 : 0) + 3 * Math.pow(Math.max(0, t - 0.55), 2) * 6; return [r, t * 70]; });
  b.add(ct, G.profile(prof, { seg: 36, smooth: 2 }), b.std('#b8b6b0', { rough: 0.9, double: true, name: 'tower' }), { p: [58, 1, 0] });
  b.add(ct, G.cyl(9, 9, 1.2, 20), b.mat('liquid:#3a86d6'), { p: [58, 1.6, 0] });

  const ch = b.part('chimney', root, { label: 'Chimney', info: 'A tall concrete flue, 90 metres high. It carries the gas from the boiler up into the air, away from the ground. Before that, the gas passes through filters that take out dust, and scrubbers that take out sulphur.' });
  b.add(ch, G.profile([[3.8, 0], [3.1, 40], [2.5, 88], [2.6, 90]], { seg: 20, smooth: 2 }), b.std('#9a9a96', { rough: 0.9, double: true, name: 'chimney' }), { p: [-58, 1, -22] });
  b.add(ch, G.merge([[-58, 0, -22], [-58, 0, -22]].map(() => rod([-44, 12, -8], [-58, 12, -22], 1.4, 8))), b.std('#8a8e94', { rough: 0.6, name: 'flue_duct' }));

  const tf = b.part('transformer', root, { label: 'Transformer', info: 'Steps the voltage up from 22,000 volts to 400,000 volts for the transmission line. At a higher voltage the same power needs less current, so less is lost as heat in the wires. Oil in the tank cools the coils.' });
  b.add(tf, G.rbox(9, 7, 6, 0.3), b.std('#6a6e74', { rough: 0.5, name: 'transformer' }), { p: [84, 4.5, 0] });
  b.add(tf, G.merge(Array.from({ length: 8 }, (_, i) => G.box(0.2, 5, 5).translate(80.5 + i * 0.5, 4.5, 0))), b.std('#8a8e94', { rough: 0.5, name: 'fins' }), { p: [3, 0, 0] });
  b.add(tf, G.merge([-2, 0, 2].map((z) => G.cyl(0.35, 0.5, 4, 8).translate(84, 10, z))), 'ceramic');
  const pl = b.part('power_line', root, { label: 'Pylon and power line', info: 'A steel lattice pylon that carries the three live wires, one for each phase, high above the ground away from people. The lines carry the power across the country to towns and factories, where more transformers bring the voltage down.' });
  const py = [];
  py.push(rod([93, 1, -3.5], [93, 34, -0.8], 0.3, 5), rod([93, 1, 3.5], [93, 34, 0.8], 0.3, 5), rod([99, 1, -3.5], [99, 34, -0.8], 0.3, 5), rod([99, 1, 3.5], [99, 34, 0.8], 0.3, 5));
  for (let y = 6; y < 34; y += 7) { py.push(rod([93, y, -3 + y * 0.07], [99, y + 5, 3 - y * 0.07], 0.12, 4), rod([99, y, -3 + y * 0.07], [93, y + 5, 3 - y * 0.07], 0.12, 4)); }
  py.push(G.box(0.3, 0.3, 14).translate(96, 28, 0), G.box(0.3, 0.3, 11).translate(96, 22, 0));
  b.add(pl, G.merge(py), b.std('#9aa0a6', { metal: 0.8, rough: 0.5, name: 'pylon' }));
  b.add(pl, G.merge([-6, 0, 6].map((z) => rod([84, 14, z * 0.3], [96, z === 0 ? 28 : 22, z], 0.12, 4))), 'black');

  b.clip('run', [{ node: tu.pivot, rotate: spin(0.5, 0, 6, 1) }, { node: ge.pivot, rotate: spin(0.5, 0, 6, 1) }]);
  b.clip('burn', [{ node: cf.pivot, move: [[0, [0, 0, 0]], [3, [8, 4.3, 0]], [3.01, [0, 0, 0]]] }]);
}

const shell = ['part_boiler_house', 'part_turbine_hall'];
export const actions = [
  { id: 'run', label: 'Run the turbine', description: 'Steam spins the turbine and the generator on the same shaft, three thousand times a minute in real life.', parts: ['part_turbine_rotor', 'part_generator', 'part_steam_pipes'], durationSec: 0.5, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_cooling_tower', params: { scale: 8 } }] },
  { id: 'burn', label: 'Burn coal', description: 'Coal moves up the belt and the furnace flame flickers. Water in the boiler tubes turns to steam.', parts: ['part_coal_feed', 'part_furnace', 'part_boiler', 'part_chimney'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_furnace', params: { scale: 5 } }, { id: 'vapor_plume', part: 'part_chimney', params: { scale: 5 } }] },
  { id: 'power_flow', label: 'Send power out', description: 'Electricity goes from the generator to the transformer and out along the power line.', parts: ['part_generator', 'part_transformer', 'part_power_line'], durationSec: 4, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_power_line', params: { path: [[28, 8, 0], [60, 3, 14], [84, 6, 0], [90, 14, 0], [96, 25, 0], [130, 24, 0]], speed: 20 } }] },
  { id: 'cutaway', label: 'Cut the buildings open', description: 'Slices the boiler house and the turbine hall through the middle so you see the boiler, the turbine and the generator inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
