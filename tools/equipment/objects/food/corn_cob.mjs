import { noise3 } from '../../kit.mjs';
import { mixc } from '../../animalkit.mjs';
import { peelFlaps, openKeys } from '../../flaps.mjs';

// An ear of sweet corn lying on its side, one unit is a centimetre: a cob 20 cm long and 6 cm wide with the husk on. It is written
// standing up and laid down. The kernels are drawn as a pattern of 18 rows, a real ear has 12 to 20 rows and 500 to 1,000 kernels.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'An ear of corn with rows of golden kernels on a pale cob, a brown tuft of silk at the tip, a short stalk and three green husk leaves. Peel the husk back to show the kernels, or cut the cob across.',
};

const COB = [[0, 0], [1.5, 0.1], [2.4, 1.2], [2.85, 5], [2.9, 14], [2.55, 18.2], [1.3, 19.7], [0, 20]];
const HUSK = [[0, 0], [2.5, 0.05], [3.3, 2], [3.5, 6], [3.2, 9.5], [2.4, 11.5], [0, 12.4]];
const row = (x, y, z) => {
  const a = Math.atan2(z, x);
  const u = 0.5 + 0.5 * Math.sin(a * 18);
  const v = 0.5 + 0.5 * Math.sin((y / 0.66) * Math.PI * 2);
  return [u, v];
};

export async function build(b) {
  const { G } = b;
  const nz = noise3(41);
  const lay = b.group('', b.root, { p: [9.6, 3.75, 0], r: [0, 0, Math.PI / 2] });

  const kn = b.part('kernels', lay, { label: 'Kernels', info: 'Every kernel is a separate fruit, with one seed inside. Each one grew from a thread of silk, and a thread that was not touched by pollen gives a missing kernel. Yellow sweet corn is full of sugar, and field corn has more starch.' });
  const geo = G.displace(G.profile(COB, { seg: 72, smooth: 7 }), (x, y, z) => { if (y < 1.4 || y > 19.2) return 0; const [u, v] = row(x, y, z); return 0.26 * Math.pow(u * v, 0.5); });
  G.paint(geo, (x, y, z) => { const [u, v] = row(x, y, z); const t = Math.pow(u * v, 0.5); const n = nz(x * 2, y * 0.8, z * 2) * 0.05; return mixc([0.7 + n, 0.5, 0.1], [0.98, 0.8 + n, 0.22], Math.min(1, t * 1.4)); });
  b.add(kn, geo, b.std('#ffffff', { rough: 0.55, coat: 0.2, name: 'kernel' }));

  const core = b.part('cob_core', lay, { label: 'Cob', info: 'The woody core that the kernels sit on. It is the flower stalk of the corn, and it is not eaten. Farmers dry cobs and use them as fuel and animal bedding, and for corncob pipes.' });
  b.add(core, G.profile(COB.map(([r, y]) => [r * 0.62, y * 0.98 + 0.2]).slice(1, -1), { seg: 24, smooth: 3 }), b.std('#efe2b2', { rough: 0.8, double: true, name: 'cob' }));

  const flaps = peelFlaps(b, lay, {
    n: 3, profile: HUSK, hingeY: 0.4, material: b.std('#5a8c38', { rough: 0.8, double: true, name: 'husk' }), name: 'husk_leaf', label: 'Husk leaf', seg: 20, offset: 0.5,
    info: 'One of the green leaves that wrap the ear. The husk keeps the kernels moist and protects them from birds and insects, and it is peeled back from the tip down to the stalk.',
  });

  const sk = b.part('silk', lay, { label: 'Silk', info: 'The brown threads at the tip. Each thread is a long style joined to one kernel, and pollen must land on it for that kernel to grow. When the silk is brown and dry the ear is ripe.' });
  const th = [];
  for (let i = 0; i < 34; i++) { const a = i * 2.4; const L = 3.5 + (i % 5); th.push(G.sweep([[0, 19.6, 0], [Math.cos(a) * L * 0.18, 19.6 + L * 0.5, Math.sin(a) * L * 0.18], [Math.cos(a) * L * 0.45, 19.6 + L * 0.85, Math.sin(a) * L * 0.45]], 0.04, { seg: 3, radial: 3 })); }
  b.add(sk, G.merge(th), b.std('#b98a46', { rough: 0.85, name: 'silk' }));
  const sh = b.part('shank', lay, { label: 'Shank', info: 'The short, thick stalk that joined the ear to the corn plant. A plant makes one or two ears, which grow at the joints of the stem.' });
  b.add(sh, G.cyl(1.35, 1.6, 3.6, 12), b.std('#8a9a4a', { rough: 0.85, name: 'shank' }), { p: [0, -1.8, 0] });

  b.clip('peel_husk', flaps.pivots.map((p, i) => ({ node: p, rotate: openKeys(2.4, 2.6, 0.3, i) })));
}

const shell = ['part_kernels', 'part_cob_core'];
export const actions = [
  { id: 'peel_husk', label: 'Peel back the husk', description: 'The three green husk leaves fold back from the tip, one after the other, to show the rows of kernels underneath.', parts: ['part_husk_leaf_1', 'part_husk_leaf_2', 'part_husk_leaf_3', 'part_kernels'], durationSec: 2.6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the cob', description: 'Cuts the kernels and the cob in half along the length to show the layer of kernels over the pale core.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
