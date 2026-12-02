// Triangular prism, one unit is a centimetre: three rectangles and two triangles.
export const meta = { grade: '6-8', unit: 0.01, description: 'A prism with an equilateral triangle at each end and three rectangles between them. Unfold it into a net of five shapes, and see that a prism keeps the same cross-section all along.' };

const A = 8;
const L = 12;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const T = 0.3;
  const bottom = b.part('bottom_face', root, { label: 'Bottom rectangle', info: 'A rectangle 12 by 8 centimetres. The prism rests on it, and it stays put when the net unfolds.' });
  b.add(bottom, G.rbox(A, T, L, 0.12), b.std('#3b73d1', { rough: 0.3, coat: 0.6, name: 'bottom' }), { p: [0, T / 2, 0] });
  const hgt = (A * Math.sqrt(3)) / 2;
  const fold = Math.PI - Math.PI / 3;
  const side = (id, label, sgn, color) => {
    const pv = b.group(`pivot_${id}`, root, { p: [sgn * A / 2, T, 0] });
    const part = b.part(id, pv, { label, info: 'A slanted rectangle. Its long edges are the length of the prism.' });
    b.add(part, G.at(G.rbox(A, T, L, 0.12), { r: [0, 0, -sgn * (Math.PI / 3 + 0)], p: [-sgn * (A / 2) * Math.cos(Math.PI / 3) * 1, (A / 2) * Math.sin(Math.PI / 3), 0] }), b.std(color, { rough: 0.3, coat: 0.6, name: id }));
    return pv;
  };
  const left = side('side_left', 'Left rectangle', -1, '#d6453d');
  const right = side('side_right', 'Right rectangle', 1, '#f2cf2e');
  const end = (id, label, z, color) => {
    const pv = b.group(`pivot_${id}`, root, { p: [0, T, z * L / 2] });
    const part = b.part(id, pv, { label, info: 'An equilateral triangle, the cross-section of the prism.' });
    b.add(part, G.at(G.extrudeB([[-A / 2, 0], [A / 2, 0], [0, hgt]], T, { bevel: 0.08 }), { p: [0, 0, z * T / 2] }), b.std(color, { rough: 0.3, coat: 0.6, name: id }));
    return pv;
  };
  const front = end('end_front', 'Front triangle', 1, '#46a85a');
  const back = end('end_back', 'Back triangle', -1, '#7a4fb5');
  b.clip('unfold', [
    { node: left, rotate: [[0, [0, 0, 0]], [1.4, [0, 0, fold]]] },
    { node: right, rotate: [[0, [0, 0, 0]], [1.4, [0, 0, -fold]]] },
    { node: front, rotate: [[0, [0, 0, 0]], [0.5, [0, 0, 0]], [1.6, [Math.PI / 2, 0, 0]]] },
    { node: back, rotate: [[0, [0, 0, 0]], [0.5, [0, 0, 0]], [1.6, [-Math.PI / 2, 0, 0]]] },
  ]);
}

export const actions = [{ id: 'unfold', label: 'Unfold the net', description: 'The two slanted rectangles fall outward and the two triangles fold down, leaving five flat shapes.', parts: ['part_side_left', 'part_side_right', 'part_end_front', 'part_end_back'], durationSec: 1.6, loop: false, reversible: true }];
