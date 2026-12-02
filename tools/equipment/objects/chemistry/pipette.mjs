// Dropper pipette with a rubber bulb, metres.
export const meta = { grade: '3-5', description: 'A glass dropper pipette with a rubber bulb. Squeeze the bulb, dip the tip and let go to draw up liquid, then squeeze gently to let single drops fall.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const stand = b.part('holder', root, { label: 'Holder', info: 'A little stand so the pipette does not lie on the bench with liquid in it.', fixed: true });
  b.add(stand, G.rcyl(0.03, 0.01, 0.003, 24), 'iron', { p: [0, 0.005, 0] });
  b.add(stand, G.at(G.torus(0.0085, 0.0022, 6, 20), { r: [Math.PI / 2, 0, 0] }), 'iron', { p: [0, 0.062, 0] });
  b.add(stand, G.cyl(0.003, 0.003, 0.06, 8), 'iron', { p: [0.03, 0.035, 0] });
  b.add(stand, G.box(0.03, 0.003, 0.003), 'iron', { p: [0.015, 0.0625, 0] });
  const tube = b.part('glass_tube', root, { label: 'Glass tube', info: 'A glass tube drawn out to a narrow tip so that only a small drop leaves at a time. About twenty drops make a millilitre.' });
  b.add(tube, G.profile([[0.0012, 0.02], [0.0018, 0.05], [0.0045, 0.075], [0.0045, 0.17]], { seg: 16, smooth: 2 }), b.mat('glass!'), { p: [0, 0.0, 0] });
  const lp = b.group('pivot_column', root, { p: [0, 0.03, 0] });
  const liquid = b.part('liquid', lp, { label: 'Liquid', info: 'The liquid drawn into the tube. It is held up by the air pressure left in the bulb.' });
  b.add(liquid, G.profile([[0.0008, 0], [0.0014, 0.02], [0.0036, 0.05], [0.0036, 0.1]], { seg: 14, smooth: 2 }), b.mat('liquid:#d6453d'));
  const bulb = b.moving('bulb', root, { at: [0, 0.17, 0], label: 'Rubber bulb', info: 'Squeeze it to push air out, let go to suck liquid up. A good user presses with the thumb and does not let air bubbles through.' });
  b.add(bulb.part, G.profile([[0.0046, 0.168], [0.009, 0.176], [0.0105, 0.19], [0.007, 0.21], [0.0, 0.215]], { seg: 20, smooth: 3 }), 'rubber', { p: [0, 0, 0] });
  const drop = b.moving('drop', root, { at: [0, 0.02, 0], label: 'Drop', info: 'A single drop forming at the tip and falling away.' });
  b.add(drop.part, G.sphere(0.0028, 10, 8), b.std('#d6453d', { alpha: 0.8, rough: 0.1, name: 'drop' }), { p: [0, 0.018, 0] });
  b.place(drop.pivot, { p: [0, 0.02, 0], s: 0.001 });
  b.clip('squeeze', [
    { node: bulb.pivot, scale: [[0, [1, 1, 1]], [0.5, [1.1, 0.7, 1.1]], [1, [1.1, 0.7, 1.1]], [1.6, [1, 1, 1]]] },
    { node: lp, scale: [[0, [1, 1, 1]], [1, [1, 1, 1]], [1.6, [1, 0.8, 1]]] },
    { node: drop.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [0.001, 0.001, 0.001]], [1.0, [1, 1, 1]], [1.4, [1, 1, 1]], [1.45, [0.001, 0.001, 0.001]]], move: [[0, [0, 0, 0]], [1.0, [0, 0, 0]], [1.45, [0, -0.015, 0]], [1.6, [0, 0, 0]]] },
  ]);
}

export const actions = [{ id: 'squeeze', label: 'Squeeze the bulb', description: 'The bulb is pressed, a drop swells at the tip and falls.', parts: ['part_bulb', 'part_drop', 'part_liquid'], durationSec: 1.6, loop: false, reversible: true }];
