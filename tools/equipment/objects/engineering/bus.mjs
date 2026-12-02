import { spin } from '../../mech.mjs';
import { addWheel } from '../../wheels.mjs';

// A single deck city bus, metres: 11.5 m long, 2.5 m wide, 3.4 m tall, facing +X. The doors are on the +Z side, which is the kerb side
// in a country that drives on the left. The interior has 32 seats in 8 rows. A real bus of this size has 40 seats and standing room.
export const meta = {
  grade: '3-5',
  unit: 1,
  description: 'A red city bus with large windows, a destination sign, sliding doors, rows of blue seats, a driver\'s seat and four wheels. Drive it forward, open the doors, switch on the lights, or cut it open to see the seats.',
};

const FLOOR = 0.62;

export async function build(b) {
  const { G } = b;
  const bus = b.group('pivot_bus', b.root, {});
  const red = b.std('#c9362e', { rough: 0.45, coat: 0.3, name: 'bus_paint' });
  const glass = b.std('#a8d0ea', { alpha: 0.38, rough: 0.1, double: true, name: 'bus_glass' });
  const body = b.part('body_shell', bus, { label: 'Body', info: 'The body is a box made of steel or aluminium panels over a frame, and is built so that it stays stiff when it is full of people. The roof, the floor and the sides are all part of the frame, and the wide windows are possible since the frame is strong.' });
  b.add(body, G.rbox(11.5, 2.9, 2.5, 0.32, 4), red, { p: [0, 0.5 + 1.45, 0] });
  b.add(body, G.rbox(11.54, 0.18, 2.54, 0.05), b.std('#d6d2c8', { rough: 0.55, name: 'bus_stripe' }), { p: [0, 1.25, 0] });
  b.add(body, G.rbox(0.3, 0.35, 2.4, 0.08), b.std('#2a2d31', { rough: 0.7, name: 'bumper' }), { p: [5.8, 0.75, 0] });
  b.add(body, G.rbox(0.3, 0.35, 2.4, 0.08), b.std('#2a2d31', { rough: 0.7, name: 'bumper' }), { p: [-5.8, 0.75, 0] });
  const ru = b.part('roof_unit', bus, { label: 'Roof unit', info: 'A box on the roof that holds the air conditioning, or the batteries of an electric bus. It is put on the roof to leave room for the passengers below.' });
  b.add(ru, G.rbox(3, 0.35, 1.7, 0.1), b.std('#d8d8d4', { rough: 0.6, name: 'roof_unit' }), { p: [-1.5, 3.55, 0] });
  const wn = b.part('windows', bus, { label: 'Windows', info: 'Big panes of toughened glass, which breaks into small blunt pieces. Windows on both sides let passengers see out, and a few can be pushed open for air. The windscreen is curved and wipes clean with two big wipers.' });
  const panes = [];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) if (!(s > 0 && i >= 5 && i < 7)) panes.push(G.rbox(1.0, 1.0, 0.05, 0.08, 1).translate(-4.6 + i * 1.18, 2.55, s * 1.26));
  panes.push(G.rbox(0.05, 1.25, 2.2, 0.08).translate(5.76, 2.6, 0), G.rbox(0.05, 1.0, 2.0, 0.08).translate(-5.76, 2.6, 0));
  b.add(wn, G.merge(panes), glass);
  const ds = b.part('destination_sign', bus, { label: 'Destination sign', info: 'A screen above the windscreen that shows the route number and where the bus is going. It is made of amber LEDs, which are visible from far away.' });
  b.add(ds, G.rbox(0.06, 0.4, 1.9, 0.04), b.std('#17181a', { rough: 0.6, name: 'sign_board' }), { p: [5.77, 3.12, 0] });
  b.add(ds, G.text('CITY 42', { size: 0.24, depth: 0.02, weight: 0.045 }).rotateY(Math.PI / 2), b.std('#ffb02a', { emissive: '#ff9a10', rough: 0.5, name: 'sign_led' }), { p: [5.8, 3.05, 0.5] });

  const inter = b.part('seats', bus, { label: 'Passenger seats', info: 'Eight rows of padded seats in pairs on each side of a wide aisle, with grab poles for people who stand. The seats face forward, so passengers are pressed into the seat when the bus brakes.' });
  b.add(inter, G.rbox(10.8, 0.06, 2.3, 0.02), b.std('#3a3f48', { rough: 0.9, name: 'floor' }), { p: [0, FLOOR, 0] });
  const seats = [];
  for (let r = 0; r < 8; r++) for (const z of [-0.9, -0.38, 0.38, 0.9]) { const x = -4.2 + r * 0.92; seats.push(G.box(0.5, 0.12, 0.5).translate(x, FLOOR + 0.5, z), G.box(0.1, 0.62, 0.5).translate(x - 0.22, FLOOR + 0.85, z)); }
  b.add(inter, G.merge(seats), b.std('#2f4f9a', { rough: 0.95, name: 'seat_cloth' }));
  b.add(inter, G.merge([-3.5, -1.2, 1.1, 3.0].map((x) => G.cyl(0.025, 0.025, 2.2, 8).translate(x, FLOOR + 1.15, 0))), b.std('#f2cf2e', { rough: 0.5, name: 'pole' }));
  const dr = b.part('driver_cab', bus, { label: 'Driver\'s seat', info: 'The driver sits at the front, behind a steering wheel that is nearly flat, with a clear view of the road. The driver also sells tickets or checks cards, and opens the doors with a lever.' });
  b.add(dr, G.rbox(0.5, 0.12, 0.5, 0.04), b.std('#17181a', { rough: 0.9, name: 'driver_seat' }), { p: [4.5, FLOOR + 0.5, -0.8] });
  b.add(dr, G.rbox(0.1, 0.65, 0.5, 0.04), b.std('#17181a', { rough: 0.9, name: 'driver_seat' }), { p: [4.27, FLOOR + 0.85, -0.8] });
  b.add(dr, G.torus(0.2, 0.025, 6, 20), b.std('#17181a', { rough: 0.7, name: 'wheel' }), { p: [5.0, FLOOR + 0.9, -0.8], r: [0, 1.2, 0.2] });

  const doors = [];
  for (const [k, x0] of [[1, 4.35], [2, 4.95]]) {
    const dm = b.moving(`door_${k}`, bus, { at: [x0, 0, 1.27], label: `Door leaf ${k}`, info: 'One half of the sliding door. The two halves are pushed apart by air or a motor, and a rubber edge on each is soft, so it cannot trap a person. The doors will not close on an obstacle.' });
    b.add(dm.part, G.rbox(0.58, 1.95, 0.06, 0.04), b.std('#b8d8ee', { alpha: 0.45, rough: 0.1, double: true, name: 'door_glass' }), { p: [x0, 1.6, 1.27] });
    b.add(dm.part, G.rbox(0.62, 0.05, 0.08, 0.02).translate(x0, 0.62, 1.27), b.std('#2a2d31', { rough: 0.6, name: 'door_frame' }));
    doors.push(dm.pivot);
  }
  const wheels = [];
  for (const [id, x, z] of [['fl', 3.9, 1.08], ['fr', 3.9, -1.08], ['rl', -3.4, 1.08], ['rr', -3.4, -1.08]]) wheels.push(addWheel(b, bus, id, { R: 0.55, W: 0.32, at: [x, 0.55, z], label: { fl: 'Front left wheel', fr: 'Front right wheel', rl: 'Rear left wheel', rr: 'Rear right wheel' }[id], info: 'A tyre of rubber with steel cords on a steel rim, run at about 8 bar, eight times the pressure of the air around it. The rear wheels are driven by the engine, and the front ones steer.' }));
  const lt = b.part('lights', bus, { label: 'Lights', info: 'White headlights at the front, red tail lights at the back, and amber indicators at the corners. The lights let others see the bus at night, and the red ones come on harder when the brakes are used.' });
  for (const s of [-1, 1]) {
    b.add(lt, G.sphere(0.16, 12, 8), b.std('#fff6d0', { emissive: '#ffd96a', rough: 0.3, name: 'headlight' }), { p: [5.76, 0.95, s * 0.85], s: [0.5, 1, 1] });
    b.add(lt, G.sphere(0.12, 12, 8), b.std('#d8302a', { emissive: '#a01010', rough: 0.3, name: 'tail_light' }), { p: [-5.76, 0.95, s * 0.95], s: [0.5, 1, 1] });
  }
  const T = 4;
  const turns = 12 / (2 * Math.PI * 0.55);
  b.clip('drive', [{ node: bus, move: [[0, [0, 0, 0]], [T, [12, 0, 0]]] }, ...wheels.map((w) => ({ node: w, rotate: spin(T, 2, turns, -1, 24) }))]);
  b.clip('open_doors', [{ node: doors[0], move: [[0, [0, 0, 0]], [1.2, [-0.58, 0, 0]], [3, [-0.58, 0, 0]]] }, { node: doors[1], move: [[0, [0, 0, 0]], [1.2, [0.58, 0, 0]], [3, [0.58, 0, 0]]] }]);
}

const shell = ['part_body_shell', 'part_windows', 'part_roof_unit', 'part_destination_sign'];
export const actions = [
  { id: 'drive', label: 'Drive forward', description: 'The bus drives 12 metres forward, about its own length, and all four wheels turn.', parts: ['part_wheel_fl', 'part_wheel_fr', 'part_wheel_rl', 'part_wheel_rr'], durationSec: 4, loop: false, reversible: true },
  { id: 'open_doors', label: 'Open the doors', description: 'The two leaves of the front door slide apart to leave a gap wide enough for a wheelchair.', parts: ['part_door_1', 'part_door_2'], durationSec: 3, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'lights', label: 'Switch on the lights', description: 'The headlights and the tail lights glow.', parts: ['part_lights', 'part_destination_sign'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_lights' }] },
  { id: 'cutaway', label: 'Cut the bus open', description: 'Cuts the body, the windows and the roof unit in half down the middle to show the rows of seats, the aisle and the driver\'s seat.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
