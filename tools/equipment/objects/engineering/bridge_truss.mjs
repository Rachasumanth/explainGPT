import { bar } from '../../mech.mjs';

// A road bridge with two Warren trusses, metres: a 24 m span, 4 m deep, 5 m between the trusses. It stands on two banks over a river and
// a small truck can cross it. Members in compression are blue and members in tension are red. In a real bridge each member is a
// pair of beams or a box, and every joint has thick gusset plates.
export const meta = {
  grade: '9-12',
  unit: 1,
  description: 'A road bridge held up by two steel trusses made of triangles, over a river between two banks. The members that are squeezed (compression) are blue and the ones that are stretched (tension) are red. Drive the truck over, or light up the tension and compression members.',
};

const SPAN = 24;
const H = 4;
const Y0 = 2.4;
const ZT = 2.4;

export async function build(b) {
  const { G } = b;
  const concrete = b.std('#9a9892', { rough: 0.95, name: 'concrete' });
  const bank = b.part('banks', b.root, { label: 'Banks (abutments)', info: 'The ground at each end that holds up the bridge. A concrete block, the abutment, carries the load of the end of the span, and it is built on firm ground or on piles, since each end carries half of the weight of the bridge and of everything on it.', fixed: true });
  for (const s of [-1, 1]) b.add(bank, G.rbox(4, 2.7, 10, 0.1), concrete, { p: [s * 14, 1.35, 0] });
  const rv = b.part('river', b.root, { label: 'River', info: 'A river that the bridge crosses. The bridge has no pier in the water, so that boats can go under, and so that floods do not push against the piers. This is why a long span needs a strong truss.', fixed: true });
  b.add(rv, G.box(24, 0.9, 10), b.std('#2f7fc0', { alpha: 0.6, rough: 0.15, double: true, name: 'river' }), { p: [0, 0.45, 0] });
  b.add(rv, G.box(24, 0.3, 10), b.std('#7a6a52', { rough: 1, name: 'river_bed' }), { p: [0, 0.15, 0] });

  const BX = Array.from({ length: 5 }, (_, i) => -12 + 6 * i);
  const TX = Array.from({ length: 4 }, (_, i) => -9 + 6 * i);
  const nodes = [];
  for (let i = 0; i < 5; i++) { nodes.push({ x: BX[i], y: Y0, bottom: true }); if (i < 4) nodes.push({ x: TX[i], y: Y0 + H, bottom: false }); }
  const comp = b.std('#3b6fc4', { rough: 0.5, name: 'compression_steel' });
  const tens = b.std('#c4453b', { rough: 0.5, name: 'tension_steel' });
  const cm = b.part('compression_members', b.root, { label: 'Compression members (blue)', info: 'Members that are squeezed. The top chord is pushed together as the bridge bends under its load, and the diagonals that slope up towards the middle carry the push of the load down to the banks. A long thin member in compression can bend sideways, called buckling, so these are made thicker.' });
  const tm = b.part('tension_members', b.root, { label: 'Tension members (red)', info: 'Members that are stretched. The bottom chord is pulled apart as the bridge sags, like a rope, and the diagonals that slope down towards the middle are pulled too. A member in tension cannot buckle, so it can be thin, and a steel rod is as strong in tension as a thick bar.' });
  const tops = [];
  const bots = [];
  const dc = [];
  const dt = [];
  for (const z of [-ZT, ZT]) {
    for (let i = 0; i < 3; i++) tops.push(bar([TX[i], Y0 + H, z], [TX[i + 1], Y0 + H, z], 0.38, 0.38));
    for (let i = 0; i < 4; i++) bots.push(bar([BX[i], Y0, z], [BX[i + 1], Y0, z], 0.34, 0.34));
    const seq = [];
    for (let i = 0; i < 4; i++) { seq.push([BX[i], Y0], [TX[i], Y0 + H]); }
    seq.push([BX[4], Y0]);
    for (let k = 0; k < seq.length - 1; k++) {
      const a = seq[k];
      const c = seq[k + 1];
      const bottom = a[1] === Y0 ? a : c;
      const top = a[1] === Y0 ? c : a;
      const member = bar([a[0], a[1], z], [c[0], c[1], z], 0.3, 0.3);
      (Math.abs(bottom[0]) > Math.abs(top[0]) ? dc : dt).push(member);
    }
  }
  b.add(cm, G.merge([...tops, ...dc]), comp);
  b.add(tm, G.merge([...bots, ...dt]), tens);
  const gu = b.part('gusset_plates', b.root, { label: 'Gusset plates', info: 'Thick steel plates bolted or riveted over each joint, where the members meet. They hold the ends of up to five members at one point, so that every member carries only a push or a pull along its length, and no joint is bent. This is what makes a truss work.' });
  b.add(gu, G.merge(nodes.flatMap((n) => [-ZT, ZT].map((z) => G.cyl(0.42, 0.42, 0.12, 14).rotateX(Math.PI / 2).translate(n.x, n.y, z + (z > 0 ? 0.22 : -0.22))))), b.std('#6e737a', { metal: 0.4, rough: 0.6, name: 'gusset' }));
  const cb = b.part('cross_beams', b.root, { label: 'Floor beams and bracing', info: 'Steel beams that run across the bridge under the road at every joint, and diagonal braces across the top. The floor beams carry the road to the trusses, and the bracing stops the two trusses from leaning over, as a tall wall would lean if it were not tied.' });
  b.add(cb, G.merge([...BX.map((x) => bar([x, Y0 - 0.1, -ZT], [x, Y0 - 0.1, ZT], 0.4, 0.3)), ...TX.map((x) => bar([x, Y0 + H, -ZT], [x, Y0 + H, ZT], 0.3, 0.3)), bar([TX[0], Y0 + H, -ZT], [TX[1], Y0 + H, ZT], 0.2, 0.2), bar([TX[1], Y0 + H, ZT], [TX[2], Y0 + H, -ZT], 0.2, 0.2), bar([TX[2], Y0 + H, -ZT], [TX[3], Y0 + H, ZT], 0.2, 0.2)]), b.std('#6e737a', { metal: 0.4, rough: 0.6, name: 'beam_steel' }));
  const dk = b.part('deck', b.root, { label: 'Road deck', info: 'The road: a slab of reinforced concrete under a layer of asphalt, laid across the floor beams. The weight of a truck goes from the slab to the beams, from the beams to the bottom joints of the trusses, and from there through the members to the banks.' });
  b.add(dk, G.box(24.2, 0.3, 4.8), b.std('#3a3d42', { rough: 0.95, name: 'asphalt' }), { p: [0, Y0 + 0.15 - 0.0, 0] });
  b.add(dk, G.merge(Array.from({ length: 10 }, (_, i) => G.box(1.2, 0.02, 0.12).translate(-10.8 + i * 2.4, 0, 0))), b.std('#e2d9a0', { rough: 0.8, name: 'lane_mark' }), { p: [0, Y0 + 0.31, 0] });
  const rl = b.part('railings', b.root, { label: 'Railings', info: 'Low rails along both edges of the road, so a car that skids does not go over the side, and a rail at the height of a hand for people who walk. They hang on posts from the deck.' });
  b.add(rl, G.merge([-1, 1].flatMap((s) => [G.box(24.2, 0.08, 0.08).translate(0, 0.9, s * 2.2), ...Array.from({ length: 13 }, (_, i) => G.box(0.08, 0.9, 0.08).translate(-12 + i * 2, 0.45, s * 2.2))])), b.std('#c8ccd2', { metal: 0.5, rough: 0.5, name: 'rail' }), { p: [0, Y0 + 0.3, 0] });

  const veh = b.moving('truck', b.root, { at: [-13.4, Y0 + 0.3, -1.1], label: 'Truck', info: 'A small truck of about 8 tonnes that crosses the bridge. Its weight presses on the road at the four wheels, and as it moves along the load shifts from one joint of the truss to the next.' });
  const vy = Y0 + 0.3;
  b.add(veh.part, G.rbox(3.6, 1.6, 2.0, 0.1), b.std('#d8a020', { rough: 0.55, name: 'truck_body' }), { p: [-13.4 - 0.7, vy + 1.2, -1.1] });
  b.add(veh.part, G.rbox(1.4, 1.3, 2.0, 0.15), b.std('#2f6fd1', { rough: 0.5, name: 'truck_cab' }), { p: [-13.4 + 1.5, vy + 1.05, -1.1] });
  b.add(veh.part, G.merge([[-1.6, 0.9], [-1.6, -0.9], [1.5, 0.9], [1.5, -0.9]].map(([x, z]) => G.cyl(0.45, 0.45, 0.35, 16).rotateX(Math.PI / 2).translate(-13.4 + x, vy + 0.45, -1.1 + z))), b.std('#1b1c1f', { rough: 0.9, name: 'tyre' }));
  b.clip('cross', [{ node: veh.pivot, move: [[0, [0, 0, 0]], [6, [26.8, 0, 0]]] }]);
}

export const actions = [
  { id: 'cross', label: 'Drive the truck across', description: 'A truck drives from the left bank over the bridge to the right bank. While it is on the span, its weight is carried by the trusses, which pass the load down to the two banks.', parts: ['part_truck', 'part_deck'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_tension', label: 'Light up the tension members', description: 'The red members, the bottom chord and the diagonals that slope down towards the middle, glow. These are stretched when the bridge carries a load.', parts: ['part_tension_members'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_tension_members' }] },
  { id: 'show_compression', label: 'Light up the compression members', description: 'The blue members, the top chord and the diagonals that slope up towards the middle, glow. These are squeezed when the bridge carries a load.', parts: ['part_compression_members'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_compression_members' }] },
];
