// Cube made of six hinged faces, one unit is a centimetre. Unfold it into the cross-shaped net.
export const meta = { grade: '3-5', unit: 0.01, description: 'A cube with six numbered faces joined by hinges. It unfolds flat into a cross-shaped net, which shows that a cube has six square faces, twelve edges and eight corners.' };

const S = 10;
const COLORS = ['#d6453d', '#f0902b', '#f2cf2e', '#46a85a', '#3b73d1', '#7a4fb5'];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const T = 0.3;
  const bottom = b.part('bottom_face', root, { label: 'Bottom face', info: 'The face the cube stands on. It stays put while the others unfold.' });
  b.add(bottom, G.rbox(S, T, S, 0.15), b.std(COLORS[0], { rough: 0.3, coat: 0.6, name: 'face_1' }), { p: [0, T / 2, 0] });
  b.add(bottom, G.text('1', { size: 3.5, depth: 0.1, weight: 0.5 }), 'white', { p: [0, T + 0.02, 0], r: [-Math.PI / 2, 0, 0] });
  const hinge = (name, label, info, at, axis, n, color) => {
    const pv = b.group(`pivot_${name}`, root, { p: at });
    const part = b.part(name, pv, { label, info });
    return { pv, part, n, color, axis };
  };
  const front = hinge('front_face', 'Front face', 'Hinged to the bottom face along one edge.', [0, T, S / 2], 'x', 2, COLORS[1]);
  b.add(front.part, G.rbox(S, S, T, 0.15), b.std(COLORS[1], { rough: 0.3, coat: 0.6, name: 'face_2' }), { p: [0, S / 2, T / 2 - 0.0] });
  b.add(front.part, G.text('2', { size: 3.5, depth: 0.1, weight: 0.5 }), 'white', { p: [0, S / 2 - 1.2, T + 0.02] });
  const back = hinge('back_face', 'Back face', 'Opposite the front face.', [0, T, -S / 2], 'x', 5, COLORS[4]);
  b.add(back.part, G.rbox(S, S, T, 0.15), b.std(COLORS[4], { rough: 0.3, coat: 0.6, name: 'face_5' }), { p: [0, S / 2, -T / 2] });
  b.add(back.part, G.text('5', { size: 3.5, depth: 0.1, weight: 0.5 }), 'white', { p: [0, S / 2 - 1.2, -T - 0.02], r: [0, Math.PI, 0] });
  const left = hinge('left_face', 'Left face', 'A side face. The six faces form three pairs of opposites, and opposite faces add to seven.', [-S / 2, T, 0], 'z', 3, COLORS[2]);
  b.add(left.part, G.rbox(T, S, S, 0.15), b.std(COLORS[2], { rough: 0.3, coat: 0.6, name: 'face_3' }), { p: [-T / 2, S / 2, 0] });
  b.add(left.part, G.text('3', { size: 3.5, depth: 0.1, weight: 0.5 }), 'white', { p: [-T - 0.02, S / 2 - 1.2, 0], r: [0, -Math.PI / 2, 0] });
  const right = hinge('right_face', 'Right face', 'The face opposite the left one.', [S / 2, T, 0], 'z', 4, COLORS[3]);
  b.add(right.part, G.rbox(T, S, S, 0.15), b.std(COLORS[3], { rough: 0.3, coat: 0.6, name: 'face_4' }), { p: [T / 2, S / 2, 0] });
  b.add(right.part, G.text('4', { size: 3.5, depth: 0.1, weight: 0.5 }), 'white', { p: [T + 0.02, S / 2 - 1.2, 0], r: [0, Math.PI / 2, 0] });
  const topPv = b.group('pivot_top_face', front.part, { p: [0, S, 0] });
  const top = b.part('top_face', topPv, { label: 'Top face', info: 'Hinged to the front face. In the net it hangs off the end of the column of four faces.' });
  b.add(top, G.rbox(S, T, S, 0.15), b.std(COLORS[5], { rough: 0.3, coat: 0.6, name: 'face_6' }), { p: [0, T / 2, -S / 2 + T / 2] });
  b.add(top, G.text('6', { size: 3.5, depth: 0.1, weight: 0.5 }), 'white', { p: [0, T + 0.02, -S / 2], r: [-Math.PI / 2, 0, 0] });
  b.clip('unfold', [
    { node: front.pv, rotate: [[0, [0, 0, 0]], [1.2, [Math.PI / 2, 0, 0]]] },
    { node: back.pv, rotate: [[0, [0, 0, 0]], [1.2, [-Math.PI / 2, 0, 0]]] },
    { node: left.pv, rotate: [[0, [0, 0, 0]], [1.2, [0, 0, Math.PI / 2]]] },
    { node: right.pv, rotate: [[0, [0, 0, 0]], [1.2, [0, 0, -Math.PI / 2]]] },
    { node: topPv, rotate: [[0, [0, 0, 0]], [0.6, [0, 0, 0]], [1.8, [Math.PI / 2, 0, 0]]] },
  ]);
}

export const actions = [{ id: 'unfold', label: 'Unfold the net', description: 'The four side faces fall flat and the top follows, leaving a cross of six squares.', parts: ['part_front_face', 'part_back_face', 'part_left_face', 'part_right_face', 'part_top_face'], durationSec: 1.8, loop: false, reversible: true }];
