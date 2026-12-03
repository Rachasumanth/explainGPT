// The Taj Mahal in Agra, one unit is ten metres: a white marble tomb 5.7 units square with chamfered corners on a platform 9.5 units wide, four minarets at the corners,
// an onion dome with a finial, four small domes, and a long pool in front, facing +Z. The tomb and the dome are the cutaway shell and hold the octagonal chamber.
export const meta = {
  grade: '6-8',
  unit: 10,
  description: 'The Taj Mahal, a white marble tomb with a big onion dome, four small domes, four tall minarets at the corners and a long reflecting pool in front. Cut the tomb open to see the octagonal chamber with the two cenotaphs, or ripple the pool.',
};

const PL = 0.7;
const TW = 5.7;
const CH = 1.0;
const TH = 3.3;
const marble = (b) => b.std('#b0a892', { rough: 0.38, coat: 0.3, name: 'taj_marble' });

export async function build(b) {
  const { G } = b;
  const m = marble(b);
  const dark = b.std('#4a4036', { rough: 0.9, name: 'taj_arch' });
  const plat = b.part('platform', b.root, { label: 'Platform', info: 'A square platform of marble and red sandstone, 7 metres high. It lifts the tomb above the garden, and it is the stage that the minarets stand on.', fixed: true });
  b.add(plat, G.rbox(9.6, PL, 9.6, 0.04), m, { p: [0, PL / 2, 0] });
  b.add(plat, G.rbox(10.2, 0.22, 10.2, 0.04), b.std('#a85a3c', { rough: 0.9, name: 'taj_sandstone' }), { p: [0, 0.11, 0] });
  const half = TW / 2;
  const plan = [[-half + CH, -half], [half - CH, -half], [half, -half + CH], [half, half - CH], [half - CH, half], [-half + CH, half], [-half, half - CH], [-half, -half + CH]];
  const tomb = b.part('tomb', b.root, { label: 'Tomb', info: 'The main building, built from 1632 to 1653 by the Mughal emperor Shah Jahan for his wife Mumtaz Mahal. It is white marble over brick. The corners are cut off so that it has eight sides, and each side is the same, which is why the Taj looks the same from every direction.' });
  b.add(tomb, G.extrudeB(plan, TH, { bevel: 0.04, segs: 1 }).rotateX(-Math.PI / 2).translate(0, PL + TH / 2, 0), m);
  const iw = b.part('iwans', b.root, { label: 'Iwans (arched portals)', info: 'Four tall pointed arches, one on each face, called iwans. Each is a deep recess with a smaller arch above and below. They are decorated with verses of the Koran in black marble that look the same size from the ground because the letters get bigger higher up.' });
  const arch = (w, h, d) => G.extrudeB([[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.65], [w * 0.35, h * 0.85], [0, h], [-w * 0.35, h * 0.85], [-w / 2, h * 0.65]], d, { bevel: 0.01, segs: 1 });
  const ia = [];
  for (let f = 0; f < 4; f++) {
    const a = (f * Math.PI) / 2;
    const place = (g, y, off) => { g.translate(0, y, half + off); g.rotateY(a); return g; };
    ia.push(place(arch(1.7, 2.6, 0.1), PL + 0.1, 0.01), place(arch(0.7, 0.9, 0.1), PL + 0.35, 0.05).translate(0, 0, 0));
  }
  b.add(iw, G.merge(ia.map((g, i) => (i % 2 ? g.translate(0, 0, 0) : g))), dark);
  const dome = b.part('dome', b.root, { label: 'Dome', info: 'The main dome is shaped like an onion: it swells out and then narrows into a point. It is about 17 metres wide and 35 metres tall, and it is double: an outer dome for how it looks and a lower inner one for the chamber, so that the room is not too tall. The brass finial on top is the point.' });
  const y0 = PL + TH;
  b.add(dome, G.profile([[0.85, y0], [0.85, y0 + 0.7, 1], [0.95, y0 + 0.9], [1.03, y0 + 1.3], [0.95, y0 + 1.9], [0.7, y0 + 2.4], [0.35, y0 + 2.8], [0.12, y0 + 3.05], [0.04, y0 + 3.2]], { seg: 40, smooth: 3 }), m);
  b.add(dome, G.cyl(0.03, 0.03, 0.7, 6), b.std('#d9a62e', { metal: 0.8, rough: 0.35, name: 'taj_finial' }), { p: [0, y0 + 3.45, 0] });
  b.add(dome, G.merge([0.1, 0.35, 0.55].map((u, i) => G.sphere(0.07 - i * 0.01, 8, 6).translate(0, y0 + 3.1 + u, 0))), b.std('#d9a62e', { metal: 0.8, rough: 0.35, name: 'taj_finial' }));
  const chh = b.part('chhatris', b.root, { label: 'Small domes (chhatris)', info: 'Four small domed kiosks round the main dome. They balance the big dome, and let light into the rooms below. The word means umbrella.' });
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    b.add(chh, G.merge([[0.9, 0.9], [-0.9, 0.9], [0.9, -0.9], [-0.9, -0.9]].map(([dx, dz]) => G.cyl(0.04, 0.04, 0.5, 6).translate(dx * 0.17, 0, dz * 0.17))), m, { p: [sx * 1.85, y0 + 0.25, sz * 1.85] });
    b.add(chh, G.profile([[0.28, 0], [0.3, 0.12], [0.2, 0.32], [0.05, 0.46], [0, 0.52]], { seg: 16, smooth: 3 }), m, { p: [sx * 1.85, y0 + 0.5, sz * 1.85] });
  }
  const mn = b.part('minarets', b.root, { label: 'Minarets', info: 'Four tall towers, 40 metres high, at the corners of the platform. They lean slightly outward, on purpose: if there were an earthquake, they would fall away from the tomb and not on it. Each has three balconies and a small dome on top, and called Muslims to prayer.' });
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const cx = sx * 4.45;
    const cz = sz * 4.45;
    b.add(mn, G.profile([[0.28, PL], [0.26, PL + 3.4], [0.2, PL + 3.45, 1], [0.22, PL + 3.6], [0.0, PL + 3.6]], { seg: 16, smooth: 1 }), m, { p: [cx, 0, cz] });
    b.add(mn, G.merge([1.0, 2.0, 3.0].map((y) => G.cyl(0.36, 0.3, 0.1, 16).translate(0, PL + y, 0))), m, { p: [cx, 0, cz] });
    b.add(mn, G.merge(Array.from({ length: 4 }, (_, i) => G.cyl(0.035, 0.035, 0.5, 5).translate(Math.cos((i / 4) * Math.PI * 2 + 0.78) * 0.2, PL + 3.85, Math.sin((i / 4) * Math.PI * 2 + 0.78) * 0.2))), m, { p: [cx, 0, cz] });
    b.add(mn, G.profile([[0.27, 0], [0.28, 0.1], [0.14, 0.32], [0, 0.4]], { seg: 14, smooth: 2 }), m, { p: [cx, PL + 4.1, cz] });
  }
  const chamber = b.part('chamber', b.root, { label: 'Tomb chamber', info: 'An octagonal room inside, under the inner dome. The two cenotaphs, which are the false tombs on show, stand in a screen of carved marble. The real graves are in a quiet room beneath, and they lie with the heads pointing south and the faces turned to Mecca.' });
  const oct = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2 + Math.PI / 8) * 1.3, Math.sin((i / 8) * Math.PI * 2 + Math.PI / 8) * 1.3]);
  b.add(chamber, G.extrudeB(oct, 0.05, { bevel: 0.01, segs: 1 }).rotateX(-Math.PI / 2), b.std('#e0d9c4', { rough: 0.5, name: 'taj_floor' }), { p: [0, PL + 0.05, 0] });
  b.add(chamber, G.rbox(0.8, 0.5, 0.45, 0.05), b.std('#efe9d6', { rough: 0.3, coat: 0.3, name: 'taj_cenotaph' }), { p: [0, PL + 0.3, 0] });
  b.add(chamber, G.rbox(0.55, 0.38, 0.3, 0.05), b.std('#efe9d6', { rough: 0.3, coat: 0.3, name: 'taj_cenotaph' }), { p: [0.1, PL + 0.25, 0.65] });
  b.add(chamber, G.merge(oct.map(([x, z]) => G.box(0.04, 1.6, 0.04).translate(x, 0.8 + PL, z))), b.std('#b8b09c', { rough: 0.5, name: 'taj_screen' }));
  const pool = b.part('pool', b.root, { label: 'Reflecting pool', info: 'A long, narrow pool in front of the tomb, with fountains. It shows the tomb upside down in the water, which was planned. The garden is laid out in four quarters like a paradise garden, with the water to represent the rivers of paradise.', fixed: true });
  b.add(pool, G.rbox(1.9, 0.18, 11.6, 0.03), b.std('#b9b09a', { rough: 0.6, name: 'taj_pool_edge' }), { p: [0, 0.09, 4.8 + 5.8] });
  b.add(pool, G.box(1.5, 0.04, 11.2), b.std('#4a8bb8', { alpha: 0.8, rough: 0.05, coat: 0.5, double: true, name: 'taj_water' }), { p: [0, 0.18, 4.8 + 5.8] });
  b.add(pool, G.rbox(1.6, 0.1, 9.5, 0.03).translate(0, 0.04, 0), b.std('#9a8f78', { rough: 0.9, name: 'taj_path' }), { p: [0, 0.05, 0] });
}

const shell = ['part_tomb', 'part_dome'];
export const actions = [
  { id: 'cutaway', label: 'Cut the tomb open', description: 'Cuts the tomb and the dome in half to show the octagonal chamber inside, with the two cenotaphs in their marble screen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'ripple', label: 'Ripple the pool', description: 'Ripples spread over the long reflecting pool, which breaks up the mirror image of the tomb in the water.', parts: ['part_pool'], durationSec: 2.5, loop: true, reversible: true, effects: [{ id: 'wave_ripple', part: 'part_pool' }] },
  { id: 'show_minarets', label: 'Point out the minarets', description: 'The four minarets glow. They lean outward a little so that, if one fell, it would not hit the tomb.', parts: ['part_minarets'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_minarets' }] },
];
