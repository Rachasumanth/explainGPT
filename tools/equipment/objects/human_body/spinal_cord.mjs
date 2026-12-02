// Vertebra with the arch opened (as in a surgeon's view from behind): body, two pedicles and the side processes. Faces +Z, body at the front.
const vertebraOpen = (G, s, wide) => G.merge([
  G.at(G.rcyl(1.55 * s * wide, 1.2 * s, 0.35 * s, 12), { p: [0, 0, 0.7 * s] }),
  ...[-1, 1].flatMap((sd) => [
    G.at(G.box(0.6 * s, 0.6 * s, 2.0 * s), { p: [sd * 2.2 * s * wide, 0, -0.1 * s] }),
    G.at(G.box(1.5 * s * wide, 0.5 * s, 0.5 * s), { p: [sd * 3.2 * s * wide, 0, -0.9 * s], r: [0, sd * 0.4, 0] }),
    G.at(G.box(1.0 * s, 0.5 * s, 0.5 * s), { p: [sd * 1.6 * s * wide, 0, -1.0 * s], r: [0, sd * -0.5, 0] }),
  ]),
]);
import { displayStand } from '../../anatomy.mjs';

// The spinal cord inside the spine from the side-front, one unit is a centimetre, true size for an adult: the cord is 45 cm long
// and about 1 cm wide, in a spine of 24 vertebrae and the sacrum. The nerves are drawn as a pair for each of the 31 segments, with
// their roots, and are all the same thickness in the picture. The cross-section on the right is enlarged about 10 times.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'The spinal cord inside the spine, with its two enlargements, 31 pairs of nerves, the membranes round it, the vertebrae and discs, and the tail of nerves below it. An enlarged slice shows the butterfly of grey matter. Cut the spine open or send a signal down.',
};

const zV = (y) => -2.4 * Math.cos(((y - 38) / 32) * Math.PI);
const V = [];
for (let i = 0; i < 7; i++) V.push(70 - 2.5 * i);
for (let i = 0; i < 12; i++) V.push(52.6 - 2.75 * i);
for (let i = 0; i < 5; i++) V.push(19.6 - 3.1 * i);
const SZ = (i) => (i < 7 ? 1.05 - i * 0.0 : i < 19 ? 1.25 + (i - 7) * 0.02 : 1.5 + (i - 19) * 0.04);
const zCanal = (y) => zV(y) - 0.4 * 1.3;
const CONUS = 17;
// The cord and the nerves are drawn 1.8 times thicker than life so that they show from the back of the spine.
const K = 1.8;
const cordR = (y) => {
  if (y > CONUS) { const cerv = Math.exp(-(((y - 62) / 5.5) ** 2)); const lum = Math.exp(-(((y - 25) / 4.2) ** 2)); return K * (0.47 + 0.2 * cerv + 0.17 * lum); }
  return Math.max(0.12, K * 0.5 * (1 - (CONUS - y) / 2.6));
};

