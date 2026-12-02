// Petri dish with agar and bacterial colonies, metres.
export const meta = { grade: '6-8', description: 'A glass Petri dish of yellow agar jelly with a lid. Colonies of bacteria grow on the agar, each one a ring of millions of cells that came from a single one. Lift the lid or watch the colonies grow.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const dish = b.part('dish', root, { label: 'Dish', info: 'A shallow glass dish, about nine centimetres across. The low sides give a big, flat surface for growing.' });
  b.add(dish, G.profile([[0, 0], [0.043, 0], [0.045, 0.002], [0.045, 0.014], [0.0455, 0.015]], { seg: 40 }), b.mat('glass!'));
  const agar = b.part('agar', root, { label: 'Agar', info: 'A jelly made from seaweed with nutrients mixed in. Bacteria cannot eat the agar itself, but they feed on the broth.' });
  b.add(agar, G.profile([[0, 0.002], [0.0425, 0.002], [0.0425, 0.008], [0, 0.0085]], { seg: 40 }), b.std('#e8c050', { alpha: 0.85, rough: 0.2, double: true, name: 'agar' }));
  const cp = b.group('pivot_colonies', root, { p: [0, 0.0085, 0], s: 0.001 });
  const col = b.part('colonies', cp, { label: 'Bacterial colonies', info: 'Each dot is a colony of bacteria, millions of identical cells that grew from one cell. Different bacteria make colonies of different colours and shapes.' });
  const dots = [[-0.02, 0.01, 0.006], [0.015, 0.02, 0.005], [0.025, -0.012, 0.0075], [-0.01, -0.022, 0.0045], [0.0, 0.0, 0.0035], [-0.03, -0.005, 0.0035]];
  b.add(col, G.merge(dots.map(([x, z, r]) => G.at(G.sphere(r, 12, 8), { p: [x, 0, z], s: [1, 0.35, 1] }))), b.std('#f4f1e0', { rough: 0.5, coat: 0.3, name: 'colony' }));
  b.add(col, G.merge(dots.slice(0, 2).map(([x, z, r]) => G.at(G.sphere(r * 0.6, 10, 6), { p: [x * 1.2, 0, z * 1.2 + 0.015], s: [1, 0.35, 1] }))), b.std('#e86a8a', { rough: 0.5, coat: 0.3, name: 'colony_pink' }));
  const lid = b.moving('lid', root, { at: [-0.047, 0.018, 0], label: 'Lid', info: 'A slightly wider lid that sits over the dish. It keeps out dust and spores from the air but lets air in and out, since most bacteria need oxygen.' });
  b.add(lid.part, G.profile([[0, 0.0175], [0.0475, 0.0175], [0.0475, 0.0155], [0.0495, 0.0155], [0.0495, 0.0095], [0.0485, 0.0095]], { seg: 40 }), b.mat('glass!'), { p: [0, 0.0, 0] });
  b.add(lid.part, G.cyl(0.0495, 0.0495, 0.0005, 40), b.std('#d8ecff', { alpha: 0.2, rough: 0.05, double: true, name: 'lid_top' }), { p: [0, 0.018, 0] });
  b.clip('lift_lid', [{ node: lid.pivot, rotate: [[0, [0, 0, 0]], [1, [0, 0, 0.8]], [2.5, [0, 0, 0.8]], [3.5, [0, 0, 0]]] }]);
  b.clip('grow', [{ node: cp, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [0.4, 0.4, 0.4]], [4, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'lift_lid', label: 'Lift the lid', description: 'The lid is tipped open on one side. A dish is only opened briefly, because stray microbes in the air could land on it.', parts: ['part_lid', 'part_agar'], durationSec: 3.5, loop: false, reversible: true },
  { id: 'grow', label: 'Grow the colonies', description: 'Over a day or two the bacteria multiply and the spots grow from nothing to visible colonies.', parts: ['part_colonies', 'part_agar'], durationSec: 4, loop: false, reversible: true },
];
