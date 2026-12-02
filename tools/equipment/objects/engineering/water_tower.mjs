import { rod } from '../../mech.mjs';

// A steel water tower, metres: tank 10 m across, 8 m tall, on six legs, the base of the tank 22 m up. A pump house and a riser pipe at the foot.
// The water is a pivot whose height is scaled, so the 'fill' clip raises the level; the tank is the cutaway shell.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A water tower with a round steel tank on six braced legs, a ladder, a roof, a riser pipe and a pump house at the bottom. Pump water up and see the level rise in the tank, then open the tap and watch it fall, or cut the tank open.',
};

const LEG_H = 22;
const TANK_H = 8;

export async function build(b) {
  const { G } = b;
  const steel = b.std('#8c9aa6', { rough: 0.5, metal: 0.4, name: 'tower_steel' });
  const legs = b.part('legs', b.root, { label: 'Legs', info: 'Six steel legs that lift the tank high above the town. The height matters: water pressure comes from the weight of the water above the pipe, and about 10 metres of height gives the pressure of one atmosphere. A tank 30 metres up gives a good flow to taps in tall buildings.', fixed: true });
  const lg = [];
  const brace = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const a2 = ((k + 1) / 6) * Math.PI * 2;
    const at = (ang, r, y) => [Math.cos(ang) * r, y, Math.sin(ang) * r];
    lg.push(rod(at(a, 7.2, 0), at(a, 4.2, LEG_H), 0.28, 8));
    for (const [y0, y1] of [[0, 8], [8, 15], [15, LEG_H]]) {
      const r0 = 7.2 - (3 * y0) / LEG_H;
      const r1 = 7.2 - (3 * y1) / LEG_H;
      brace.push(rod(at(a, r0, y0), at(a2, r1, y1), 0.1, 6), rod(at(a2, r0, y0), at(a, r1, y1), 0.1, 6));
      brace.push(rod(at(a, r1, y1), at(a2, r1, y1), 0.14, 6));
    }
  }
  b.add(legs, G.merge(lg), steel);
  const br = b.part('bracing', b.root, { label: 'Cross bracing', info: 'Thin crossed steel rods between the legs. They are held in tension, which stops the tower twisting or leaning when the wind pushes against the tank.', fixed: true });
  b.add(br, G.merge(brace), b.std('#5f6b75', { rough: 0.6, metal: 0.4, name: 'tower_brace' }));

  const tank = b.part('tank', b.root, { label: 'Tank', info: 'A big steel tank, painted to stop rust, holding as much as a million litres. Steel is strong enough, and cheap, and a round shape spreads the push of the water evenly over the walls.' });
  b.add(tank, G.profile([[0, LEG_H], [3.5, LEG_H], [5, LEG_H + 1.2], [5.1, LEG_H + 2], [5.1, LEG_H + TANK_H], [5.5, LEG_H + TANK_H + 0.2, 1], [4.8, LEG_H + TANK_H + 0.6], [0, LEG_H + TANK_H + 3.2]], { seg: 40, smooth: 2 }), b.std('#a9b7c4', { rough: 0.5, metal: 0.2, double: true, name: 'tank_paint' }));
  b.add(tank, G.cyl(0.25, 0.25, 1.4, 8), 'steel', { p: [0, LEG_H + TANK_H + 3.8, 0] });
  const water = b.moving('water', b.root, { at: [0, LEG_H + 0.4, 0], label: 'Water', info: 'The water in the tank. The level goes up when the pump runs and down when people use water, so the tower acts as a store that evens out the demand through the day.' });
  b.add(water.part, G.profile([[0, LEG_H + 0.4], [3.0, LEG_H + 0.4], [4.3, LEG_H + 1.5, 1], [4.55, LEG_H + 2.2], [4.55, LEG_H + TANK_H - 0.4], [0, LEG_H + TANK_H - 0.4]], { seg: 36, smooth: 1 }), b.std('#3a86d6', { alpha: 0.85, rough: 0.08, coat: 0.5, double: true, name: 'tower_water' }));
  water.pivot.setScale([1, 0.55, 1]);

  const ladder = b.part('ladder', b.root, { label: 'Ladder', info: 'A ladder with a safety cage up to the tank, for the workers who inspect and paint it.', fixed: true });
  const lad = [rod([5.6, 0, 0.3], [4.2, LEG_H, 0.3], 0.07, 6), rod([5.6, 0, -0.3], [4.2, LEG_H, -0.3], 0.07, 6)];
  for (let i = 1; i < 26; i++) { const t = i / 26; lad.push(rod([5.6 - 1.4 * t, t * LEG_H, 0.3], [5.6 - 1.4 * t, t * LEG_H, -0.3], 0.04, 5)); }
  b.add(ladder, G.merge(lad), b.std('#c9a02a', { rough: 0.6, metal: 0.3, name: 'ladder_paint' }));

  const pipe = b.part('riser_pipe', b.root, { label: 'Riser pipe', info: 'The main pipe in the middle. Water goes up it from the pump to the tank, and comes down it again to the town. The same pipe does both jobs.', fixed: true });
  b.add(pipe, G.cyl(0.55, 0.55, LEG_H, 14), b.std('#3d7bd1', { rough: 0.5, metal: 0.3, name: 'riser' }), { p: [0, LEG_H / 2, 0] });
  b.add(pipe, G.cyl(0.4, 0.4, 7, 12).rotateZ(Math.PI / 2), b.std('#3d7bd1', { rough: 0.5, metal: 0.3, name: 'riser' }), { p: [-3.5, 1.2, 0] });
  const pump = b.part('pump_house', b.root, { label: 'Pump house', info: 'A small brick building at the foot. A pump in it pushes water up the pipe against gravity, using an electric motor. It usually works at night, when electricity is cheap and little water is used.', fixed: true });
  b.add(pump, G.rbox(4, 2.8, 3.2, 0.1), b.std('#a4513a', { rough: 0.9, name: 'brick' }), { p: [-8.2, 1.4, 0] });
  b.add(pump, G.box(4.4, 0.25, 3.6), b.std('#4a4f55', { rough: 0.8, name: 'pump_roof' }), { p: [-8.2, 2.9, 0] });
  b.add(pump, G.box(0.9, 1.7, 0.1), b.std('#3b4a5a', { rough: 0.6, name: 'pump_door' }), { p: [-8.2, 0.9, 1.65] });
  b.add(pump, G.cyl(0.35, 0.35, 5, 10).rotateZ(Math.PI / 2), b.std('#3d7bd1', { rough: 0.5, name: 'riser' }), { p: [-5.2, 1.2, 0] });

  const T = 6;
  b.clip('fill', [{ node: water.pivot, scale: [[0, [1, 0.12, 1]], [T, [1, 1, 1]]] }]);
  b.clip('drain', [{ node: water.pivot, scale: [[0, [1, 1, 1]], [T, [1, 0.12, 1]]] }]);
}

const shell = ['part_tank'];
export const actions = [
  { id: 'fill', label: 'Pump water up', description: 'The pump runs and the water level in the tank rises from nearly empty to full. Cut the tank open to watch it rise.', parts: ['part_water', 'part_pump_house', 'part_riser_pipe'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false }, effects: [{ id: 'liquid_wave', part: 'part_water' }] },
  { id: 'drain', label: 'Use the water', description: 'People turn on taps in the town, water flows out of the tank down the pipe and the level falls.', parts: ['part_water', 'part_riser_pipe'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the tank open', description: 'Cuts the tank in half to show how much water is in it.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
