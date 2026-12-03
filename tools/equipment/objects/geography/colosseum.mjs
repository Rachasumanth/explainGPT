import * as THREE from 'three';

// The Colosseum in Rome, one unit is ten metres: 18.8 x 15.6 units (188 x 156 m) on the outside, about 5 units (48 m) tall on the north side, and broken down to about half
// that on the south side, as it is today. Three tiers of arches, rings of seats inside, a wooden arena floor and the hypogeum cells below it.
// A lift cage rises from the hypogeum in the 'lift' clip.
export const meta = {
  grade: '6-8',
  unit: 10,
  description: 'The Colosseum in Rome: an oval stone amphitheatre with three tiers of arches, a broken south wall, rings of seats round a sand arena and, under the arena floor, the maze of cells where animals and gladiators waited. Cut it open to see the cells, and watch a lift raise a cage into the arena.',
};

const A0 = 9.4;
const B0 = 7.8;
const A1 = 6.9;
const B1 = 5.4;
const AR = 4.15;
const BR = 2.4;
const FLOOR = 1.0;
const ell = (a, b, t, k = 1) => [Math.cos(t) * a * k, Math.sin(t) * b * k];

const sector = (t0, t1, n = 9) => {
  const outer = Array.from({ length: n + 1 }, (_, i) => ell(A0, B0, t0 + ((t1 - t0) * i) / n));
  const inner = Array.from({ length: n + 1 }, (_, i) => ell(A1, B1, t1 - ((t1 - t0) * i) / n));
  return [...outer, ...inner];
};
const stand = (geo, h) => geo.rotateX(-Math.PI / 2).translate(0, h, 0);

