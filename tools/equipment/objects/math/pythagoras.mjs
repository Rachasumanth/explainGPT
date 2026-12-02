// 3-4-5 right triangle with a square on every side, one unit is a centimetre.
export const meta = { grade: '6-8', unit: 0.01, description: 'A right triangle with sides 3, 4 and 5 and a square on each side. The two small squares hold 9 and 16 unit squares, which together make the 25 of the big one.' };

const T = 0.6;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const k = 2.2;
  const a = 3 * k;
  const bb = 4 * k;
  const c = 5 * k;
  const tri = b.part('triangle', root, { label: 'Right triangle', info: 'A triangle with a square corner. The side across from the square corner, the hypotenuse, is the longest.' });
  b.add(tri, G.at(G.extrudeB([[0, 0], [bb, 0], [0, a]], T, { bevel: 0.1 }), { r: [Math.PI / 2, 0, 0], p: [0, T / 2, 0] }), b.std('#f2cf2e', { rough: 0.3, coat: 0.6, name: 'triangle' }));
  const grid = (w, h) => {
    const g = [];
    for (let i = 1; i < w; i++) g.push(G.at(G.box(0.05, 0.04, h * k), { p: [i * k - (w * k) / 2, 0, 0] }));
    for (let j = 1; j < h; j++) g.push(G.at(G.box(w * k, 0.04, 0.05), { p: [0, 0, j * k - (h * k) / 2] }));
    return G.merge(g);
  };
  const square = (id, label, info, side, color, p, rot) => {
    const pv = b.moving(id, root, { at: p, label, info });
    b.add(pv.part, G.rbox(side * k / 1.0, T, side * k / 1.0, 0.1), b.std(color, { rough: 0.3, coat: 0.6, name: id }), { p, r: rot });
    b.add(pv.part, G.at(grid(side, side), { r: rot }), 'white', { p: [p[0], p[1] + T / 2 + 0.03, p[2]] });
    return pv;
  };
  // Triangle lies in the XZ plane with the right angle at the origin, legs along +x (4) and +z (3).
  const sq4 = square('square_4', 'Square on the 4 side', 'Sixteen unit squares: 4 times 4.', 4, '#3b73d1', [bb / 2, T / 2, -bb * k / (2 * k) * 1.0], [0, 0, 0]);
  const sq3 = square('square_3', 'Square on the 3 side', 'Nine unit squares: 3 times 3.', 3, '#d6453d', [-a / 2, T / 2, a / 2], [0, 0, 0]);
  // The square on the long side stands out from the middle of it, turned to follow the slope.
  const hyp = [bb / 2 + (a / c) * (c / 2), T / 2, a / 2 + (bb / c) * (c / 2)];
  const sq5 = square('square_5', 'Square on the long side', 'Twenty-five unit squares: 5 times 5. It holds exactly the nine and the sixteen of the other two squares.', 5, '#46a85a', hyp, [0, Math.atan2(-a, -bb), 0]);
  const label = b.part('formula', root, { label: 'Formula', info: 'a squared plus b squared equals c squared.' });
  b.add(label, G.text('3x3 + 4x4 = 5x5', { size: 1.6, depth: 0.1, weight: 0.22 }), 'white', { p: [0, 0.35, 2 * a], r: [-Math.PI / 2, 0, 0] });
  b.clip('slide_out', [{ node: sq4.pivot, move: [[0, [0, 0, 0]], [1.2, [0, 0, -3]]] }, { node: sq3.pivot, move: [[0, [0, 0, 0]], [1.2, [-3, 0, 0]]] }, { node: sq5.pivot, move: [[0, [0, 0, 0]], [1.2, [3, 0, 3]]] }]);
}

export const actions = [{ id: 'slide_out', label: 'Slide the squares apart', description: 'The three squares slide away from the triangle so each can be counted in unit squares.', parts: ['part_square_3', 'part_square_4', 'part_square_5'], durationSec: 1.2, loop: false, reversible: true }];
