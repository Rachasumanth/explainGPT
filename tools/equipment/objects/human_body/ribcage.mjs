import { ribGeo, vertebraGeo } from '../../bones.mjs';
import { displayStand, pivotAt } from '../../anatomy.mjs';

// The rib cage from the front, one unit is a centimetre, true size for an adult (about 26 cm wide, 28 cm deep to the front).
// Twelve pairs of ribs, the cartilage that joins them to the breastbone, the thoracic vertebrae behind, and the lungs, heart and
// diaphragm drawn as soft shapes inside it. The breathing movement is simplified into one lift of the ribs about the spine.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'The rib cage with twelve pairs of ribs, the breastbone, the cartilage that joins them, the chest vertebrae behind, and the lungs, heart and diaphragm inside. Breathe in and out and watch the ribs lift. Cut the front off to see the organs.',
};

const S = 1.4;
const BASE = 36;

export async function build(b) {
  const { G } = b;
  const bone = b.std('#e6dcc2', { rough: 0.62, coat: 0.15, name: 'bone' });
  const st = displayStand(b, { radius: 16, top: 6, z: -4, label: 'Stand', info: 'A base and a post that hold the cage upright from behind.' });
  b.add(st, G.cyl(0.8, 0.8, BASE - 8, 10), 'steel', { p: [0, 6 + (BASE - 8) / 2, -4] });
  const T = b.group('pivot_thorax', b.root, { p: [0, BASE, 0] });
  const AT = [0, -13, -1.8];
  const rp = pivotAt(b, T, 'ribs', AT);
  const cp = pivotAt(b, T, 'cartilage', AT);
  const sp = pivotAt(b, T, 'sternum', AT);

  const sp2 = b.part('thoracic_vertebrae', T, { label: 'Thoracic vertebrae', info: 'Twelve vertebrae of the chest, each with small facets on its sides where a pair of ribs is joined. They are bigger further down because they carry more weight, and they give the cage its back. The spinal cord runs through the hole behind each.' });
  b.add(sp2, G.merge(Array.from({ length: 12 }, (_, i) => G.at(vertebraGeo(G, 1.25 + i * 0.02, { spine: 1.6 }), { p: [0, -i * 2.45 + 0.1, -2.6], r: [-0.05 + i * 0.012, 0, 0] }))), bone);

  const ribs = b.part('ribs', rp.inner, { label: 'Ribs', info: 'Twelve pairs of curved, flat bones. The upper seven pairs join the breastbone, the next three join the rib above, and the last two, the floating ribs, end free in the muscle. They protect the heart and lungs, the liver and the spleen, and they move when you breathe.' });
  const rs = [];
  const cs = [];
  for (let i = 0; i < 12; i++) {
    const { rib, cartilage } = ribGeo(G, i, S);
    for (const sd of [-1, 1]) { rs.push(G.at(rib.clone(), { s: [sd, 1, 1] })); if (cartilage) cs.push(G.at(cartilage.clone(), { s: [sd, 1, 1] })); }
  }
  b.add(ribs, G.merge(rs), bone);
  const cart = b.part('costal_cartilage', cp.inner, { label: 'Costal cartilage', info: 'Bars of bendy gristle that join the front ends of the ribs to the breastbone. They let the chest spring out when you breathe in and back when you breathe out. With age they harden and the chest gets stiffer.' });
  b.add(cart, G.merge(cs), b.std('#cfd8cf', { rough: 0.5, name: 'cartilage' }));
  const ster = b.part('sternum', sp.inner, { label: 'Breastbone (sternum)', info: 'The flat bone in the middle of the chest, in three parts: the manubrium at the top, which meets the collarbones, the long body, and the small xiphoid process at the bottom. It is about 17 cm long, and is the bone pushed on in CPR.' });
  b.add(ster, G.rbox(5.6, 4.2, 1.5, 0.5), bone, { p: [0, -2.6, 9.3] });
  b.add(ster, G.rbox(3.4, 13, 1.3, 0.45), bone, { p: [0, -13.4, 9.5], r: [0.03, 0, 0] });
  b.add(ster, G.cone(0.9, 3, 5), bone, { p: [0, -21.8, 9.7], r: [Math.PI, 0, 0] });

  const lp = pivotAt(b, T, 'lungs', [0, -13, 2]);
  const lung = b.part('lungs', lp.inner, { label: 'Lungs', info: 'Two spongy, pink bags that fill most of the chest. The left is smaller to make room for the heart. As you breathe in they fill with air, and the ribs and diaphragm move to make room. They are drawn as solid shapes, the lungs object shows the airways.' });
  for (const s of [-1, 1]) b.add(lung, G.blob(1, { seed: 3 + s, amp: 0.04, ws: 24, hs: 18, squash: [s < 0 ? 4.6 : 5.2, 10, 5.8] }), b.std('#e69aa0', { alpha: 0.55, rough: 0.35, coat: 0.4, double: true, name: 'lung' }), { p: [s * 6.3, -13, 2.4] });
  const hp = b.part('heart', T, { label: 'Heart', info: 'The heart sits between the lungs, a little to the left, behind the breastbone, which protects it. It is the size of a fist and beats about 100,000 times a day. The ribs and sternum shield it from blows.' });
  b.add(hp, G.blob(1, { seed: 11, amp: 0.06, ws: 22, hs: 16, squash: [4.2, 5.2, 3.8] }), b.std('#c8242c', { rough: 0.5, coat: 0.25, name: 'heart' }), { p: [-1.2, -14.5, 3.4], r: [0, 0, -0.5] });
  const dp = pivotAt(b, T, 'diaphragm', [0, -27, 0]);
  const dia = b.part('diaphragm', dp.inner, { label: 'Diaphragm', info: 'A dome-shaped sheet of muscle under the lungs that separates the chest from the belly. When it tightens it flattens and pulls down, which draws air in. When it relaxes it rises and pushes air out. It does most of the work of quiet breathing.' });
  b.add(dia, G.hemi(1, 28, 10), b.std('#b84a46', { rough: 0.5, coat: 0.2, double: true, name: 'diaphragm' }), { p: [0, -25.5, 1.4], s: [9.6, 5, 6.2] });

  const lift = (a) => [[0, [0, 0, 0]], [2, [a, 0, 0]], [4, [0, 0, 0]]];
  b.clip('breathe', [
    { node: rp.pivot, rotate: lift(-0.11) }, { node: cp.pivot, rotate: lift(-0.11) }, { node: sp.pivot, rotate: lift(-0.11) },
    { node: lp.pivot, scale: [[0, [1, 1, 1]], [2, [1.1, 1.06, 1.12]], [4, [1, 1, 1]]] },
    { node: dp.pivot, scale: [[0, [1, 1, 1]], [2, [1, 0.4, 1]], [4, [1, 1, 1]]] },
  ]);
}

const shell = ['part_ribs', 'part_costal_cartilage', 'part_sternum'];
export const actions = [
  { id: 'breathe', label: 'Breathe in and out', description: 'The ribs and breastbone lift and swing out, the diaphragm flattens and the lungs swell as you breathe in, then everything returns as you breathe out.', parts: ['part_ribs', 'part_costal_cartilage', 'part_sternum', 'part_lungs', 'part_diaphragm'], durationSec: 4, loop: true, reversible: true },
  { id: 'cutaway', label: 'Take the front off', description: 'Cuts through the front half of the ribs, cartilage and breastbone, so that the lungs, heart and diaphragm inside can be seen from the front.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