export async function build(b) {
  const { G } = b;
  const bone = b.std('#c9b894', { rough: 0.8, name: 'bone' });
  const st = displayStand(b, { radius: 22, top: 4, z: -6, label: 'Stand', info: 'A base and a post that hold the spine upright from behind, with a second post for the enlarged slice.' });
  b.add(st, G.cyl(0.7, 0.7, 62, 10), 'steel', { p: [0, 35, -6.5] });
  b.add(st, G.cyl(0.6, 0.6, 24, 10), 'steel', { p: [22, 12, -3] });

  // The spine is turned to face away, so the first view is from behind, with the cord in the opened canal.
  const flip = b.group('', b.root, { r: [0, Math.PI, 0] });
  const verts = b.part('vertebrae', flip, { label: 'Vertebrae', info: 'Twenty-four separate bones: seven in the neck, twelve in the chest and five in the lower back, with the sacrum below. Each has a ring of bone at the back, and the rings line up to make the spinal canal, a tunnel for the cord. Nerves leave through gaps between the bones.' });
  b.add(verts, G.merge(V.map((y, i) => G.at(vertebraOpen(G, SZ(i), 1.0), { p: [0, y, zV(y)], r: [Math.atan(2.4 * Math.PI / 32 * Math.sin(((y - 38) / 32) * Math.PI)), 0, 0] }))), bone);
  b.add(verts, G.at(G.extrudeB([[-3.6, 4], [3.6, 4], [2.4, -2], [0, -7], [-2.4, -2]], 2.6, { bevel: 0.7 }), { p: [0, 7.6, zV(10) - 1.0], r: [-0.3, 0, 0] }), bone);
  const discs = b.part('discs', flip, { label: 'Discs', info: 'Pads between the vertebrae: a tough ring of fibre round a soft jelly centre. They absorb shock, let the spine bend and make up a quarter of its height. If the ring tears the jelly can push out and press on a nerve, which is a slipped disc.' });
  const dg = [];
  for (let i = 0; i < 23; i++) { const y = (V[i] + V[i + 1]) / 2; dg.push(G.at(G.rcyl(1.5 * SZ(i) + 0.3, 0.7, 0.25, 14), { p: [0, y, zV(y) + 0.9] })); }
  b.add(discs, G.merge(dg), b.std('#7a95a8', { rough: 0.6, name: 'disc' }));

  const men = b.part('meninges', flip, { label: 'Meninges and spinal fluid', info: 'Three layers of membrane round the cord: the tough outer dura mater, the web-like arachnoid, and the soft pia mater on the cord itself. Between the last two lies cerebrospinal fluid, a clear liquid that cushions the cord. It is the fluid taken by a lumbar puncture. The sleeve runs down to the sacrum, well below the cord.' });
  const yTop = 71;
  const yBot = 5.5;
  const axisPts = (y0, y1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const y = y0 + ((y1 - y0) * i) / n; return [0, y, zCanal(y)]; });
  b.add(men, G.sweep(axisPts(yTop, yBot, 40), 1.5, { seg: 24, radial: 12 }), b.std('#cfd8ee', { alpha: 0.28, rough: 0.2, coat: 0.5, double: true, name: 'meninges' }));

  const cord = b.part('spinal_cord', flip, { label: 'Spinal cord', info: 'The cable of nerve fibres that joins the brain to the body, 45 cm long and as thick as a finger. It starts at the medulla, at the hole in the base of the skull, and ends near the first lumbar vertebra. It is thicker in the neck and the lower back, where the nerves of the arms and legs join. The outside is white, from the fatty insulation (myelin) on the fibres.' });
  const cg = G.sweep(axisPts(yTop, CONUS, 60), (t) => cordR(yTop - t * (yTop - CONUS)), { seg: 50, radial: 12 });
  b.add(cord, cg, b.std('#f6f0dc', { rough: 0.6, name: 'cord' }));
  b.add(cord, G.sweep(axisPts(yTop, CONUS, 16).map(([x, y, z]) => [x, y, z + cordR(y) * 0.93]), 0.07, { seg: 16, radial: 4 }), b.std('#9a8a78', { rough: 0.7, name: 'fissure' }));
  const medulla = b.part('medulla', flip, { label: 'Medulla oblongata', info: 'The lowest part of the brain, which becomes the spinal cord as it leaves the skull. It runs breathing, heart rate and swallowing. Most nerve fibres from the brain to the body cross over to the other side here, so the left side of the brain controls the right side of the body.' });
  b.add(medulla, G.sweep([[0, 76.5, zCanal(70) + 0.6], [0, 73.5, zCanal(70) + 0.2], [0, 71, zCanal(70)]], (t) => 1.6 - 0.7 * t, { seg: 10, radial: 14 }), b.std('#e4d8c0', { rough: 0.5, coat: 0.3, name: 'medulla' }));
  const conus = b.part('conus_medullaris', flip, { label: 'Conus medullaris and filum terminale', info: 'The cord ends in a cone, the conus medullaris, at the level of the first or second lumbar vertebra. This is because the bones grow longer than the cord does while we are young. A thin thread of tissue, the filum terminale, runs on down and anchors the cord to the tailbone.' });
  b.add(conus, G.sweep(axisPts(CONUS + 1, CONUS - 2.6, 6), (t) => K * 0.5 * (1 - t * 0.85), { seg: 8, radial: 12 }), b.std('#f6f0dc', { rough: 0.6, name: 'cord' }));
  b.add(conus, G.sweep(axisPts(CONUS - 2.4, 3.2, 12), 0.07, { seg: 24, radial: 5 }), b.std('#e8e0d0', { rough: 0.6, name: 'filum' }));

  // Nerves: 31 pairs. Segment j has its root on the cord at yc, and leaves the spine between vertebrae at ye.
  const cordY = (j) => (j <= 24 ? yTop - 1.5 - j * ((yTop - 1.5 - 19.5) / 24) : 19.5 - (j - 24) * 0.45);
  const exitY = (j) => (j <= 6 ? V[j] + 1.3 : j === 7 ? V[7] + 1.3 : j <= 19 ? V[j - 1] - 1.4 : j <= 24 ? V[j - 1] - 1.4 : 11 - (j - 25) * 1.7);
  const nerves = b.part('spinal_nerves', flip, { label: 'Spinal nerves', info: 'Thirty-one pairs: 8 neck (cervical), 12 chest (thoracic), 5 lower back (lumbar), 5 sacral and 1 coccygeal. Each pair is formed by two roots: the dorsal (back) root brings in feelings such as touch and pain, and the ventral (front) root sends out orders to the muscles. They join just outside the cord to make one nerve with both kinds of fibre.' });
  const cauda = b.part('cauda_equina', flip, { label: 'Cauda equina (horse\'s tail)', info: 'The bundle of nerve roots of the lower back and the sacrum that run down in the spinal canal below the end of the cord. They look like a horse\'s tail. Since the cord has ended, it is safe to put a needle in the sac here to take a sample of spinal fluid.' });
  const ganglia = b.part('dorsal_root_ganglia', flip, { label: 'Dorsal root ganglia', info: 'A bulge on each dorsal root, just outside the canal. It holds the cell bodies of the feeling nerves of that segment, which have one long fibre running from the skin or muscle, through the ganglion, into the cord. Shingles is a virus that sleeps in these ganglia.' });
  const nG = [];
  const cG = [];
  const gG = [];
  for (let j = 0; j < 31; j++) for (const s of [-1, 1]) {
    const y0 = cordY(j);
    const y1 = exitY(j);
    const z0 = zCanal(y0);
    const z1 = zCanal(y1);
    const r0 = cordR(y0) * 0.95;
    const pts = [[s * r0, y0, z0], [s * (r0 + 0.5), y0 * 0.6 + y1 * 0.4, z0 * 0.6 + z1 * 0.4], [s * 2.6, y1 * 0.8 + y0 * 0.2, z1], [s * 3.6, y1, z1 - 0.5]];
    const root = G.sweep(pts, 0.16, { seg: 5, radial: 4 });
    (j >= 21 ? cG : nG).push(root);
    if (j < 26) {
      gG.push(G.at(G.sphere(0.34, 6, 4), { p: [s * 3.1, y1 + 0.03, z1 - 0.4], s: [1.2, 1, 1] }));
      nG.push(G.sweep([[s * 3.6, y1, z1 - 0.5], [s * 4.9, y1 - 0.5, z1 - 0.8], [s * 6.8, y1 - 1.6, z1 - 0.7]], (t) => 0.2 - 0.07 * t, { seg: 3, radial: 4 }));
    }
  }
  b.add(nerves, G.merge(nG), b.std('#f0c840', { rough: 0.6, name: 'nerve' }));
  b.add(cauda, G.merge(cG), b.std('#f0c840', { rough: 0.6, name: 'nerve' }));
  b.add(ganglia, G.merge(gG), b.std('#c8a850', { rough: 0.5, coat: 0.3, name: 'ganglion' }));

  // Enlarged slice, facing +z, dorsal side up.
  const SX = 22;
  const SY = 30;
  const sec = b.part('cross_section', b.root, { label: 'Cross-section (enlarged)', info: 'A slice through the cord, about 10 times life size. The grey matter in the middle is shaped like a butterfly: it holds the cell bodies and the links between nerves, and its back horns take in feeling from the dorsal roots, and its front horns send orders to muscles. The white matter round it holds long fibres that run up and down between the brain and the body. The small hole in the middle is the central canal, with spinal fluid.' });
  const outer = Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2; return [Math.cos(a) * 5.4, Math.sin(a) * 4.0]; });
  const bf = [[0.5, 0.6], [1.2, 2.8], [1.6, 3.4], [2.0, 2.8], [2.2, 1.2], [3.8, 1.0], [4.0, 0.2], [3.2, -1.2], [2.4, -2.2], [1.2, -1.8], [0.5, -1.0], [0, -0.8]];
  const half = bf.map(([x, y]) => [x * 0.95, y * 0.95]);
  const bfFull = [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];
  const bfCW = bfFull.slice().reverse();
  b.add(sec, G.at(G.extrudeB(outer, 2.6, { bevel: 0.25, holes: [bfCW] }), {}), b.std('#efe6d2', { rough: 0.45, coat: 0.3, name: 'white_matter' }), { p: [SX, SY, -3] });
  b.add(sec, G.at(G.extrudeB(bfFull, 2.4, { bevel: 0.2 }), {}), b.std('#b6a8b4', { rough: 0.5, coat: 0.3, name: 'grey_matter' }), { p: [SX, SY, -3] });
  b.add(sec, G.cyl(0.32, 0.32, 2.7, 10), b.std('#6a88c0', { alpha: 0.8, rough: 0.2, name: 'central_canal' }), { p: [SX, SY + 0.05, -3], r: [Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) {
    b.add(sec, G.sweep([[SX + s * 1.6, SY + 3.4, -3], [SX + s * 3.0, SY + 5.2, -3], [SX + s * 4.6, SY + 6.1, -3]], 0.3, { seg: 8, radial: 6 }), b.std('#e8d890', { rough: 0.5, name: 'root' }));
    b.add(sec, G.sphere(0.65, 10, 8), b.std('#c8a850', { rough: 0.5, name: 'ganglion' }), { p: [SX + s * 4.8, SY + 6.2, -3], s: [1.2, 1, 1] });
    b.add(sec, G.sweep([[SX + s * 3.4, SY - 1.8, -3], [SX + s * 5.0, SY - 3.4, -3], [SX + s * 6.6, SY - 5.2, -3]], 0.3, { seg: 8, radial: 6 }), b.std('#e8d890', { rough: 0.5, name: 'root' }));
  }

  const sig = b.moving('nerve_signal', flip, { at: [0, yTop, zCanal(yTop)], label: 'Nerve signal', info: 'A pulse of electrical activity (an action potential) travelling down the cord. Nerve signals travel at up to 120 metres per second, which is why you can pull your hand off a hot plate before you feel the pain.' });
  b.add(sig.part, G.sphere(0.85, 14, 10), b.std('#ffe060', { emissive: '#ffb020', rough: 0.5, name: 'signal' }), { p: [0, yTop, zCanal(yTop)] });
  const N = 24;
  b.clip('signal', [{ node: sig.pivot, move: Array.from({ length: N + 1 }, (_, i) => { const y = yTop - (i / N) * (yTop - 20); return [(i / N) * 3, [0, y - yTop, zCanal(y) - zCanal(yTop)]]; }) }]);
}

const shell = ['part_vertebrae', 'part_discs', 'part_meninges'];
export const actions = [
  { id: 'signal', label: 'Send a signal', description: 'A bright pulse runs down the cord from the base of the brain to the lower back, the way a command to the muscles of the legs does, in a few thousandths of a second in a real person.', parts: ['part_nerve_signal', 'part_spinal_cord'], durationSec: 3, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the spine open', description: 'Cuts the vertebrae, discs and the sleeve of membranes in half from front to back, to show the cord in the canal with its nerves, and the tail of nerves below it.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'feel_and_move', label: 'Feelings in, orders out', description: 'The ganglia on the back roots glow and the cross-section lights up, to show where feeling from the skin comes in at the back and where orders to the muscles go out at the front.', parts: ['part_dorsal_root_ganglia', 'part_cross_section', 'part_spinal_nerves'], durationSec: 2.4, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_dorsal_root_ganglia' }] },
];