export async function build(b) {
  const { G } = b;
  const stone = b.std('#a8946a', { rough: 0.95, name: 'travertine' });
  const walls = b.part('outer_wall', b.root, { label: 'Outer wall', info: 'The outer wall of travertine, a pale limestone. Three tiers of arches, eighty round each, and a solid attic on top. The south side fell in earthquakes in the Middle Ages, and the stone was taken to build churches and palaces, which is why it is lower there.' });
  const pieces = [[0.0, 0.5, 4.9], [0.5, 1.1, 4.9], [1.1, 1.7, 4.9], [1.7, 2.3, 4.9], [2.3, 2.9, 4.9], [2.9, 3.2, 3.9], [3.2, 3.6, 2.6], [3.6, 4.2, 1.9], [4.2, 4.9, 2.6], [4.9, 5.5, 3.6], [5.5, 6.28318, 4.9]];
  for (const [t0, t1, h] of pieces) b.add(walls, stand(G.extrudeB(sector(t0, t1), h, { bevel: 0.03, segs: 1 }), h / 2), stone);
  const arch = b.part('arches', b.root, { label: 'Arches', info: 'Rows of round arches, in three tiers, with columns of different styles on each tier: plain Doric at the bottom, scrolled Ionic in the middle and leafy Corinthian at the top. The arches carry weight down sideways, and they are the reason the building could be so large and so light.' });
  const ar = [];
  for (let k = 0; k < 64; k++) {
    const t = (k / 64) * Math.PI * 2 + 0.05;
    const wallH = pieces.find(([t0, t1]) => t >= t0 && t < t1)[2];
    const [x, z] = ell(A0, B0, t);
    const th = -Math.atan2(B0 * Math.cos(t), -A0 * Math.sin(t));
    for (const [y0, y1] of [[0.25, 1.55], [1.75, 3.0], [3.2, 4.45]]) {
      if (y1 > wallH - 0.2) continue;
      const h = y1 - y0;
      const pts = [[-0.3, 0], [0.3, 0], [0.3, h - 0.3], ...Array.from({ length: 6 }, (_, i) => { const a = (i / 5) * Math.PI; return [Math.cos(a) * 0.3, h - 0.3 + Math.sin(a) * 0.3]; }).slice(1, -1), [-0.3, h - 0.3]];
      const g = G.extrudeB(pts, 0.12, { bevel: 0.01, segs: 1 });
      ar.push(G.at(g, { p: [x, y0, z], r: [0, th, 0] }));
    }
  }
  b.add(arch, G.merge(ar), b.std('#3a3126', { rough: 0.95, name: 'arch_shadow' }));
  const cavea = b.part('seating', b.root, { label: 'Seating (cavea)', info: 'Rings of stone and wood seats rising in steps round the arena, with seats for about 50 000 people. The seats were by rank, with senators in the front rows, ordinary citizens in the middle and women and slaves at the top. Tunnels called vomitoria let a full crowd out in minutes.' });
  for (let i = 0; i < 6; i++) {
    const k0 = i / 6;
    const ring = (a, bb) => Array.from({ length: 33 }, (_, j) => ell(a, bb, (j / 32) * Math.PI * 2));
    const ao = AR + (A1 - AR) * ((i + 1) / 6) + 0.0;
    const bo = BR + (B1 - BR) * ((i + 1) / 6);
    const ai = AR + (A1 - AR) * (i / 6);
    const bi = BR + (B1 - BR) * (i / 6);
    const hh = FLOOR + 0.5 + i * 0.55;
    b.add(cavea, stand(G.extrudeB(ring(ao, bo).slice(0, -1), hh, { bevel: 0.02, segs: 1, holes: [ring(ai, bi).slice(0, -1).reverse()] }), hh / 2), b.std(i % 2 ? '#b5a47a' : '#a69468', { rough: 0.95, name: `seat_${i % 2}` }));
    void k0;
  }
  const floor = b.part('arena_floor', b.root, { label: 'Arena floor', info: 'A wooden floor covered with sand. The Latin word for sand is harena, which gave us the word arena. The sand soaked up blood and gave the fighters a better grip. The floor could be removed in parts to bring animals up from below.' });
  b.add(floor, G.extrudeB(Array.from({ length: 40 }, (_, j) => ell(AR + 0.15, BR + 0.15, (j / 40) * Math.PI * 2)), 0.1, { bevel: 0.01, segs: 1 }).rotateX(-Math.PI / 2), b.std('#d8bf86', { rough: 1, name: 'arena_sand' }), { p: [0, FLOOR, 0] });
  const hy = b.part('hypogeum', b.root, { label: 'Hypogeum', info: 'The hypogeum, which means "underground". A maze of tunnels, cages and rooms under the arena floor, built about 80 years after the Colosseum opened. Animals, gladiators and scenery waited here, and lifts worked by hand with ropes and capstans raised them through trapdoors into the arena.' });
  const hw = [];
  for (const z of [-1.5, -0.5, 0.5, 1.5]) hw.push(G.rbox(AR * 1.6, 0.7, 0.08, 0.02).translate(0, 0.45, z));
  for (const x of [-3, -1.8, -0.6, 0.6, 1.8, 3]) hw.push(G.rbox(0.08, 0.7, BR * 1.6, 0.02).translate(x, 0.45, 0));
  b.add(hy, G.merge(hw), b.std('#8f8068', { rough: 0.95, name: 'hypogeum_wall' }));
  b.add(hy, G.cyl(AR + 0.2, AR + 0.2, 0.1, 30).scale(1, 1, BR / AR).translate(0, 0.05, 0), b.std('#6e6250', { rough: 1, name: 'hypogeum_floor' }));
  const ground = b.part('ground', b.root, { label: 'Ground', info: 'The paved ground round the building.', fixed: true });
  b.add(ground, G.extrudeB(Array.from({ length: 48 }, (_, j) => ell(A0 + 1.2, B0 + 1.2, (j / 48) * Math.PI * 2)), 0.2, { bevel: 0.02, segs: 1 }).rotateX(-Math.PI / 2).translate(0, 0.1, 0), b.std('#8a8274', { rough: 0.95, name: 'paving' }), { p: [0, 0.0, 0] });

  const cage = b.moving('lift_cage', b.root, { at: [0, 0.3, 0], label: 'Lift cage', info: 'A wooden lift cage with a big cat in it. In the hypogeum, about 80 of these were worked by teams of men who turned capstans, so that wild animals appeared suddenly in the arena as if by magic.' });
  b.add(cage.part, G.rbox(1.0, 0.1, 0.8, 0.02), b.std('#7a5230', { rough: 0.8, name: 'cage_wood' }), { p: [0, 0.35, 0] });
  b.add(cage.part, G.merge([[-0.45, -0.35], [0.45, -0.35], [-0.45, 0.35], [0.45, 0.35]].map(([x, z]) => G.cyl(0.03, 0.03, 0.7, 6).translate(x, 0.75, z))), b.std('#4a4f55', { metal: 0.6, rough: 0.5, name: 'cage_bar' }));
  b.add(cage.part, G.rbox(0.55, 0.2, 0.2, 0.06), b.std('#d9a35a', { rough: 0.8, name: 'lion' }), { p: [0, 0.5, 0] });
  b.add(cage.part, G.sphere(0.12, 8, 6), b.std('#b88442', { rough: 0.9, name: 'lion_mane' }), { p: [0.3, 0.58, 0] });
  b.clip('lift', [{ node: cage.pivot, move: [[0, [0, 0, 0]], [0.5, [0, 0, 0]], [2.4, [0, 1.0, 0]], [4.4, [0, 1.0, 0]]] }]);
}

const shell = ['part_outer_wall', 'part_arches', 'part_seating', 'part_arena_floor'];
export const actions = [
  { id: 'cutaway', label: 'Cut it open', description: 'Cuts the Colosseum in half along its length to show the rings of seats and, below the floor, the walls of the hypogeum.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'lift', label: 'Raise the cage', description: 'A cage with a lion on it rises from the hypogeum up to the level of the arena floor, as it did for the shows.', parts: ['part_lift_cage', 'part_hypogeum'], durationSec: 4.4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_arches', label: 'Count the arches', description: 'The arches glow. There were eighty arches in each of the three tiers, and 76 of them at the bottom were entrances numbered with Roman numerals.', parts: ['part_arches'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_arches' }] },
];
