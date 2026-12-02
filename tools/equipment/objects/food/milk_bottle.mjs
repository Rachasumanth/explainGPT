// A glass milk bottle, one unit is a centimetre: 18 cm tall, 6.6 cm wide, holds about half a litre. The milk is drawn as one solid
// white liquid, real milk is a mix of water with tiny drops of fat.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A glass milk bottle with a foil cap and a blue label, filled with white milk to the neck. Tip it to pour, watch the milk slosh, or cut the bottle in half to see how much milk is inside.',
};

const OUT = [[0, 0], [2.7, 0], [3.2, 0.5], [3.3, 1.5], [3.3, 10.5], [3.0, 12.4], [2.2, 14.2], [1.7, 15.6], [1.8, 16.2], [1.95, 16.8], [1.95, 17.4]];
const LEVEL = 14.6;
const radiusAt = (y) => { for (let i = 1; i < OUT.length; i++) { const [r0, y0] = OUT[i - 1]; const [r1, y1] = OUT[i]; if (y >= y0 && y <= y1 && y1 !== y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); } return OUT.at(-1)[0]; };

export async function build(b) {
  const { G } = b;
  const bottle = b.moving('bottle', b.root, { at: [-3.3, 0, 0], label: 'Bottle', info: 'The whole bottle, glass and milk and cap, which turns together when it is tipped.' });
  const glass = b.part('glass', bottle.part, { label: 'Glass', info: 'Thick glass, which is made from sand, soda ash and limestone melted together. Glass does not take up the taste of milk, can be washed and used again many times, and it keeps the milk cool. The bottle narrows at the neck so the milk pours in a stream.' });
  b.add(glass, G.profile(OUT, { seg: 36, smooth: 2 }), b.std('#d6ecf2', { alpha: 0.28, rough: 0.12, double: true, name: 'bottle_glass' }));
  const milk = b.part('milk', bottle.part, { label: 'Milk', info: 'Whole milk is about 87 per cent water, with milk sugar (lactose), protein, fat and minerals such as calcium. It is white because the tiny fat drops and the protein particles scatter all the colours of light. If the milk stands, the fat rises as a layer of cream.' });
  const pts = [[0, 0.3]];
  for (const [r, y] of OUT) if (y > 0.3 && y < LEVEL) pts.push([r - 0.2, y]);
  pts.push([radiusAt(LEVEL) - 0.2, LEVEL], [0, LEVEL]);
  b.add(milk, G.profile(pts, { seg: 32, smooth: 2 }), b.std('#fbf8ee', { rough: 0.55, double: true, name: 'milk' }));
  const cap = b.part('cap', bottle.part, { label: 'Foil cap', info: 'A cap of thin foil pressed over the rim, which keeps dust and germs out and shows if the bottle has been opened. A bird may peck through it, as blue tits used to do to get at the cream.' });
  b.add(cap, G.profile([[0, 16.9], [2.0, 16.9], [2.08, 17.3], [2.0, 18.1], [0, 18.2]], { seg: 28, smooth: 1 }), b.std('#c9ced6', { metal: 0.5, rough: 0.5, double: true, name: 'foil' }));
  const lb = b.part('label', bottle.part, { label: 'Label', info: 'A band of printed paper or an image printed on the glass. It tells what is in the bottle, how much, and the date by which it should be drunk.' });
  b.add(lb, G.profile([[3.36, 3.2], [3.36, 8.8]], { seg: 24, phiStart: -2.0, phiLen: 4.0 }), b.std('#3b73d1', { rough: 0.6, double: true, name: 'label' }));
  b.add(lb, G.text('MILK', { size: 1.7, depth: 0.12, weight: 0.3 }), b.std('#f4f6fa', { rough: 0.6, name: 'label_text' }), { p: [0, 6.2, 3.38] });
  b.add(lb, G.text('1 PINT', { size: 0.9, depth: 0.1, weight: 0.16 }), b.std('#f4f6fa', { rough: 0.6, name: 'label_text' }), { p: [0, 4.6, 3.38] });

  b.clip('tilt', [{ node: bottle.pivot, rotate: [[0, [0, 0, 0]], [1.4, [0, 0, 1.2]], [2.6, [0, 0, 1.2]], [4, [0, 0, 0]]] }]);
}

const shell = ['part_glass', 'part_milk'];
export const actions = [
  { id: 'tilt', label: 'Tip to pour', description: 'The bottle tips over on its edge so the neck points down and sideways, as it does when milk is poured into a glass, and then rights itself.', parts: ['part_bottle'], durationSec: 4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'slosh', label: 'Slosh the milk', description: 'The surface of the milk rocks as the bottle is moved, and the liquid moves in waves.', parts: ['part_milk'], durationSec: 2.4, loop: true, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_milk' }] },
  { id: 'cutaway', label: 'Cut the bottle in half', description: 'Cuts the glass and the milk in half from the top down, to show the thick glass wall and the level of the milk in the neck.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
