import { rod, arrow } from '../../mech.mjs';
import { rng } from '../../kit.mjs';

// The life cycle of a common frog on a round board, one unit is a centimetre, every stage at its true size: spawn with eggs
// 0.3 cm wide, a hatchling 0.8 cm long, a tadpole 3.5 cm, a tadpole with legs, a froglet 2 cm and an adult 7 cm. The six stages
// stand on discs round a small pond, joined by arrows. The whole cycle takes about 3 to 4 months in a real pond, and frogs take
// 3 years to be able to breed.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'The life cycle of a frog on a round board, with every stage at real size: frogspawn, hatchling, tadpole, tadpole growing legs, froglet with its tail shrinking, and the adult frog. Watch the tadpoles swim, the legs grow, the tail shrink, and the frog hop.',
};

const RING = 11.5;
const ANG = (i) => (i * Math.PI) / 3;
const at = (i, r = RING) => [Math.sin(ANG(i)) * r, 0, -Math.cos(ANG(i)) * r];
const PLAT = 0.4;
const TOP = 1 + PLAT;
const dark = { rough: 0.5, coat: 0.3 };

const ell = (G, rx, ry, rz, p = [0, 0, 0]) => G.sphere(1, 16, 12).scale(rx, ry, rz).translate(...p);

// Tadpole shape, nose along +z, tail behind. Returns body and tail geometries separately.
function tadpoleGeo(G, L, legs = 0) {
  const bl = L * 0.3;
  const body = [ell(G, bl * 0.6, bl * 0.5, bl * 0.75, [0, 0, 0])];
  body.push(G.sphere(bl * 0.1, 8, 6).translate(bl * 0.35, bl * 0.3, bl * 0.5), G.sphere(bl * 0.1, 8, 6).translate(-bl * 0.35, bl * 0.3, bl * 0.5));
  const tail = [ell(G, L * 0.018, L * 0.13, L * 0.36, [0, 0, -bl * 0.7 - L * 0.34])];
  tail.push(ell(G, L * 0.03, L * 0.04, L * 0.3, [0, 0, -bl * 0.7 - L * 0.3]));
  const lg = [];
  if (legs) for (const s of [-1, 1]) lg.push(rod([s * bl * 0.4, -bl * 0.2, -bl * 0.5], [s * bl * 0.95, -bl * 0.45 * legs, -bl * (0.5 + 0.9 * legs)], bl * 0.09 * (0.5 + legs * 0.5), 6));
  return { body: G.merge(body), tail: G.merge(tail), legs: lg.length ? G.merge(lg) : null, bl };
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rand = rng('frog');

  const board = b.part('board', root, { label: 'Board', info: 'A round board that holds the six stages of the cycle. Follow the arrows clockwise from the top.', fixed: true });
  b.add(board, G.profile([[0, 0], [18, 0], [18.3, 0.3], [18.3, 0.8], [18, 1], [0, 1]], { seg: 64 }), b.std('#6b4a2c', { rough: 0.7, name: 'board' }));
  for (let i = 0; i < 6; i++) {
    const wet = i < 4;
    b.add(board, G.cyl(3.9, 4.0, PLAT, 32), wet ? b.std('#4a8fc9', { alpha: 0.75, rough: 0.1, coat: 0.5, double: true, name: 'shallows' }) : b.std('#5a8a3c', { rough: 0.95, name: 'grass' }), { p: [at(i)[0], 1 + PLAT / 2, at(i)[2]] });
  }
  const names = ['1 SPAWN', '2 HATCHLING', '3 TADPOLE', '4 LEGS GROW', '5 FROGLET', '6 ADULT'];
  const lab = b.part('stage_labels', root, { label: 'Stage names', info: 'The six stages. Spawn: eggs laid in a mass in the spring. Hatchling: a few days after hatching, clinging to a plant and living off the yolk. Tadpole: breathes with gills and eats algae. Legs grow: back legs, then front legs. Froglet: breathes air and still has a short tail. Adult: a frog that can breed.' });
  names.forEach((t, i) => b.add(lab, G.text(t, { size: 0.9, depth: 0.08, weight: 0.13 }), 'white', { p: [at(i, 16)[0], 1.3, at(i, 16)[2]], r: [-Math.PI / 2, 0, 0] }));

  const arrows = b.part('cycle_arrows', root, { label: 'Cycle arrows', info: 'The arrows show the order of the stages. The adult lays eggs, and the cycle begins again.' });
  const arr = [];
  for (let i = 0; i < 6; i++) {
    const a0 = ANG(i) + 0.62;
    const a1 = ANG(i) + 1.0 - 0.0;
    arr.push(arrow([Math.sin(a0) * RING, 1.15, -Math.cos(a0) * RING], [Math.sin(a1 + 0.05) * RING, 1.15, -Math.cos(a1 + 0.05) * RING], 0.14));
  }
  b.add(arrows, G.merge(arr), b.std('#ffd24a', { emissive: '#ffb21a', rough: 0.6, name: 'arrow' }));

  const pond = b.part('pond', root, { label: 'Pond', info: 'The pond in the middle. Frogs lay their eggs in still, shallow water. The pond is warm enough in spring for the tadpoles to feed and grow, and has plants to hide in, and algae to eat.', fixed: true });
  b.add(pond, G.cyl(6.2, 6.2, 0.5, 40), b.std('#4a8fc9', { alpha: 0.7, rough: 0.08, coat: 0.6, double: true, name: 'pond' }), { p: [0, 1.25, 0] });
  b.add(pond, G.merge([[1.5, 1.0, 1.2], [-2, 1.2, -1], [0.5, -2.5, 1.3]].map(([x, z, r]) => G.cyl(r, r, 0.08, 18).translate(x, 1.55, z))), b.std('#3f9a4a', { rough: 0.7, name: 'lily_pad' }));
  b.add(pond, G.merge(Array.from({ length: 16 }, (_, i) => { const a = rand() * 6.28; const r = 3.6 + rand() * 1.8; return G.cone(0.14, 4 + rand() * 2, 5).translate(Math.cos(a) * r, 1 + 2.4, Math.sin(a) * r); })), b.std('#3a7a38', { rough: 0.9, name: 'reed' }));

  // 1 Spawn: a clump of jelly eggs with a dark embryo inside each
  const spawn = b.part('frogspawn', root, { label: 'Frogspawn', info: 'A clump of about 2,000 eggs laid by one female, each 2 to 3 millimetres wide. The black dot is the embryo, which sits in a clear jelly. The jelly swells in water, protects the egg and holds the clump together at the surface, where the sun warms it. Hatching takes about 2 to 3 weeks.' });
  const jelly = [];
  const emb = [];
  for (let i = 0; i < 46; i++) {
    const u = rand();
    const v = rand();
    const th = u * 6.28;
    const ph = Math.acos(2 * v - 1);
    const r = 1.4 * Math.cbrt(rand());
    const p = [r * Math.sin(ph) * Math.cos(th) + at(0)[0], 0.55 * Math.abs(r * Math.cos(ph)) + TOP + 0.3, r * Math.sin(ph) * Math.sin(th) + at(0)[2]];
    jelly.push(G.sphere(0.29, 8, 6).translate(...p));
    emb.push(G.sphere(0.1, 6, 4).translate(...p));
  }
  b.add(spawn, G.merge(jelly), b.std('#cfe8ff', { alpha: 0.4, rough: 0.05, coat: 1, double: true, name: 'jelly' }));
  b.add(spawn, G.merge(emb), b.std('#1b1c1f', { rough: 0.5, name: 'embryo' }));

  // 2 Hatchling, 3 Tadpole, 4 Tadpole with legs: swimmers on a pivot at their middle
  const swimmer = (name, label, info, i, L, legs, y) => {
    const t = tadpoleGeo(G, L, legs);
    const [x, , z] = at(i);
    const m = b.moving(name, root, { at: [x, y, z], label, info });
    b.add(m.part, t.body, b.std('#3a3a28', dark), { p: [x, y, z] });
    b.add(m.part, t.tail, b.std('#7a6a3a', { rough: 0.6, alpha: 0.9, name: 'tail' }), { p: [x, y, z] });
    return { m, t };
  };
  const h = swimmer('hatchling', 'Hatchling', 'A newly hatched tadpole, 8 millimetres long. It has no mouth yet, so it hangs on a leaf by a sticky patch and feeds on what is left of its yolk. Feathery gills on its sides take oxygen from the water. After about a week it can swim.', 1, 0.8, 0, TOP + 0.6);
  b.add(h.m.part, G.cone(0.12, 3.0, 5), b.std('#3f9a4a', { rough: 0.9, name: 'plant' }), { p: [at(1)[0] + 0.0, TOP + 1.5, at(1)[2] - 0.5] });
  const t3 = swimmer('tadpole', 'Tadpole', 'A tadpole 3.5 centimetres long. It swims by waggling its tail, rasps algae with tiny horny teeth, and breathes with gills. It is a plant eater, while the frog it will become eats animals. It is a very different shape and has a different life from the adult.', 2, 3.5, 0, TOP + 0.8);
  const t4 = swimmer('tadpole_legs', 'Tadpole with legs', 'Back legs appear first, then the front legs, as the animal turns into a frog. Lungs form, and the gills shrink, so it comes up to gulp air. The long gut, made for plants, shortens, because the frog will start to eat insects. A hormone from the thyroid gland controls the change.', 3, 4.6, 0, TOP + 0.9);
  const lg = tadpoleGeo(G, 4.6, 1);
  const grow = b.moving('growing_legs', root, { at: [at(3)[0], TOP + 0.9 - 0.45, at(3)[2] - 0.45], label: 'Growing legs', info: 'The back legs sprout from buds near the base of the tail, over a few weeks. They have long toes with webs between, ready for swimming and later for hopping.' });
  b.add(grow.part, lg.legs, b.std('#6a7a3a', { rough: 0.6, name: 'leg' }), { p: [at(3)[0], TOP + 0.9, at(3)[2]] });
  b.place(grow.pivot, { p: [at(3)[0], TOP + 0.9 - 0.45, at(3)[2] - 0.45], s: 0.01 });

  // 5 Froglet: legs all round and a tail stub being taken back
  const fl = b.part('froglet', root, { label: 'Froglet', info: 'A tiny frog, about 1 to 2 centimetres long, with four legs and lungs. It leaves the water for damp ground. The tail is not dropped: the body digests it and uses the food, which is why it shrinks. A froglet eats tiny insects and spends most of the day in cover.' });
  const [fx, , fz] = at(4);
  const body = [ell(G, 0.62, 0.45, 0.9, [0, 0, 0]), ell(G, 0.5, 0.35, 0.45, [0, 0.12, 0.9]), G.sphere(0.2, 8, 6).translate(0.28, 0.4, 1.0), G.sphere(0.2, 8, 6).translate(-0.28, 0.4, 1.0)];
  for (const s of [-1, 1]) body.push(rod([s * 0.45, -0.1, 0.5], [s * 0.6, -0.5, 0.9], 0.08, 6), rod([s * 0.5, -0.1, -0.4], [s * 0.9, -0.15, -0.7], 0.12, 6), rod([s * 0.9, -0.15, -0.7], [s * 0.7, -0.5, -1.1], 0.09, 6));
  b.add(fl, G.merge(body), b.std('#5c9a3a', dark), { p: [fx, TOP + 0.6, fz] });
  const ts = b.moving('tail_stub', root, { at: [fx, TOP + 0.6, fz - 0.8], label: 'Tail stub', info: 'What is left of the tadpole\'s tail. It shrinks away over a few days as the froglet uses it as food.' });
  b.add(ts.part, ell(G, 0.03, 0.15, 0.6, [0, 0, -0.8 - 0.4]), b.std('#7a6a3a', { rough: 0.6, name: 'tail' }), { p: [fx, TOP + 0.6, fz] });
  b.place(ts.pivot, { p: [fx, TOP + 0.6, fz - 0.8] });

  // 6 Adult frog on its own pivot so it can hop
  const [ax, , az] = at(5);
  const fr = b.moving('adult_frog', root, { at: [ax, TOP, az], label: 'Adult frog', info: 'A common frog, 6 to 9 centimetres long. Long back legs and webbed feet make it a strong swimmer and jumper. It breathes through its lungs and also through its moist skin, and it catches insects, slugs and worms with a sticky tongue that flicks out in a tenth of a second. After 3 years it is ready to breed.' });
  const g = [];
  g.push(ell(G, 1.7, 1.1, 2.3, [0, 1.35, -0.1]));
  g.push(ell(G, 1.45, 0.8, 1.2, [0, 1.55, 2.1]));
  for (const s of [-1, 1]) {
    g.push(G.sphere(0.5, 10, 8).translate(s * 0.85, 2.15, 2.35));
    g.push(rod([s * 1.1, 1.2, 1.5], [s * 1.2, 0.2, 2.4], 0.26, 8), ell(G, 0.45, 0.12, 0.5, [s * 1.2, 0.1, 2.8]));
    g.push(rod([s * 1.45, 1.0, -1.3], [s * 2.5, 1.1, 0.0], 0.45, 8), rod([s * 2.5, 1.1, 0.0], [s * 1.9, 0.35, -2.0], 0.3, 8), ell(G, 0.85, 0.1, 1.0, [s * 1.9, 0.12, -2.9]));
  }
  b.add(fr.part, G.merge(g), b.std('#4f9a3a', { rough: 0.45, coat: 0.25, name: 'frog' }), { p: [ax, TOP, az] });
  b.add(fr.part, G.merge([ell(G, 1.3, 0.5, 1.7, [0, 1.0, 0.3])]), b.std('#d8e6a0', { rough: 0.5, coat: 0.3, name: 'belly' }), { p: [ax, TOP, az] });
  b.add(fr.part, G.merge([-1, 1].map((s) => G.sphere(0.2, 8, 6).translate(s * 0.85, 2.3, 2.7))), 'black', { p: [ax, TOP, az] });
  b.add(fr.part, G.merge([ell(G, 0.55, 0.3, 0.7, [-0.6, 1.9, -0.9]), ell(G, 0.55, 0.3, 0.7, [0.7, 1.7, -1.3])]), b.std('#2f6a2a', { rough: 0.6, name: 'spots' }), { p: [ax, TOP, az] });
  b.place(fr.pivot, { p: [ax, TOP, az], r: [0, -ANG(5) + Math.PI * 0.0, 0] });

  const wig = (T, amp) => Array.from({ length: 9 }, (_, i) => [(T * i) / 8, [0, Math.sin((i * Math.PI) / 2) * amp, 0]]);
  b.clip('swim', [h.m, t3.m, t4.m].map((m, i) => ({ node: m.pivot, rotate: wig(2, 0.5 + i * 0.05), move: Array.from({ length: 9 }, (_, k) => [(2 * k) / 8, [0, Math.sin(k * Math.PI / 2) * 0.06, Math.sin(k * Math.PI / 4) * 0.15]]) })));
  b.clip('grow_legs', [{ node: grow.pivot, scale: [[0, [0.01, 0.01, 0.01]], [3, [1, 1, 1]], [4, [1, 1, 1]]] }]);
  b.clip('tail_resorb', [{ node: ts.pivot, scale: [[0, [1, 1, 1]], [3, [0.05, 0.3, 0.05]], [4, [0.05, 0.3, 0.05]]] }]);
  b.clip('hop', [{ node: fr.pivot, move: [[0, [0, 0, 0]], [0.35, [0, 1.8, 1.0]], [0.7, [0, 0, 2.0]], [1.2, [0, 0, 2.0]], [1.55, [0, 1.8, 1.0]], [1.9, [0, 0, 0]]], rotate: [[0, [0, 0, 0]], [0.35, [-0.35, 0, 0]], [0.7, [0, 0, 0]], [1.2, [0, 0, 0]], [1.55, [0.3, 0, 0]], [1.9, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'swim', label: 'Swim', description: 'The hatchling and the tadpoles waggle their tails and swim about in the water.', parts: ['part_hatchling', 'part_tadpole', 'part_tadpole_legs'], durationSec: 2, loop: true, reversible: true },
  { id: 'grow_legs', label: 'Grow legs', description: 'Back legs sprout from the tadpole and lengthen. The next stage is a tiny frog.', parts: ['part_growing_legs', 'part_tadpole_legs'], durationSec: 4, loop: false, reversible: true },
  { id: 'tail_resorb', label: 'Tail shrinks', description: 'The froglet\'s tail gets shorter and shorter as the body takes back its food.', parts: ['part_tail_stub', 'part_froglet'], durationSec: 4, loop: false, reversible: true },
  { id: 'hop', label: 'Frog hops', description: 'The adult frog crouches, leaps forward on its long back legs, and hops back.', parts: ['part_adult_frog'], durationSec: 1.9, loop: false, reversible: true },
];
