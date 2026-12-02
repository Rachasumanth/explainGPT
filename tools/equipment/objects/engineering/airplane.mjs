import { ringOf, spin } from '../../mech.mjs';

// Twin-engine airliner, metres, nose towards +X. Control surfaces and the landing gear hang on pivots at their
// hinges. The fuselage skin is a shell so a cutaway shows the cabin.
export const meta = {
  grade: '6-8',
  description: 'A twin-engine airliner: fuselage with cabin and cockpit, swept wings with ailerons and flaps, two turbofan engines with spinning fans, tail fin with rudder, tail planes with elevators, and retractable landing gear. Move the control surfaces to see how a plane steers.',
};

const YF = 5.0; // fuselage axis height
const WY = YF - 1.5;
const alongX = { r: [0, 0, Math.PI / 2] };
const rad = (d) => (d * Math.PI) / 180;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const white = b.std('#f2f4f5', { rough: 0.3, coat: 0.7, name: 'airframe' });
  const navy = b.std('#2a4a8a', { rough: 0.35, coat: 0.7, name: 'livery' });
  const dark = b.std('#1d2330', { rough: 0.2, name: 'glass_dark' });

  const skin = G.paint(G.at(G.profile([[0, 20.4], [0.9, 19.9], [1.6, 18.6], [2.1, 16], [2.35, 12.5], [2.35, -8], [2.2, -12], [1.7, -16], [1.0, -19], [0.5, -20.2], [0.0, -20.5]], { seg: 40, smooth: 3 }), { ...alongX, p: [0, 0, 0] }), (x, y) => (y < -1.0 ? [0.16, 0.29, 0.54] : [0.95, 0.96, 0.97]));
  const fus = b.part('fuselage', root, { label: 'Fuselage', info: 'The long tube that holds the passengers, the cargo and the crew. It is pressurised, so the thin aluminium skin is strong like a drinks can.' });
  b.add(fus, skin, b.std('#ffffff', { rough: 0.3, coat: 0.7, double: true, name: 'skin' }), { p: [0, YF, 0] });
  const wins = [];
  for (let x = -9; x <= 11.5; x += 0.85) for (const z of [-1, 1]) wins.push(G.at(G.box(0.38, 0.5, 0.06), { p: [x, YF + 0.55, z * 2.32] }));
  b.add(fus, G.merge(wins), dark);
  const door = [];
  for (const x of [13, -11]) for (const z of [-1, 1]) door.push(G.at(G.box(1.0, 2.0, 0.05), { p: [x, YF + 0.3, z * 2.2] }));
  b.add(fus, G.merge(door), b.std('#c9ced4', { rough: 0.5, name: 'door' }));

  const cockpit = b.part('cockpit', root, { label: 'Cockpit', info: 'Where the two pilots sit. The glass windscreen is built to survive a bird strike at speed.' });
  b.add(cockpit, G.merge([[-0.62, 0], [0.62, 0]].map(([z]) => G.at(G.rbox(1.3, 0.55, 0.08, 0.05), { p: [17.4, YF + 0.9, z * 1.7 * 0.0 + (z < 0 ? -1.0 : 1.0)], r: [0, z < 0 ? 0.5 : -0.5, 0] }))), dark);
  b.add(cockpit, G.merge([[-1], [1]].map(([s]) => G.at(G.rbox(0.9, 0.8, 0.7, 0.1), { p: [17.5, YF - 0.1, s * 0.6] }))), 'plastic:#2a2c30');
  b.add(cockpit, G.rbox(0.7, 0.3, 2.0, 0.05), b.std('#394150', { rough: 0.6, name: 'panel' }), { p: [18.4, YF + 0.35, 0] });

  const cabin = b.part('cabin', root, { label: 'Passenger cabin', info: 'Rows of seats with one aisle between them. Fresh air is pumped in and the cabin is kept at the pressure of a mountain top, not of the height the plane flies at.' });
  b.add(cabin, G.rbox(24, 0.16, 3.9, 0.04), b.std('#7d8590', { rough: 0.9, name: 'floor' }), { p: [1.5, YF - 0.9, 0] });
  const seats = [];
  for (let x = -9; x <= 11.5; x += 1.15) for (const z of [-1.3, -0.65, 0.65, 1.3]) seats.push(G.at(G.box(0.5, 0.75, 0.5), { p: [x, YF - 0.45, z] }), G.at(G.box(0.12, 0.7, 0.5), { p: [x - 0.25, YF + 0.05, z] }));
  b.add(cabin, G.merge(seats), b.std('#2a63b8', { rough: 0.9, name: 'seat_fabric' }));

  const planform = (sign) => [[3.6, 2.2], [-2.8, 2.2], [-9, 18.8], [-7.2, 19.4], [-6.4, 18.8], [3.8 * 0 - 0.0, 2.2]].map(([x, z]) => [x, z * sign]);
  const wingGeo = (sign) => {
    const out = [[3.6, 2.1], [-3, 2.1], [-9.2, 18.6], [-7.6, 19.4], [-5.2, 18.6]];
    const pts = out.map(([x, z]) => [x, z * sign]);
    return G.at(G.extrudeB(sign > 0 ? pts : pts.reverse(), 0.42, { bevel: 0.14 }), { r: [Math.PI / 2, 0, 0], p: [0, WY, 0] });
  };
  void planform;
  const wings = b.part('wings', root, { label: 'Wings', info: 'Air flowing over the curved top of a wing is faster, so the pressure above is lower. The difference lifts the plane. The wings are swept back to fly efficiently at high speed, and the fuel is stored inside them.' });
  for (const s of [1, -1]) {
    b.add(wings, wingGeo(s), white);
    b.add(wings, G.at(G.rbox(1.6, 0.4, 0.9, 0.1), { p: [-9.0, WY + 0.9, s * 18.9], r: [0, 0, 0.3] }), navy, {});
  }
  const flapBox = (x0, x1, z0, z1, sign) => [[x0, z0 * sign], [x1, z0 * sign], [x1 + 0.0, z1 * sign], [x0, z1 * sign]];
  // trailing edge x at span z: along the line (-3,2.1) to (-9.2,18.6)
  const te = (z) => -3 - ((z - 2.1) / 16.5) * 6.2;
  const surface = (name, label, info, z0, z1, depth, sign) => {
    const hx = (te(z0) + te(z1)) / 2 + depth * 0.2;
    const m = b.moving(name, root, { at: [hx, WY, sign * (z0 + z1) / 2], label, info });
    const pts = [[hx + depth * 0.1, z0], [te(z0) - 0.35, z0], [te(z1) - 0.35, z1], [hx + depth * 0.1, z1]].map(([x, z]) => [x, z * sign]);
    b.add(m.part, G.at(G.extrudeB(sign > 0 ? pts : pts.slice().reverse(), 0.3, { bevel: 0.08 }), { r: [Math.PI / 2, 0, 0], p: [0, WY - 0.02, 0] }), navy);
    return m;
  };
  const ail = [surface('aileron_right', 'Right aileron', 'A hinged panel on the outer wing. It goes up on one wing and down on the other, and the plane rolls.', 13, 18, 1.8, 1), surface('aileron_left', 'Left aileron', 'The matching panel on the left wing. When it goes down the right one goes up.', 13, 18, 1.8, -1)];
  const flap = [surface('flap_right', 'Right flap', 'Flaps slide back and down on take-off and landing. They make the wing curve more, so it lifts well at low speed.', 4.4, 11.5, 2.4, 1), surface('flap_left', 'Left flap', 'The left flap, which moves with the right one.', 4.4, 11.5, 2.4, -1)];

  const eng = b.part('engines', root, { label: 'Jet engines', info: 'Two turbofans hang under the wings. A big fan at the front pushes a lot of air round the outside of the core, and that makes most of the thrust.' });
  const fans = [];
  for (const s of [1, -1]) {
    const ez = s * 7.6;
    b.add(eng, G.at(G.profile([[1.1, -2.2], [1.25, -1.8], [1.4, -0.6], [1.35, 1.2], [1.2, 2.3], [0.7, 2.9], [0.45, 3.2]], { seg: 32, smooth: 3 }), { ...alongX }), b.std('#d5d9de', { metal: 0.5, rough: 0.35, coat: 0.5, double: true, name: 'nacelle' }), { p: [-3.0 + 1.6, WY - 1.4, ez] });
    b.add(eng, G.at(G.profile([[0, 3.0], [0.34, 2.75], [0.48, 2.4]], { seg: 16, smooth: 2 }), { ...alongX, p: [0, 0, 0] }), 'iron', { p: [-3.0 + 1.6 - 2.35 - 0.0, WY - 1.4, ez], r: [0, Math.PI, 0] });
    const fp = b.group(`pivot_fan_${s > 0 ? 'right' : 'left'}`, eng, { p: [-3.0 + 1.6 - 1.6, WY - 1.4, ez] });
    b.add(fp, G.at(G.cone(0.38, 0.8, 16), { r: [0, 0, Math.PI / 2], p: [0.55, 0, 0] }), 'white');
    b.add(fp, ringOf(18, (a) => G.at(G.box(0.1, 1.0, 0.24), { p: [0.1, Math.cos(a) * 0.82, Math.sin(a) * 0.82], r: [a, 0.4, 0] })), b.std('#c9ced4', { metal: 1, rough: 0.3, name: 'fan' }));
    fans.push(fp);
    b.add(eng, G.merge([G.at(G.box(1.3, 1.2, 0.35), { p: [-1.2, WY - 0.5, ez], r: [0, 0, 0] })]), white, {});
  }

  const fin = b.part('vertical_fin', root, { label: 'Fin', info: 'The tall fixed part of the tail. It keeps the nose pointing straight ahead, like the feathers of an arrow.' });
  b.add(fin, G.at(G.extrudeB([[-11.4, 0], [-18.4, 0], [-20.2, 7.4], [-17.1, 7.4]], 0.5, { bevel: 0.15 }), { p: [0, YF + 1.8, 0] }), navy);
  const rudder = b.moving('rudder', root, { at: [-18.2, YF + 5.4, 0], label: 'Rudder', info: 'The hinged back edge of the fin. Moving it left or right turns the nose to that side.' });
  b.add(rudder.part, G.at(G.extrudeB([[-18.3, 0], [-20.3, 0], [-20.6, 7.2], [-19.4, 7.2]], 0.34, { bevel: 0.1 }), { p: [0, YF + 1.9, 0] }), white);
  const tailplane = b.part('tailplane', root, { label: 'Tailplane', info: 'A small wing on the tail. It stops the nose from bobbing up and down.' });
  const stabGeo = (s) => G.at(G.extrudeB(([[-14.0, 1.0], [-18.2, 1.0], [-20.4, 7.6], [-19.2, 7.6], [-16.8, 7.0]].map(([x, z]) => [x, z * s]))[s > 0 ? 'slice' : 'reverse'](), 0.32, { bevel: 0.1 }), { r: [Math.PI / 2, 0, 0], p: [0, YF + 1.2, 0] });
  b.add(tailplane, stabGeo(1), white);
  b.add(tailplane, stabGeo(-1), white);
  const elev = [1, -1].map((s) => {
    const m = b.moving(s > 0 ? 'elevator_right' : 'elevator_left', root, { at: [-19.0, YF + 1.2, s * 4.6], label: s > 0 ? 'Right elevator' : 'Left elevator', info: 'The hinged back edge of the tailplane. Moving both up pushes the tail down and lifts the nose.' });
    b.add(m.part, G.at(G.extrudeB([[-19.0, 2.4 * s], [-20.1, 2.4 * s], [-20.35, 7.4 * s], [-19.3, 7.4 * s]].map(([x, z]) => [x, z]).slice(s > 0 ? 0 : 0), 0.26, { bevel: 0.07 }), { r: [Math.PI / 2, 0, 0], p: [0, YF + 1.2, 0] }), navy);
    return m;
  });

  const gear = b.part('landing_gear', root, { label: 'Landing gear', info: 'Wheels on strong legs with shock absorbers. After take-off they fold up into the body to cut drag.' });
  const nose = b.group('pivot_nose_gear', gear, { p: [15.4, YF - 2.0, 0] });
  b.add(nose, G.cyl(0.14, 0.14, 2.6, 8), 'chrome', { p: [0, -1.3, 0] });
  b.add(nose, G.merge([-0.4, 0.4].map((z) => G.at(G.rcyl(0.55, 0.38, 0.1, 18), { p: [0, -2.45, z], r: [Math.PI / 2, 0, 0] }))), 'rubber');
  const main = [1, -1].map((s) => {
    const mg = b.group(`pivot_main_gear_${s > 0 ? 'right' : 'left'}`, gear, { p: [-1.5, WY - 0.3, s * 4.4] });
    b.add(mg, G.cyl(0.2, 0.2, 2.4, 10), 'chrome', { p: [0, -1.1, 0] });
    b.add(mg, G.rbox(3.3, 0.35, 0.5, 0.05), 'iron', { p: [0, -2.3, 0] });
    b.add(mg, G.merge([-1.1, 1.1].flatMap((x) => [-0.55, 0.55].map((z) => G.at(G.rcyl(0.55, 0.42, 0.1, 18), { p: [x, -2.45, z], r: [Math.PI / 2, 0, 0] })))), 'rubber');
    return { mg, s };
  });

  const T = 3;
  b.clip('spin_engines', fans.map((f) => ({ node: f, rotate: spin(1, 0, 3, 1, 12) })));
  b.clip('control_surfaces', [
    ...ail.map((m, i) => ({ node: m.pivot, rotate: [[0, [0, 0, 0]], [0.75, [0, 0, (i ? -1 : 1) * 0.4]], [2.25, [0, 0, (i ? 1 : -1) * 0.4]], [3, [0, 0, 0]]] })),
    ...elev.map((m) => ({ node: m.pivot, rotate: [[0, [0, 0, 0]], [0.75, [0, 0, 0.4]], [2.25, [0, 0, -0.4]], [3, [0, 0, 0]]] })),
    { node: rudder.pivot, rotate: [[0, [0, 0, 0]], [0.75, [0, 0.4, 0]], [2.25, [0, -0.4, 0]], [3, [0, 0, 0]]] },
  ]);
  b.clip('flaps', flap.map((m) => ({ node: m.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, 0, -0.6]]] })));
  b.clip('retract_gear', [
    { node: nose, rotate: [[0, [0, 0, 0]], [2, [0, 0, 1.45]]] },
    ...main.map(({ mg, s }) => ({ node: mg, rotate: [[0, [0, 0, 0]], [2, [-s * 1.45, 0, 0]]] })),
  ]);
  void T;
}

const shell = ['part_fuselage', 'part_cockpit'];

export const actions = [
  { id: 'spin_engines', label: 'Spin the engine fans', description: 'The big fans at the front of both engines spin up.', parts: ['part_engines'], durationSec: 1, loop: true, reversible: true },
  { id: 'control_surfaces', label: 'Move the control surfaces', description: 'The ailerons tip in opposite directions to roll the plane, the elevators tip to pitch the nose, and the rudder swings to yaw.', parts: ['part_aileron_right', 'part_aileron_left', 'part_elevator_right', 'part_elevator_left', 'part_rudder'], durationSec: 3, loop: false, reversible: true },
  { id: 'flaps', label: 'Lower the flaps', description: 'The flaps slide down at the back of each wing, as they do for take-off and landing.', parts: ['part_flap_right', 'part_flap_left', 'part_wings'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'retract_gear', label: 'Retract the landing gear', description: 'After take-off the nose wheel folds backward and the main wheels fold inward into the body.', parts: ['part_landing_gear'], durationSec: 2, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the fuselage skin and cockpit so the seats, aisle and floor of the cabin can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
