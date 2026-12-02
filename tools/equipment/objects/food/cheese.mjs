
// A wedge of hard cheese with holes, on a board, one unit is a centimetre: a 14 cm radius, 8 cm tall slice of a wheel, a sixth of it.
// The holes are drawn as dark discs on the faces and the top, real ones are bubbles through the whole block.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A wedge cut from a wheel of cheese, with a hard brown rind, a yellow body full of round holes, and a thin slice cut off one side. Swing the slice away, or point out the holes the bacteria made.',
};

const A1 = 1.0;
const SLICE = 0.14;

export async function build(b) {
  const { G } = b;
  const board = b.part('board', b.root, { label: 'Board', info: 'A wooden board to cut on, so the knife does not touch the table.', fixed: true });
  b.add(board, G.rbox(34, 1.5, 26, 0.5), 'wood', { p: [0, 0.75, 0] });
  const hold = b.group('', b.root, { p: [-3.4, 1.5, -6.5] });
  const cheese = b.std('#f1c04c', { rough: 0.7, double: true, name: 'cheese' });
  const wedge = (parent, a0, a1) => {
    b.add(parent, G.profile([[0, 0], [13.9, 0], [13.9, 8], [0, 8]], { seg: 20, phiStart: a0, phiLen: a1 - a0 }), cheese);
    for (const a of [a0, a1]) b.add(parent, G.box(0.05, 8, 13.9).translate(0, 4, 6.95), cheese, { r: [0, a, 0] });
  };
  const body = b.part('cheese_body', hold, { label: 'Cheese', info: 'Cheese is milk with the water drained away. Bacteria turn the milk sugar to acid, the milk curdles, and the solid curds are pressed and left to age for months. The longer it ages the harder and stronger it gets.' });
  wedge(body, 0, A1);
  const rind = b.part('rind', hold, { label: 'Rind', info: 'The hard outer skin, formed as the outside of the wheel dries and is washed or waxed while it ages. On some cheeses it is eaten, on others it is cut off.' });
  b.add(rind, G.profile([[13.9, 0], [14.4, 0.3], [14.4, 7.7], [13.9, 8]], { seg: 20, phiStart: 0, phiLen: A1 + SLICE }), b.std('#c8822a', { rough: 0.85, double: true, name: 'rind' }));
  const holes = b.part('holes', hold, { label: 'Holes', info: 'In Swiss cheese, bacteria feed on the lactic acid and give off carbon dioxide. The gas collects in bubbles in the soft curd, which are the holes, called eyes. The size depends on how the cheese is aged.' });
  const hs = [];
  [[4, 2.4, 1.1], [6.5, 0.6, 0.8], [8.5, 1.8, 1.3], [10.5, 0.7, 0.9], [11.8, 1.9, 0.7]].forEach(([r, a, rad]) => hs.push(G.cyl(rad, rad, 0.06, 16).translate(r * Math.sin(a * 0.4), 8.02, r * Math.cos(a * 0.4))));
  [[2.4, 3, 0.9], [5.6, 5.3, 1.2], [8.4, 2.6, 0.8], [10.8, 5.6, 1.0], [12, 3.2, 0.6]].forEach(([z, y, rad]) => hs.push(G.cyl(rad, rad, 0.06, 16).rotateZ(Math.PI / 2).translate(0.03, y, z)));
  b.add(holes, G.merge(hs), b.std('#a9731a', { rough: 0.9, name: 'hole' }));

  const sl = b.moving('cut_slice', hold, { at: [0, 0, 0], label: 'Cut slice', info: 'A thin wedge cut from the side of the block. Hard cheese is cut with a wire or a knife, since it is firm, and the cut face shows the holes and the smooth body.' });
  wedge(sl.part, A1 + 0.005, A1 + SLICE);
  b.clip('swing_slice', [{ node: sl.pivot, rotate: [[0, [0, 0, 0]], [1.4, [0, 0.7, 0]], [2.4, [0, 0.7, 0]]], move: [[0, [0, 0, 0]], [1.4, [3.2, 0, -0.6]], [2.4, [3.2, 0, -0.6]]] }]);
}

export const actions = [
  { id: 'swing_slice', label: 'Swing the slice away', description: 'The thin slice at the end of the wedge swings out from the block, as it does when a piece is cut and pulled aside.', parts: ['part_cut_slice'], durationSec: 2.4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_holes', label: 'Point out the holes', description: 'The holes glow, to show the round gas bubbles that the bacteria made in the curd as the cheese aged.', parts: ['part_holes'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'highlight_outline', part: 'part_holes' }] },
];
