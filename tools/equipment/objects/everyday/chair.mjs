// An office swivel chair, one unit is a centimetre: 66 cm across the base, a seat 49 cm from the floor and a back 105 cm tall. It faces +X.
// The seat, back and arms sit on a gas spring and turn and rise together. The pole is one piston, a real one holds gas under pressure.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'An office chair on five rolling casters, with a star base, a gas spring that sets the seat height, a padded seat, a mesh back and two arms. Raise the seat, spin it round, roll the casters, or cut the pole open to see the piston.',
};

const A = (i) => (i / 5) * Math.PI * 2 + 0.3;

export async function build(b) {
  const { G } = b;
  const dark = b.std('#23272d', { rough: 0.6, name: 'chair_plastic' });
  const base = b.part('base', b.root, { label: 'Star base', info: 'Five legs that spread out like a star. Five is the smallest number that makes the chair hard to tip, since the legs reach out past the seat in every direction. The base is made of strong nylon or aluminium.' });
  b.add(base, G.merge(Array.from({ length: 5 }, (_, i) => G.at(G.rbox(31, 3.4, 4.2, 1.2), { p: [Math.cos(A(i)) * 15.5, 7.6, Math.sin(A(i)) * 15.5], r: [0, -A(i), 0] }))), dark);
  b.add(base, G.cyl(4.6, 5.4, 4.4, 20), dark, { p: [0, 8.2, 0] });
  const castersFrame = b.part('caster_forks', b.root, { label: 'Caster forks', info: 'The U-shaped brackets that hold each wheel and let it swivel on a pin, so the wheel always trails behind the direction the chair is pushed.' });
  const wheels = [];
  for (let i = 0; i < 5; i++) {
    const a = A(i);
    const x = Math.cos(a) * 29.5;
    const z = Math.sin(a) * 29.5;
    b.add(castersFrame, G.cyl(0.7, 0.7, 4, 8), b.std('#8a9098', { metal: 0.8, rough: 0.4, name: 'caster_pin' }), { p: [x, 7.8, z] });
    for (const o of [-1.5, 1.5]) b.add(castersFrame, G.rbox(0.5, 5, 3.6, 0.1), dark, { p: [x - Math.sin(a) * o, 4.8, z + Math.cos(a) * o], r: [0, -a + Math.PI / 2, 0] });
    const piv = b.group(`pivot_caster_${i + 1}`, b.root, { p: [x, 2.8, z], r: [0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0] });
    const w = b.part(`caster_${i + 1}`, piv, { label: `Caster ${i + 1}`, info: 'A wheel of hard plastic with a soft rubber tread, 5.6 cm across. Soft treads grip a smooth floor and do not scratch it. The wheel turns on an axle held in the fork.' });
    b.add(w, G.cyl(2.8, 2.8, 2.0, 18).rotateZ(Math.PI / 2), b.std('#17181a', { rough: 0.9, name: 'tyre' }));
    b.add(w, G.cyl(1.4, 1.4, 2.3, 12).rotateZ(Math.PI / 2), b.std('#9aa0a8', { rough: 0.5, name: 'hub' }));
    wheels.push(piv);
  }
  const outer = b.part('gas_lift_outer', b.root, { label: 'Gas spring (cylinder)', info: 'The black pole in the middle is a cylinder holding compressed nitrogen gas. When the lever is pulled, a valve opens and the gas pushes the piston up as the weight comes off the seat, or lets your weight push it down.', fixed: true });
  b.add(outer, G.profile([[0, 9.8], [3.0, 9.8], [3.0, 36], [0, 36]], { seg: 20 }), b.std('#17181a', { rough: 0.6, double: true, name: 'cylinder' }));
  b.add(outer, G.cyl(3.6, 3.0, 2.5, 20), b.std('#17181a', { rough: 0.6, name: 'cylinder' }), { p: [0, 36.5, 0] });

  const seat = b.moving('seat_unit', b.root, { at: [0, 36, 0], label: 'Seat unit', info: 'Everything that rises and turns together: the piston, the seat, the back and the arms.' });
  const piston = b.part('piston', seat.part, { label: 'Piston', info: 'The shiny rod inside the cylinder. It slides in and out of the gas, and its top is fixed to the seat, so it sets the height. It is chrome plated so the seals slide on it without wear.' });
  b.add(piston, G.cyl(1.7, 1.7, 22, 16), b.std('#cfd3d8', { metal: 0.8, rough: 0.35, name: 'piston' }), { p: [0, 36, 0] });
  const st = b.part('seat', seat.part, { label: 'Seat', info: 'A cushion of foam covered in cloth on a plate of plastic. The foam spreads your weight, and the rounded front edge does not press on the legs. The seat tilts under the plate by a spring.' });
  b.add(st, G.rbox(10, 3, 12, 1), dark, { p: [0, 47.5, 0] });
  b.add(st, G.rbox(48, 6.5, 47, 2.5), b.std('#34506e', { rough: 1, name: 'seat_cloth' }), { p: [3, 52, 0] });
  const bk = b.part('backrest', seat.part, { label: 'Backrest', info: 'A curved back of mesh stretched over a frame. The mesh lets air through, so the back does not get hot, and it gives a little as you lean, which supports the spine without pushing against it.' });
  b.add(bk, G.rbox(4, 28, 3.6, 1.2), dark, { p: [-19, 62, 0], r: [0, 0, 0.12] });
  b.add(bk, G.rbox(5.2, 42, 44, 3), b.std('#34506e', { rough: 1, name: 'seat_cloth' }), { p: [-23.4, 82, 0], r: [0, 0, 0.14] });
  const am = b.part('armrests', seat.part, { label: 'Armrests', info: 'Two pads on short posts, at the height of the elbows, which take some weight off the shoulders and help in standing up. They are padded with soft plastic.' });
  for (const s of [-1, 1]) {
    b.add(am, G.rbox(2.6, 20, 3, 0.8), dark, { p: [-1, 61.5, s * 25] });
    b.add(am, G.rbox(26, 3.4, 6.5, 1.4), b.std('#2a2e34', { rough: 0.8, name: 'arm_pad' }), { p: [1, 72.6, s * 25] });
  }
  const lv = b.part('height_lever', seat.part, { label: 'Height lever', info: 'A small lever under the seat that is pulled to open the valve of the gas spring. Pull it with your weight off the chair and the seat rises, pull it sitting and you sink.' });
  b.add(lv, G.rbox(10, 0.9, 1.6, 0.4), dark, { p: [10, 46, 22] });

  b.clip('raise_seat', [{ node: seat.pivot, move: [[0, [0, 0, 0]], [1.8, [0, 8, 0]], [3.2, [0, 8, 0]], [5, [0, 0, 0]]] }]);
  b.clip('swivel', [{ node: seat.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, Math.PI, 0]], [3, [0, Math.PI * 2, 0]]] }]);
  b.clip('roll', wheels.map((n) => ({ node: n, rotate: [[0, [0, 0, 0]], [1, [-Math.PI * 2, 0, 0]]] })));
}

const shell = ['part_gas_lift_outer'];
export const actions = [
  { id: 'raise_seat', label: 'Raise the seat', description: 'The piston rises 8 cm out of the cylinder and takes the seat, the back and the arms with it, then it sinks back, as when the height lever is pulled.', parts: ['part_seat_unit', 'part_piston', 'part_height_lever'], durationSec: 5, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'swivel', label: 'Spin the seat', description: 'The seat, the back and the arms turn a full circle on the pole, while the star base stays on the floor.', parts: ['part_seat_unit', 'part_seat', 'part_backrest'], durationSec: 3, loop: true, reversible: true },
  { id: 'roll', label: 'Roll the casters', description: 'All five wheels turn together, as they do when the chair is pushed over the floor.', parts: ['part_caster_1', 'part_caster_2', 'part_caster_3', 'part_caster_4', 'part_caster_5'], durationSec: 1, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the pole open', description: 'Cuts the outer cylinder in half to show the shiny piston that slides inside it.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
