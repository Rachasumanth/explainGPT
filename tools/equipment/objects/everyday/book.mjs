import { mixc } from '../../animalkit.mjs';

// A hardback book lying closed, one unit is a centimetre: 14 by 20 cm and 3 cm thick. The pages are a stack of 12 slabs, a real book of
// this size has 300 pages. Four leaves lie on top so that pages can be turned.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A hardback book with a blue cover and a gold title, a spine, a block of pages with a red bookmark, and loose leaves with printed lines on top. Open the cover, or open it and turn some pages.',
};

const TOP = 2.75;

export async function build(b) {
  const { G } = b;
  const cover = b.std('#2f5aa0', { rough: 0.75, name: 'cloth' });
  const back = b.part('back_cover', b.root, { label: 'Back cover', info: 'The back board, a stiff piece of card covered in cloth. The two boards are what make the book a hardback. They protect the pages and let the book stand on a shelf.' });
  b.add(back, G.rbox(14.4, 0.35, 20.4, 0.1), cover, { p: [0, 0.175, 0] });
  const sp = b.part('spine', b.root, { label: 'Spine', info: 'The back of the book that shows when it stands on a shelf. The title and the author are printed on it. Inside, the pages are sewn in groups called signatures and glued to the spine.' });
  b.add(sp, G.rbox(0.45, 3.1, 20.4, 0.15), cover, { p: [-7.1, 1.55, 0] });
  b.add(sp, G.box(0.06, 2.4, 0.5), b.std('#e2b53c', { rough: 0.5, name: 'gold' }), { p: [-7.35, 1.55, 6] });
  const pages = b.part('pages', b.root, { label: 'Pages', info: 'The block of paper, which is made of wood fibres pressed flat, so it is mostly cellulose. Each sheet printed on both sides makes two pages. Sewn and glued at the spine, the edges are cut straight and show a fine layered edge.' });
  const slabs = Array.from({ length: 12 }, (_, i) => { const g = G.box(13.4, 0.2, 19.6).translate(0, 0.35 + 0.1 + i * 0.2, 0); G.paint(g, () => mixc([0.97, 0.94, 0.86], [0.9, 0.86, 0.76], (i % 2) * 0.8)); return g; });
  b.add(pages, G.merge(slabs), b.std('#ffffff', { rough: 0.9, name: 'paper' }), { p: [0.2, 0, 0] });
  const rb = b.part('bookmark', b.root, { label: 'Bookmark ribbon', info: 'A silk ribbon sewn into the spine, which lies between the pages and hangs out at the bottom. It marks where you stopped reading.' });
  b.add(rb, G.box(0.6, 0.05, 5.5), b.std('#c8302a', { rough: 0.6, name: 'ribbon' }), { p: [2, 1.8, 12.4] });

  const fc = b.moving('front_cover', b.root, { at: [-7, TOP + 0.175, 0], label: 'Front cover', info: 'The front board, with the title. It is joined to the spine by a hinge of cloth and swings open and shut. The title is stamped with a hot die, here in gold.' });
  b.add(fc.part, G.rbox(14.4, 0.35, 20.4, 0.1), cover, { p: [0.0, TOP + 0.175, 0] });
  b.add(fc.part, G.text('SCIENCE', { size: 1.8, depth: 0.1, weight: 0.3 }).rotateX(-Math.PI / 2), b.std('#e2b53c', { rough: 0.5, name: 'gold' }), { p: [0.2, TOP + 0.4, 5] });
  b.add(fc.part, G.torus(2.1, 0.12, 6, 28), b.std('#e2b53c', { rough: 0.5, name: 'gold' }), { p: [0.2, TOP + 0.38, -2.6], r: [-Math.PI / 2, 0, 0] });
  b.add(fc.part, G.sphere(0.35, 8, 6), b.std('#e2b53c', { rough: 0.5, name: 'gold' }), { p: [0.2, TOP + 0.4, -2.6] });

  const leaves = [];
  for (let k = 0; k < 4; k++) {
    const y = 2.55 + k * 0.045;
    const lf = b.moving(`leaf_${k + 1}`, b.root, { at: [-6.6, y, 0], label: `Page ${k + 1}`, info: 'A leaf, one sheet printed on both sides, so turning it shows two pages. Text is printed in neat lines with margins round it.' });
    b.add(lf.part, G.box(13.2, 0.04, 19.4), b.std('#f8f3e6', { rough: 0.9, double: true, name: 'leaf' }), { p: [0.1, y, 0] });
    b.add(lf.part, G.merge(Array.from({ length: 14 }, (_, i) => G.box(10, 0.015, 0.12).translate(0.3, y + 0.025, -8 + i * 1.2))), b.std('#5a5f68', { rough: 0.8, name: 'print' }));
    leaves.push(lf.pivot);
  }
  const open = (t0, a) => [[0, [0, 0, 0]], [t0, [0, 0, 0]], [t0 + 1.4, [0, 0, a]]];
  b.clip('open_cover', [{ node: fc.pivot, rotate: [[0, [0, 0, 0]], [1.6, [0, 0, 2.9]]] }]);
  b.clip('read', [{ node: fc.pivot, rotate: open(0, 2.9) }, ...leaves.map((n, k) => ({ node: n, rotate: open(1.6 + k * 0.7, 3.05 - k * 0.04) }))]);
}

export const actions = [
  { id: 'open_cover', label: 'Open the cover', description: 'The front cover swings open on its hinge at the spine until it lies flat beside the book, and shows the first page.', parts: ['part_front_cover'], durationSec: 1.6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'read', label: 'Open and turn the pages', description: 'The cover opens and then four pages turn over one after the other, each swinging on its edge at the spine, as when you read.', parts: ['part_front_cover', 'part_leaf_1', 'part_leaf_2', 'part_leaf_3', 'part_leaf_4'], durationSec: 5, loop: false, reversible: true, params: { clipLoop: false } },
];
