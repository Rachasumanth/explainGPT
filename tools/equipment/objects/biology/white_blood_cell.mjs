import { rng } from '../../kit.mjs';

// A neutrophil, the commonest white blood cell, at true size, one unit is a micrometre: 12 micrometres across, about 1.5
// times the width of a red cell. It is shown eating a bacterium, drawn at true size too (a rod 2 micrometres long). The number
// of granules is cut from several hundred to 120.
export const meta = {
  grade: '9-12',
  unit: 1e-6,
  description: 'A neutrophil white blood cell at true size: a ruffled membrane, a nucleus in three lobes, granules full of germ-killing enzymes, and a bacterium it is catching. Watch it reach out, swallow the germ into a bubble, and cut it open to see inside.',
};

const CY = 9;
const C = [0, CY, 0];

export async function build(b) {
  const { G } = b;
  const rand = rng('wbc');
  const st = b.part('stand', b.root, { label: 'Stand', info: 'A base and a post that hold the cell. In the body the cell crawls through the walls of blood vessels and moves through tissue.', fixed: true });
  b.add(st, G.rcyl(14, 0.6, 0.2, 40), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 0.3, 0] });
  b.add(st, G.cyl(0.2, 0.25, CY - 5.8, 10), 'steel', { p: [0, 0.6 + (CY - 5.8 - 0.6) / 2, 0] });

  const mem = b.part('cell_membrane', b.root, { label: 'Cell membrane', info: 'The thin, ruffled skin of the cell. It has receptors that recognise the chemical signals given off by bacteria and by damaged tissue, and it folds out to make pseudopods, arms that pull the cell along and grab germs. The ruffles are spare skin, for stretching.' });
  const g = G.blob(6, { seed: 12, amp: 0.035, freq: 4.0, ws: 36, hs: 26 });
  b.add(mem, g, b.std('#d6c8e4', { alpha: 0.36, rough: 0.25, coat: 0.5, double: true, name: 'wbc_membrane' }), { p: C });

  const cy = b.part('cytoplasm', b.root, { label: 'Cytoplasm', info: 'The watery gel inside the cell, with a skeleton of protein fibres that lets it crawl. A neutrophil can crawl at about 20 micrometres a minute, towards a chemical trail left by bacteria.' });
  b.add(cy, G.blob(5.7, { seed: 3, amp: 0.02, ws: 28, hs: 20 }), b.std('#efe0f0', { alpha: 0.22, rough: 0.4, double: true, name: 'cytoplasm' }), { p: C });

  const nu = b.part('nucleus', b.root, { label: 'Lobed nucleus', info: 'The nucleus holds the cell\'s DNA, and in a neutrophil it is cut into three to five lobes joined by thin threads. The folded shape lets the cell squeeze through very small gaps between other cells to get to a wound. Other white blood cells have a round nucleus.' });
  for (const [x, y, z, r] of [[-1.7, 0.9, 0.2, 1.7], [0.0, -0.5, 0.3, 1.8], [1.9, 0.7, -0.1, 1.6]]) b.add(nu, G.blob(r, { seed: Math.round(x * 9) + 40, amp: 0.15, freq: 2, ws: 18, hs: 12, squash: [1, 0.9, 1] }), b.std('#5a3aa0', { rough: 0.5, coat: 0.3, name: 'nucleus' }), { p: [C[0] + x, C[1] + y, C[2] + z] });
  b.add(nu, G.merge([G.tube([[-1.7, 0.9, 0.2], [-0.9, 0.2, 0.3], [0, -0.5, 0.3]], 0.2, 8, 6), G.tube([[0, -0.5, 0.3], [1.0, 0.1, 0.1], [1.9, 0.7, -0.1]], 0.2, 8, 6)].map((t) => t.translate(C[0], C[1], C[2]))), b.std('#5a3aa0', { rough: 0.5, name: 'nucleus' }));

  const gr = b.part('granules', b.root, { label: 'Granules', info: 'Small bags of chemicals that are dumped on germs: enzymes such as lysozyme that cut up bacteria walls, and defensins, that punch holes in them. Neutrophils are "granulocytes". The pink-stained granules are the reason these cells look pale under the microscope.' });
  const gs = [];
  for (let i = 0; i < 120; i++) { const a = rand() * 6.283; const u = rand() * 2 - 1; const s = Math.sqrt(1 - u * u); const r = Math.cbrt(rand()) * 5.1; gs.push(G.at(G.sphere(0.2, 6, 4), { p: [C[0] + Math.cos(a) * s * r, C[1] + u * r, C[2] + Math.sin(a) * s * r] })); }
  b.add(gr, G.merge(gs), b.std('#e08ac0', { rough: 0.5, coat: 0.25, name: 'granule' }));

  const mt = b.part('mitochondria', b.root, { label: 'Mitochondria', info: 'A few small power plants. Neutrophils get most of their energy from sugar without oxygen, so they have fewer than most cells. They work in the swollen, low-oxygen tissue where a wound is.' });
  b.add(mt, G.merge([[-3.4, -2.2, 1.6], [3.2, -2.6, 0.2], [-0.6, 3.4, 2.2], [0.8, 2.6, -3.2]].map(([x, y, z]) => G.at(G.blob(0.6, { seed: 5, amp: 0.1, ws: 10, hs: 8, squash: [1.6, 0.8, 0.8] }), { p: [C[0] + x, C[1] + y, C[2] + z], r: [0.3, 0.2, 0.5] }))), b.std('#e08a40', { rough: 0.45, coat: 0.3, name: 'mito' }));

  // The pseudopod, a lobe of the cell that reaches towards the bacterium on +x.
  const pp = b.moving('pseudopod', b.root, { at: [C[0] + 5, C[1] - 1, C[2] + 1], label: 'Pseudopod', info: 'An arm of cytoplasm that the cell pushes out by building up fibres of actin inside it. It grows towards the germ, wraps round it and meets itself on the far side, a process called phagocytosis, which means eating by a cell.' });
  b.add(pp.part, G.blob(2.5, { seed: 17, amp: 0.05, ws: 14, hs: 10, squash: [1.7, 0.8, 1.0] }), b.std('#d6c8e4', { alpha: 0.4, rough: 0.25, coat: 0.5, double: true, name: 'wbc_membrane' }), { p: [C[0] + 6.5, C[1] - 1, C[2] + 1] });

  // The bacterium and the bubble that forms round it.
  const bact = b.moving('bacterium', b.root, { at: [C[0] + 11, C[1] - 1, C[2] + 1], label: 'Bacterium', info: 'A rod-shaped bacterium, 2 micrometres long at true size, of the kind that infects wounds. Its cell wall carries markers (and, here, antibodies from the blood) that tell the neutrophil it is a germ. Neutrophils kill millions of them each hour.' });
  b.add(bact.part, G.merge([G.cyl(0.55, 0.55, 1.5, 12).rotateZ(Math.PI / 2), G.sphere(0.55, 10, 8).translate(0.75, 0, 0), G.sphere(0.55, 10, 8).translate(-0.75, 0, 0)]), b.std('#7ab048', { rough: 0.5, coat: 0.25, name: 'bacterium' }), { p: [C[0] + 11, C[1] - 1, C[2] + 1] });
  const flag = [G.tube([[-1.3, 0, 0], [-2.2, 0.4, 0.2], [-3.0, -0.2, 0.2], [-3.8, 0.3, 0]], 0.07, 12, 4)];
  b.add(bact.part, G.merge(flag), b.std('#7ab048', { rough: 0.5, name: 'flagellum' }), { p: [C[0] + 11, C[1] - 1, C[2] + 1] });
  const ph = b.moving('phagosome', b.root, { at: [C[0] + 3.2, C[1] - 1, C[2] + 1], label: 'Phagosome', info: 'The bubble of membrane that closes round the swallowed germ. Granules join it and pour in their enzymes, and a burst of oxygen chemicals (which are the same as bleach) is made, that kill the bacterium in minutes. The pieces are then thrown out of the cell.' });
  b.add(ph.part, G.sphere(1.5, 16, 12), b.std('#c8e0f4', { alpha: 0.4, rough: 0.2, coat: 0.5, double: true, name: 'vacuole' }), { p: [C[0] + 3.2, C[1] - 1, C[2] + 1], s: [1.4, 1, 1] });
  b.place(ph.pivot, { p: [C[0] + 3.2, C[1] - 1, C[2] + 1], s: 0.001 });

  b.clip('engulf', [
    { node: bact.pivot, move: [[0, [0, 0, 0]], [1.5, [-3.5, 0, 0]], [3, [-7.0, 0, 0]], [4.5, [-7.6, 0, 0]], [6, [-7.6, 0, 0]]] },
    { node: pp.pivot, scale: [[0, [1, 1, 1]], [1.5, [1.6, 1.2, 1.2]], [3, [1.2, 1, 1]], [4.5, [0.8, 0.8, 0.8]], [6, [1, 1, 1]]] },
    { node: ph.pivot, scale: [[0, [0.001, 0.001, 0.001]], [3, [0.001, 0.001, 0.001]], [4.2, [1, 1, 1]], [6, [1, 1, 1]]] },
  ]);
  b.clip('crawl', [{ node: pp.pivot, scale: [[0, [1, 1, 1]], [1, [1.8, 1.3, 1.3]], [2, [1, 1, 1]], [3, [1.8, 1.3, 1.3]], [4, [1, 1, 1]]] }]);
}

const shell = ['part_cell_membrane', 'part_cytoplasm', 'part_pseudopod'];
export const actions = [
  { id: 'engulf', label: 'Swallow the bacterium', description: 'The bacterium is drawn to the cell, an arm of cytoplasm folds over it, and it ends up in a bubble inside. This is phagocytosis, how neutrophils and macrophages kill germs.', parts: ['part_bacterium', 'part_pseudopod', 'part_phagosome'], durationSec: 6, loop: false, reversible: true },
  { id: 'crawl', label: 'Reach out', description: 'The cell pushes out an arm, the pseudopod, towards a chemical signal, as it does when it crawls through tissue to a wound.', parts: ['part_pseudopod', 'part_cell_membrane'], durationSec: 4, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the cell open', description: 'Cuts the membrane and the cytoplasm in half to show the lobed nucleus, the granules and the mitochondria inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
