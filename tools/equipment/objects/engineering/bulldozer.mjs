import { spin, rod } from '../../mech.mjs';
import { crawlerSide } from '../../crawler.mjs';
import { addRam, pin } from '../../rams.mjs';

// A crawler bulldozer, metres: 5.6 m long with the blade, 3.4 m wide at the blade, 3.4 m tall to the roof, facing +X. The blade is
// raised and lowered by two rams. The track shoes are drawn as one plate with cleats, a real shoe is a dozen pieces.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A bulldozer with two steel tracks, a yellow body and engine hood, an open cab with a seat, an exhaust stack, a big curved blade on two arms and two hydraulic rams that lift it. Raise and lower the blade, drive forward, start the engine, or cut the hood open to see the engine.',
};

const Y = '#e0a806';

export async function build(b) {
  const { G } = b;
  const dz = b.group('pivot_dozer', b.root, {});
  const yellow = b.std(Y, { rough: 0.5, coat: 0.25, name: 'dozer_paint' });
  const dark = b.std('#2a2d31', { rough: 0.7, name: 'dozer_dark' });
  const L = crawlerSide(b, dz, 1, { L: 3.3, H: 1.15, T: 0.62, zc: 1.05 });
  const R = crawlerSide(b, dz, -1, { L: 3.3, H: 1.15, T: 0.62, zc: 1.05 });
  const ch = b.part('chassis', dz, { label: 'Chassis', info: 'A strong steel box frame between the tracks. It carries the engine, the cab and the blade arms, and it is built to take the push of the blade, which can be as much as the weight of the machine itself.' });
  b.add(ch, G.rbox(3.0, 0.8, 1.5, 0.1), yellow, { p: [-0.15, 1.25, 0] });
  b.add(ch, G.rbox(1.2, 0.5, 2.4, 0.08), dark, { p: [-1.7, 0.95, 0] });
  const hood = b.part('hood', dz, { label: 'Engine hood', info: 'A cover that hides the engine. The sloping front lets the driver see the blade, and a grille at the front lets air in to the radiator. The panels lift for repairs.' });
  b.add(hood, G.rbox(1.8, 0.95, 1.6, 0.15), yellow, { p: [1.0, 2.0, 0] });
  b.add(hood, G.rbox(0.05, 0.6, 1.2, 0.02), dark, { p: [1.93, 2.0, 0] });
  const en = b.part('engine', dz, { label: 'Engine', info: 'A big diesel engine of six cylinders that makes about 150 kilowatts, or 200 horsepower. It turns a pump that pushes oil to the rams and a transmission that drives the tracks. Diesel burns by compression alone, without a spark.' });
  b.add(en, G.rbox(1.1, 0.7, 0.8, 0.08), b.std('#4a5058', { metal: 0.4, rough: 0.5, name: 'engine_block' }), { p: [0.95, 1.9, 0] });
  b.add(en, G.cyl(0.35, 0.35, 0.1, 18).rotateZ(Math.PI / 2), b.std('#2a2d31', { rough: 0.6, name: 'fan' }), { p: [1.65, 1.95, 0] });
  b.add(en, G.rbox(0.15, 0.7, 1.1, 0.03), b.std('#7a5a3a', { metal: 0.3, rough: 0.6, name: 'radiator' }), { p: [1.78, 1.95, 0] });
  const ex = b.part('exhaust', dz, { label: 'Exhaust stack', info: 'A tall pipe that carries the hot exhaust above the driver. Black smoke when the engine is working hard is unburnt fuel, as the engine takes in more fuel than it can burn.' });
  b.add(ex, G.cyl(0.07, 0.07, 1.0, 10), dark, { p: [1.3, 2.9, 0.55] });
  b.add(ex, G.cyl(0.1, 0.07, 0.1, 10), dark, { p: [1.3, 3.45, 0.55] });
  const cab = b.part('cab', dz, { label: 'Cab', info: 'A cage with a roof over the driver, strong enough to protect the driver if the machine rolls over or something falls. It is called a ROPS, a roll-over protective structure. The driver steers with two levers, one for each track.' });
  b.add(cab, G.merge([[-0.35, 0.75], [-0.35, -0.75], [-1.5, 0.75], [-1.5, -0.75]].map(([x, z]) => G.cyl(0.07, 0.07, 1.6, 8).translate(x, 2.55, z))), dark);
  b.add(cab, G.rbox(1.5, 0.12, 1.8, 0.04), dark, { p: [-0.9, 3.4, 0] });
  b.add(cab, G.rbox(0.5, 0.15, 0.5, 0.05), b.std('#17181a', { rough: 0.9, name: 'seat' }), { p: [-0.95, 1.8, 0] });
  b.add(cab, G.rbox(0.1, 0.6, 0.5, 0.05), b.std('#17181a', { rough: 0.9, name: 'seat' }), { p: [-1.2, 2.1, 0] });
  b.add(cab, G.merge([-0.2, 0.2].map((z) => G.cyl(0.02, 0.02, 0.5, 6).translate(-0.55, 2.1, z))), 'steel');

  const bl = b.moving('blade_assembly', dz, { at: [-0.2, 0.7, 0], label: 'Blade and arms', info: 'The blade with its two push arms. The arms are hinged to the chassis and swing the blade up and down. The curved face rolls the earth forward so it does not spill over the top.' });
  const arm = b.part('blade_arms', bl.part, { label: 'Push arms', info: 'Two steel arms hinged to the sides of the chassis. They carry the push from the blade into the whole machine. The blade is lifted by the rams and lowered by its own weight.' });
  for (const s of [-1, 1]) b.add(arm, G.merge([rod([-0.2, 0.7, s * 1.45], [3.0, 0.65, s * 1.6], 0.1), pin([-0.2, 0.7, s * 1.45], 0.12, 0.3)]), yellow);
  const bd = b.part('blade', bl.part, { label: 'Blade', info: 'A wide steel blade with a curve, the moldboard, and a hard cutting edge on the bottom. The edge is replaceable, since it wears away like the tip of a pencil. Pushing the blade along shaves the ground flat or moves a pile of earth.' });
  b.add(bd, G.extrudeB([[0, 0.05], [0.18, 0.1], [0.28, 0.5], [0.05, 1.1], [-0.4, 1.35], [-0.45, 1.25], [-0.1, 1.05], [0.1, 0.55]], 3.4, { bevel: 0.03 }), yellow, { p: [3.25, 0.2, 0] });
  b.add(bd, G.box(0.1, 0.12, 3.4), b.std('#cfd3d8', { metal: 0.6, rough: 0.5, name: 'cutting_edge' }), { p: [3.4, 0.2, 0] });
  const ramInfo = 'A hydraulic ram, a steel cylinder with a rod. Oil pumped into the cylinder pushes the rod out, and the oil pressure is about 200 times the pressure of the air around us, so a small ram can lift a very heavy blade.';
  // Rams run from brackets on the hood sides, outside the tracks' inner edge, down to lugs on the back of the blade.
  const A = [1.55, 1.75];
  const B0 = [2.9, 1.25];
  const rams = [-1, 1].map((s) => addRam(b, dz, `lift_ram_${s > 0 ? 'left' : 'right'}`, { A, B0, P: [-0.2, 0.7], z: s * 0.98, r: 0.1, color: '#3a3f46', label: `Lift ram (${s > 0 ? 'left' : 'right'})`, info: ramInfo }));
  for (const s of [-1, 1]) {
    b.add(ch, G.rbox(0.3, 0.5, 0.3, 0.05), yellow, { p: [A[0], A[1] - 0.1, s * 0.92] });
    b.add(bd, G.rbox(0.3, 0.3, 0.3, 0.05), yellow, { p: [B0[0] + 0.1, B0[1] + 0.05, s * 0.98] });
  }

  const T = 4;
  const turns = 8 / (2 * Math.PI * 0.4);
  const pivs = [...L.pivots, ...R.pivots];
  b.clip('drive', [{ node: dz, move: [[0, [0, 0, 0]], [T, [8, 0, 0]]] }, ...pivs.map((p) => ({ node: p, rotate: spin(T, 2, turns, -1, 16) }))]);
  const lift = [[0, 0], [1.6, 0.4], [3.2, 0.4], [4.4, -0.12], [5.6, 0]];
  b.clip('blade_lift', [{ node: bl.pivot, rotate: lift.map(([t, a]) => [t, [0, 0, a]]) }, ...rams.flatMap((r) => r.tracks(lift))]);
}

const shell = ['part_hood', 'part_chassis'];
export const actions = [
  { id: 'blade_lift', label: 'Raise and lower the blade', description: 'The blade lifts about a metre off the ground, holds, and then goes down below the surface of the ground as it does when digging in, before coming back to rest.', parts: ['part_blade_assembly', 'part_blade', 'part_lift_ram_left', 'part_lift_ram_right'], durationSec: 5.6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'drive', label: 'Drive forward', description: 'The dozer drives 8 metres forward and the sprocket, the idler and all the road wheels turn.', parts: ['part_wheels_left', 'part_wheels_right', 'part_track_left', 'part_track_right'], durationSec: 4, loop: false, reversible: true },
  { id: 'engine_on', label: 'Start the engine', description: 'Smoke rises from the exhaust stack as the diesel engine runs.', parts: ['part_exhaust', 'part_engine'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_exhaust' }] },
  { id: 'cutaway', label: 'Cut the hood open', description: 'Cuts the engine hood and the chassis in half from front to back to show the engine block, the fan and the radiator.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
