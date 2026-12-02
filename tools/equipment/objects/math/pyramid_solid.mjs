// Square pyramid made of a base and four triangular faces on hinges, one unit is a centimetre.
export const meta = { grade: '6-8', unit: 0.01, description: 'A square pyramid with a square base and four triangular faces that fold down into a flat net. It has five faces, eight edges and five corners.' };

const S = 10;
const H = 10;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const T = 0.3;
  const base = b.part('base', root, { label: 'Square base', info: 'The one square face. The four triangles all meet at the apex above its centre.' });
  b.add(base, G.rbox(S, T, S, 0.15), b.std('#7a4fb5', { rough: 0.3, coat: 0.6, name: 'base' }), { p: [0, T / 2, 0] });
  const slant = Math.hypot(H, S / 2);
  const tilt = -Math.atan2(S / 2, H);
  const fold = Math.PI - Math.atan2(H, S / 2);
  const faces = ['#d6453d', '#f0902b', '#f2cf2e', '#46a85a'].map((c, i) => {
    const pv = b.group(`pivot_face_${i + 1}`, root, { p: [0, T, 0], r: [0, (i * Math.PI) / 2, 0] });
    const hinge = b.group('', pv, { p: [0, 0, S / 2] });
    const part = b.part(`face_${i + 1}`, hinge, { label: `Face ${i + 1}`, info: 'A triangle. Its base is one edge of the square and its tip is the apex.' });
    const tri = G.at(G.extrudeB([[-S / 2, 0], [S / 2, 0], [0, slant]], 0.3, { bevel: 0.08 }), { r: [tilt, 0, 0] });
    b.add(part, tri, b.std(c, { rough: 0.3, coat: 0.6, name: `face_${i + 1}` }));
    return hinge;
  });
  b.clip('unfold', faces.map((hg, i) => ({ node: hg, rotate: [[0, [0, 0, 0]], [0.3 + i * 0.15, [0, 0, 0]], [1.4 + i * 0.15, [fold, 0, 0]]] })));
}

export const actions = [{ id: 'unfold', label: 'Unfold the net', description: 'The four triangles fold down one after another until the pyramid is a flat star of five shapes.', parts: ['part_face_1', 'part_face_2', 'part_face_3', 'part_face_4', 'part_base'], durationSec: 2, loop: false, reversible: true }];
