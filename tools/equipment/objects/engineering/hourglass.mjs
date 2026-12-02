// An hourglass, one unit is a centimetre: 24 cm tall, 15 cm wide. Two glass bulbs meet at a narrow neck, in a wooden frame. The sand is outside the
// turning frame, so flipping the glass leaves the sand where it is. Sand is matte on purpose.
export const meta = {
  grade: 'K-2',
  unit: 0.01,
  description: 'An hourglass with two glass bulbs, a narrow neck, sand and a wooden frame of two plates and three posts. Let the sand run from the top bulb to the bottom, or turn the glass over to start again.',
};

const OUT = [[0, 1.2], [3.4, 1.3], [4.9, 2.6], [5.4, 4.6], [5.0, 7.6], [3.0, 10.3], [0.55, 11.6], [0.4, 12]];
const FULL = [...OUT, ...[...OUT].reverse().slice(1).map(([r, y]) => [r, 24 - y])];

export async function build(b) {
  const { G } = b;
  const turn = b.moving('glass_frame', b.root, { at: [0, 12, 0], label: 'Glass and frame', info: 'The two bulbs and the wooden frame, which turn over together. The shape is the same upside down, so it stands either way up.' });
  const glass = b.part('glass', turn.part, { label: 'Glass bulbs', info: 'Two glass bulbs joined by a very narrow neck, made by blowing glass. The neck is the size that sets the speed: a wider neck lets the sand run faster, a narrower one slower.' });
  b.add(glass, G.profile(FULL, { seg: 40, smooth: 5 }), b.std('#d8ecff', { alpha: 0.28, rough: 0.05, coat: 0.5, double: true, name: 'hourglass_glass' }));
  const frame = b.part('frame', turn.part, { label: 'Wooden frame', info: 'Two round wooden plates held apart by three posts. The glass is fixed in the plates. The frame is what you hold, and it makes the hourglass stand firmly.' });
  const wood = b.std('#7a4a26', { rough: 0.7, name: 'frame_wood' });
  for (const y of [0.5, 23.5]) b.add(frame, G.rcyl(7.4, 1.2, 0.35, 36), wood, { p: [0, y, 0] });
  b.add(frame, G.merge([0, 1, 2].map((k) => { const a = (k / 3) * Math.PI * 2 + 0.5; return G.cyl(0.55, 0.55, 22.6, 12).translate(Math.cos(a) * 6.2, 12, Math.sin(a) * 6.2); })), wood);

  const top = b.moving('sand_top', b.root, { at: [0, 12, 0], label: 'Sand in the top bulb', info: 'Fine dry sand. The grains pour through the neck one after another, and the amount that falls each second is steady, so the time it takes to empty is steady too.' });
  b.add(top.part, G.profile([[0.3, 12], [1.2, 12.9], [3.0, 14.6], [4.4, 16.2], [4.7, 17.6], [0, 17.6]], { seg: 32, smooth: 3 }), b.std('#c28a3a', { rough: 1, name: 'sand' }));
  const bot = b.moving('sand_bottom', b.root, { at: [0, 1.4, 0], label: 'Sand in the bottom bulb', info: 'The sand that has fallen. It builds a cone, because each grain rolls down the slope until it is held by the grains below. The steepest slope the sand can keep is called its angle of repose.' });
  b.add(bot.part, G.profile([[0, 5.6], [0.9, 5.3], [2.2, 3.9], [3.3, 1.5], [0, 1.4]], { seg: 32, smooth: 3 }), b.std('#c28a3a', { rough: 1, name: 'sand' }));
  bot.pivot.setScale([0.03, 0.03, 0.03]);
  const st = b.moving('stream', b.root, { at: [0, 12, 0], label: 'Falling sand', info: 'The thin stream of grains falling from the neck to the pile below.' });
  b.add(st.part, G.cyl(0.17, 0.17, 7.4, 8), b.std('#c28a3a', { rough: 1, name: 'sand' }), { p: [0, 8.3, 0] });
  st.pivot.setScale([0.001, 0.001, 0.001]);

  const T = 8;
  b.clip('run', [
    { node: top.pivot, scale: [[0, [1, 1, 1]], [T, [0.03, 0.03, 0.03]]] },
    { node: bot.pivot, scale: [[0, [0.03, 0.03, 0.03]], [T, [1, 1, 1]]] },
    { node: st.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.3, [1, 1, 1]], [T - 0.4, [1, 1, 1]], [T, [0.001, 0.001, 0.001]]] },
  ]);
  b.clip('flip', [
    { node: turn.pivot, rotate: [[0, [0, 0, 0]], [1.4, [0, 0, Math.PI]]], move: [[0, [0, 0, 0]], [0.7, [0, 3, 0]], [1.4, [0, 0, 0]]] },
    { node: top.pivot, scale: [[0, [1, 1, 1]], [1.4, [1, 1, 1]], [1.8, [0.03, 0.03, 0.03]]] },
    { node: bot.pivot, scale: [[0, [0.03, 0.03, 0.03]], [1.4, [0.03, 0.03, 0.03]], [1.8, [1, 1, 1]]] },
  ]);
}

export const actions = [
  { id: 'run', label: 'Let the sand run', description: 'The sand pours through the neck in a thin stream. The top bulb slowly empties and a cone grows in the bottom bulb, until all of it has fallen.', parts: ['part_sand_top', 'part_sand_bottom', 'part_stream'], durationSec: 8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'flip', label: 'Turn it over', description: 'The glass lifts, turns half way round and sets down again. The sand that was in the top bulb ends up in the bulb below, ready to be turned over once more.', parts: ['part_glass_frame', 'part_glass', 'part_frame'], durationSec: 1.8, loop: false, reversible: true, params: { clipLoop: false } },
];
