import { mixc } from '../../animalkit.mjs';

// A ripe pineapple, one unit is a centimetre: 18 cm of fruit and a crown 10 cm tall. The diamond pattern is built from the real
// fruitlets, which are about 100 in a real fruit and drawn here as the cells of the pattern.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A pineapple with a diamond-patterned golden skin, sweet yellow flesh, a tough pale core and a crown of spiky green leaves. Unscrew the crown, or cut the fruit in half from top to bottom.',
};

const PROFILE = [[0, 0], [3.2, 0.1], [5.4, 1.6], [6.3, 5], [6.4, 9], [6.0, 13], [4.9, 16.2], [3.2, 17.7], [0, 18.1]];
const cell = (x, y, z) => {
  const A = (Math.atan2(z, x) / (Math.PI * 2)) * 11;
  const B = y / 1.45;
  const f1 = A + B - Math.floor(A + B) - 0.5;
  const f2 = A - B - Math.floor(A - B) - 0.5;
  return Math.max(Math.abs(f1), Math.abs(f2));
};

export async function build(b) {
  const { G } = b;
  const skin = b.part('skin', b.root, { label: 'Skin and fruitlets', info: 'The skin is covered in diamond-shaped cells. Each cell is one fruitlet, the remains of a separate flower. About 100 flowers on the same stalk grew together, and their fruits fused into one big fruit. That is why a pineapple is called a multiple fruit.' });
  const geo = G.displace(G.profile(PROFILE, { seg: 66, smooth: 6 }), (x, y, z) => (y > 0.8 && y < 17.2 ? 0.34 * (1 - 2 * cell(x, y, z)) : 0));
  G.paint(geo, (x, y, z) => {
    const m = cell(x, y, z);
    const green = Math.max(0, (y - 12.5) / 5) * 0.8 + Math.max(0, (1.5 - y) / 1.5) * 0.4;
    const centre = mixc([0.86, 0.6, 0.12], [0.5, 0.58, 0.16], green);
    return mixc(centre, [0.36, 0.22, 0.08], Math.min(1, Math.max(0, (m - 0.28) / 0.2)));
  });
  b.add(skin, geo, b.std('#ffffff', { rough: 0.75, double: true, name: 'pineapple_skin' }));

  const fl = b.part('flesh', b.root, { label: 'Flesh', info: 'Juicy yellow flesh, sweet and sour at once. It holds an enzyme called bromelain that breaks down protein, which is why fresh pineapple makes your tongue tingle and stops jelly from setting.' });
  b.add(fl, G.profile(PROFILE.map(([r, y]) => [r * 0.9, 0.4 + y * 0.96]).slice(1, -1), { seg: 28, smooth: 3 }), b.std('#f4d95a', { rough: 0.6, double: true, name: 'pineapple_flesh' }));
  const core = b.part('core', b.root, { label: 'Core', info: 'A firm, pale, fibrous core, the middle of the flower stalk. It is tougher than the flesh but just as sweet, and many people cut it out.' });
  b.add(core, G.rcyl(1.15, 16.4, 0.3, 20), b.std('#f2e7b4', { rough: 0.7, name: 'pineapple_core' }), { p: [0, 9, 0] });

  const crown = b.moving('crown', b.root, { at: [0, 17.8, 0], label: 'Crown', info: 'The tuft of stiff leaves on top. Planted in soil, it can grow into a new pineapple plant, which is how many are grown. The leaves are spiny for protection, and their waxy surface holds water.' });
  const leaves = [];
  [[16, 11, 0.95], [11, 9.2, 0.6], [7, 7, 0.25], [4, 5, 0.08]].forEach(([n, len, tilt], r) => {
    for (let i = 0; i < n; i++) {
      const g = G.extrudeB([[-0.28, 0], [-0.95, 1.8], [-0.85, len * 0.6], [-0.2, len], [0.2, len], [0.85, len * 0.6], [0.95, 1.8], [0.28, 0]], 0.12, { bevel: 0.03 });
      g.rotateX(tilt + (i % 2) * 0.08);
      g.rotateY((i / n) * Math.PI * 2 + r * 0.4);
      G.paint(g, (x, y, z) => mixc([0.18, 0.4, 0.14], [0.45, 0.62, 0.2], Math.min(1, Math.max(0, (Math.hypot(x, z) - 1) / 8)) * 0.7 + (r % 2) * 0.1));
      g.translate(0, 17.7, 0);
      leaves.push(g);
    }
  });
  b.add(crown.part, G.merge(leaves), b.std('#ffffff', { rough: 0.7, double: true, name: 'pineapple_leaf' }));

  b.clip('unscrew', [{ node: crown.pivot, rotate: [[0, [0, 0, 0]], [2.4, [0, Math.PI * 3, 0]]], move: [[0, [0, 0, 0]], [1.2, [0, 0, 0]], [2.4, [0, 7, 0]]] }]);
}

const shell = ['part_skin', 'part_flesh'];
export const actions = [
  { id: 'unscrew', label: 'Twist off the crown', description: 'The crown turns three times and lifts off the top of the fruit. Twisting is the easy way to take a crown off, and it can then be planted to grow a new pineapple.', parts: ['part_crown'], durationSec: 2.4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut it in half', description: 'Cuts the skin and the flesh in half from top to bottom to show the thick skin, the yellow flesh and the pale core.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
