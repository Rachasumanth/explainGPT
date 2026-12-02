// Six-sided die with pips, metres.
export const meta = { grade: '3-5', description: 'A red six-sided die with white pips, opposite faces adding to seven. Roll it to see it tumble and settle.' };

const FACES = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const S = 0.016;
  const spin = b.group('pivot_die', root, { p: [0, S + 0.0012, 0] });
  const dieBody = b.part('cube', spin, { label: 'Cube', info: 'A red plastic cube with rounded corners so it rolls fairly. Each face is equally likely, one chance in six.' });
  b.add(dieBody, G.rbox(S * 2, S * 2, S * 2, 0.003), b.std('#d6232b', { rough: 0.3, coat: 0.8, name: 'die' }));
  const faceDir = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] };
  const pipsLow = b.part('pips_1_to_3', spin, { label: 'Pips on 1, 2 and 3', info: 'The faces with one, two and three pips.' });
  const pipsHigh = b.part('pips_4_to_6', spin, { label: 'Pips on 4, 5 and 6', info: 'The faces with four, five and six pips. Each face and its opposite add up to seven.' });
  for (const [n, d] of Object.entries(faceDir)) {
    const part = Number(n) <= 3 ? pipsLow : pipsHigh;
    const geos = [];
    for (const [u, v] of FACES[n]) {
      const t1 = d[0] ? [0, 1, 0] : [1, 0, 0];
      const t2 = d[2] ? [0, 1, 0] : d[1] ? [0, 0, 1] : [0, 0, 1];
      const p = [d[0] * S + t1[0] * u * S * 0.5 + t2[0] * v * S * 0.5, d[1] * S + t1[1] * u * S * 0.5 + t2[1] * v * S * 0.5, d[2] * S + t1[2] * u * S * 0.5 + t2[2] * v * S * 0.5];
      geos.push(G.at(G.sphere(S * 0.16, 10, 8), { p, s: [d[0] ? 0.4 : 1, d[1] ? 0.4 : 1, d[2] ? 0.4 : 1] }));
    }
    b.add(part, G.merge(geos), 'white');
  }
  b.clip('roll', [{ node: spin, move: [[0, [0, 0, 0]], [0.3, [0.02, 0.05, 0]], [0.6, [0.05, 0, 0]], [0.8, [0.065, 0.015, 0]], [1.0, [0.08, 0, 0]], [1.4, [0.08, 0, 0]]], rotate: [[0, [0, 0, 0]], [0.3, [3.2, 1.5, 0]], [0.6, [6.4, 3, 2]], [1.0, [9.0, 4.6, 3.1]], [1.4, [10.1, 4.7, 3.1]]] }]);
}

export const actions = [{ id: 'roll', label: 'Roll', description: 'The die tumbles across the table, bounces once and settles.', parts: ['part_cube', 'part_pips_1_to_3', 'part_pips_4_to_6'], durationSec: 1.4, loop: false, reversible: true }];
