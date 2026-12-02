// A ceiling fan hanging from a square of ceiling, one unit is a centimetre. The lowest point of the light is y=0, the ceiling tile is at the top
// at 66 cm. The rotor (motor can, brackets and five blades) spins about the vertical axis on its own pivot; the light, the switch box and the
// downrod stay still.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A ceiling fan with a downrod from the ceiling, a motor, five wooden blades on brackets and a light underneath. Spin the blades, flip the direction, switch on the light, or cut the motor housing open to see the coils.',
};

const BLADES = 5;
const HUB_Y = 31;

export async function build(b) {
  const { G } = b;
  const white = b.std('#b9b7ae', { rough: 0.55, coat: 0.2, name: 'fan_housing' });
  const ceil = b.part('ceiling', b.root, { label: 'Ceiling', info: 'A square of the ceiling the fan is fixed to. The fan hangs from a strong box bolted to the beams, because a fan weighs several kilograms and shakes as it turns.', fixed: true });
  b.add(ceil, G.box(46, 3, 46), b.std('#a89f88', { rough: 1, name: 'ceiling' }), { p: [0, 66, 0] });
  const rod = b.part('downrod', b.root, { label: 'Downrod', info: 'A steel tube that holds the motor down from the ceiling, so the blades have room to move air below. Wires for the motor and the light run up inside it.', fixed: true });
  b.add(rod, G.cyl(1.2, 1.2, 28, 14), 'brushed:#7e848b', { p: [0, 47, 0] });
  b.add(rod, G.profile([[0, 64.4], [6, 64.4], [7, 62], [3, 58], [1.6, 55], [0, 55]], { seg: 30, smooth: 2 }), white);
  const stator = b.part('motor_housing', b.root, { label: 'Motor housing', info: 'The case round the motor. Inside, coils of copper wire make a magnetic field that changes direction many times a second and drags the rotor round. It is called an induction motor.', fixed: true });
  b.add(stator, G.profile([[0, 33], [4, 33.4], [7.5, 32.6], [8.6, 30], [8.6, 26], [7.5, 24], [4, 22.8], [0, 22.4]], { seg: 36, smooth: 3 }), white);
  b.add(stator, G.cyl(2.2, 2.2, 4, 14), 'brushed:#7e848b', { p: [0, 36, 0] });
  const coils = b.part('coils', b.root, { label: 'Motor coils', info: 'Copper wire wound in many turns on an iron core. When mains electricity flows through, each coil becomes an electromagnet. The coils take turns, so the field seems to rotate and pulls the rotor with it.', fixed: true });
  b.add(coils, G.merge(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return G.rcyl(1.5, 5, 0.5, 14).translate(Math.cos(a) * 5, 28, Math.sin(a) * 5); })), b.std('#b8602f', { rough: 0.45, metal: 0.8, name: 'copper_wire' }));
  const rotorP = b.moving('rotor', b.root, { at: [0, HUB_Y - 3, 0], label: 'Rotor and blades', info: 'The spinning part: a metal can that turns round the motor, with five arms and five blades screwed on. The blades are tilted a little, so they push air down when they turn one way, and pull it up when they turn the other way.' });
  b.add(rotorP.part, G.profile([[0, 30.2], [9.4, 30.2], [10.2, 28.8], [10.2, 25.8], [9.4, 24.8], [0, 24.8]], { seg: 36, smooth: 2 }), b.std('#8a8d92', { metal: 0.6, rough: 0.45, double: true, name: 'rotor_can' }), { p: [0, 0, 0] });
  const arms = [];
  const blades = [];
  for (let i = 0; i < BLADES; i++) {
    const a = (i / BLADES) * Math.PI * 2;
    arms.push(G.rbox(18, 1.2, 4, 0.3).rotateY(-a).translate(Math.cos(a) * 17, 27.5, -Math.sin(a) * 17));
    blades.push(G.rbox(46, 0.9, 13, 0.3).rotateX(0.14).rotateY(-a).translate(Math.cos(a) * 34, 27.2, -Math.sin(a) * 34));
  }
  b.add(rotorP.part, G.merge(arms), b.std('#2a2d31', { rough: 0.5, metal: 0.4, name: 'bracket' }));
  b.add(rotorP.part, G.merge(blades), b.std('#a5733f', { rough: 0.7, name: 'blade_wood' }));
  const light = b.part('light', b.root, { label: 'Light', info: 'A glass bowl with a bulb inside, fixed under the motor. It stays still while the blades turn above it.', fixed: true });
  b.add(light, G.profile([[0, 0.8], [3.5, 1], [6.6, 2.8], [7.6, 5.6], [6.4, 8.5], [4, 10.5], [0, 11]], { seg: 32, smooth: 3 }), b.std('#fbf3dc', { alpha: 0.82, rough: 0.2, coat: 0.5, double: true, name: 'light_glass' }));
  b.add(light, G.sphere(2.4, 14, 10), b.std('#fff6cf', { emissive: '#ffe58a', rough: 0.3, name: 'bulb' }), { p: [0, 5.2, 0] });
  b.add(light, G.cyl(2.2, 2.6, 13, 14), white, { p: [0, 17, 0] });

  const air = b.moving('airflow', b.root, { at: [0, 20, 0], label: 'Airflow', info: 'Air pushed down by the blades. It hits the floor and spreads out sideways, which is the breeze you feel. It cools you because moving air takes heat from your skin and speeds up the drying of sweat.' });
  for (const [r, y] of [[20, 14], [34, 6]]) b.add(air.part, G.torus(r, 0.4, 6, 40).rotateX(Math.PI / 2), b.std('#9fd4f2', { alpha: 0.45, emissive: '#7ec0e8', rough: 1, name: 'air' }), { p: [0, y, 0] });
  air.pivot.setScale([0.001, 0.001, 0.001]);

  const T = 3;
  const turns = (n, dir) => Array.from({ length: 13 }, (_, i) => [(i / 12) * T, [0, dir * ((i / 12) * n * Math.PI * 2), 0]]);
  b.clip('spin', [{ node: rotorP.pivot, rotate: turns(6, 1) }]);
  b.clip('reverse', [{ node: rotorP.pivot, rotate: turns(6, -1) }]);
  b.clip('airflow', [{ node: air.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [1, 1, 1]], [1.5, [1, 0.5, 1]], [2.5, [1, 1, 1]]] }]);
}

const shell = ['part_motor_housing'];
export const actions = [
  { id: 'spin', label: 'Spin the blades', description: 'The rotor turns anticlockwise seen from below. The blades are tilted, so they push the air down onto the room.', parts: ['part_rotor', 'part_motor_housing'], durationSec: 3, loop: true, reversible: true },
  { id: 'reverse', label: 'Reverse direction', description: 'The rotor turns the other way, clockwise from below, and the tilted blades now draw air up. In winter this moves the warm air that has collected near the ceiling.', parts: ['part_rotor'], durationSec: 3, loop: true, reversible: true },
  { id: 'airflow', label: 'Show the airflow', description: 'Two rings of blue air spread down and outward from the blades, showing how the breeze goes from the ceiling to the floor.', parts: ['part_airflow', 'part_rotor'], durationSec: 2.5, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the motor open', description: 'Cuts the motor housing in half to show the eight copper coils inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
