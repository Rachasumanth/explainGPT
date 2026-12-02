import { mixc } from '../../animalkit.mjs';

// A school backpack standing on its base, one unit is a centimetre: 30 wide, 42 tall, 15 deep, with a front pocket and two shoulder
// straps on the back. It holds three books, a lunch box and a pencil case. It faces +Z.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A school backpack with a blue fabric body, a zip round the top, a front pocket with a flap, a grab handle and two padded shoulder straps. Lift the flap to see the pencil case, or cut it open to see the books and the lunch box.',
};

const rounded = (w, h, rt, rb, n = 6) => {
  const pts = [];
  const arc = (cx, cy, r, a0, a1) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  arc(w / 2 - rb, rb, rb, -Math.PI / 2, 0);
  arc(w / 2 - rt, h - rt, rt, 0, Math.PI / 2);
  arc(-w / 2 + rt, h - rt, rt, Math.PI / 2, Math.PI);
  arc(-w / 2 + rb, rb, rb, Math.PI, Math.PI * 1.5);
  return pts;
};

export async function build(b) {
  const { G } = b;
  const fabric = (c, name) => b.std(c, { rough: 1, double: true, name });
  const body = b.part('body', b.root, { label: 'Main compartment', info: 'The big bag, made of strong woven nylon that resists tears and water. Nylon is a plastic made from oil, spun into fine threads and woven. The compartment holds books and a laptop, and the top zip opens it wide.' });
  const bg = G.extrudeB(rounded(30, 41, 9, 3), 13.2, { bevel: 1.4 });
  G.paint(bg, (x, y) => mixc([0.16, 0.28, 0.55], [0.22, 0.38, 0.7], y / 42));
  b.add(body, bg, b.std('#ffffff', { rough: 1, double: true, name: 'nylon' }), { p: [0, 1, 0] });
  const base = b.part('base', b.root, { label: 'Base pad', info: 'A tougher panel at the bottom, because this part is dragged and put down on the ground the most. It is made of thick rubbery plastic that is easy to wipe clean.' });
  b.add(base, G.rbox(29.4, 2.2, 13.6, 0.8), fabric('#20262f', 'base_pad'), { p: [0, 1.1, 0] });
  const zp = b.part('zip', b.root, { label: 'Zip', info: 'A zip closes the main compartment. Two rows of tiny metal or plastic teeth are locked together by the slider, which has a wedge that pushes them apart or together. The tab is a loop to pull.' });
  b.add(zp, G.sweep(rounded(25.5, 36, 8, 2, 8).slice(0).map(([x, y]) => [x, y + 4, 7.35]).filter((_, i, a) => i > 2 && i < a.length - 3), 0.35, { seg: 40, radial: 5 }), b.std('#16181c', { rough: 0.6, name: 'zip_track' }));
  b.add(zp, G.rbox(1.0, 1.4, 0.5, 0.15), b.std('#e2b53c', { rough: 0.5, name: 'zip_tab' }), { p: [-6.8, 38.5, 7.5] });

  const pk = b.part('front_pocket', b.root, { label: 'Front pocket', info: 'A smaller pocket on the front for things you want quickly, such as a pencil case or a bus pass. It is sewn on at the edges and sticks out from the main bag.' });
  b.add(pk, G.extrudeB(rounded(24, 20, 4, 4), 4.2, { bevel: 1 }), b.std('#2e4f9e', { rough: 1, double: true, name: 'nylon_pocket' }), { p: [0, 5, 8.6] });
  const items = b.part('pocket_items', b.root, { label: 'Pencil case', info: 'A zipped case for pens, pencils and a ruler. It sits in the front pocket where it is easy to reach.' });
  b.add(items, G.rbox(18, 4.5, 4.4, 1.2), fabric('#e0a030', 'pencil_case'), { p: [0, 16.5, 8.4] });
  b.add(items, G.merge([[-3, '#d6453d'], [-1.4, '#2f9d4a'], [0.2, '#f2cf2e']].map(([x]) => G.cyl(0.4, 0.4, 5, 8).translate(x, 20.6, 8.4))), b.std('#e8e0d0', { rough: 0.6, name: 'pencils' }));
  const fl = b.moving('pocket_flap', b.root, { at: [0, 24.6, 10.8], label: 'Pocket flap', info: 'A flap that covers the top of the pocket and keeps out rain and dust. It is held shut by a strip of hook and loop, the sort known as Velcro, which has tiny hooks that catch in a mat of loops.' });
  b.add(fl.part, G.rbox(24.6, 8.5, 0.9, 0.35), b.std('#2e4f9e', { rough: 1, name: 'flap' }), { p: [0, 20.6, 10.9] });
  b.add(fl.part, G.rbox(6, 2.4, 0.4, 0.2), b.std('#e2b53c', { rough: 0.6, name: 'badge' }), { p: [0, 20.4, 11.5] });

  const hd = b.part('handle', b.root, { label: 'Grab handle', info: 'A loop at the top to carry or hang the bag. It is sewn through several layers of fabric, as it holds the full weight of the bag.' });
  b.add(hd, G.torus(3.8, 0.7, 6, 20, Math.PI), fabric('#20262f', 'strap_dark'), { p: [0, 41.5, 0] });
  const sd = b.part('shoulder_straps', b.root, { label: 'Shoulder straps', info: 'Two wide padded straps that carry the weight on the shoulders. They are curved so they fit round the body, and have a buckle at the bottom to make them longer or shorter. Wide straps spread the load, so a heavy bag hurts less.' });
  for (const s of [-1, 1]) b.add(sd, G.at(G.sweep([[s * 8, 38, -6.6], [s * 12.2, 26, -9], [s * 11.5, 12, -9.4], [s * 8.4, 3, -7.2]], 2.4, { seg: 18, radial: 8 }), { s: [1, 1, 0.3] }), fabric('#20262f', 'strap_dark'));
  const ct = b.part('contents', b.root, { label: 'Books and lunch box', info: 'Three school books and a lunch box. A full backpack should weigh no more than about a tenth of the child\'s weight, and the heavy items should lie close to the back.' });
  const books = ['#d6453d', '#2f9d4a', '#e2b53c'].map((c, i) => { const g = G.rbox(21, 3.6, 8, 0.3).translate(0.3 * i, 5 + i * 3.9, -2.5); G.paint(g, () => c); return g; });
  b.add(ct, G.merge(books), b.std('#ffffff', { rough: 0.85, name: 'books' }));
  b.add(ct, G.rbox(14, 8, 5, 1), b.std('#4aa3a0', { rough: 0.55, name: 'lunch_box' }), { p: [0, 29, -1.5] });

  b.clip('open_flap', [{ node: fl.pivot, rotate: [[0, [0, 0, 0]], [1.2, [-1.9, 0, 0]], [2.6, [-1.9, 0, 0]]] }]);
}

const shell = ['part_body', 'part_front_pocket', 'part_zip', 'part_base'];
export const actions = [
  { id: 'open_flap', label: 'Lift the pocket flap', description: 'The flap over the front pocket swings up and forward on its top edge, to show the pencil case inside.', parts: ['part_pocket_flap', 'part_pocket_items'], durationSec: 2.6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the bag open', description: 'Cuts the front half of the bag, the pocket and the zip away, to show the three books and the lunch box in the main compartment.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
