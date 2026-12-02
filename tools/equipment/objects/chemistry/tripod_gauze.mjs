// Tripod with a wire gauze, metres.
export const meta = { grade: '6-8', description: 'A steel tripod with a wire gauze on top, the stand that holds a beaker over a Bunsen burner. The gauze spreads the heat so the glass does not crack. Light the burner to see the flame sit under it.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const tri = b.part('tripod', root, { label: 'Tripod', info: 'A ring on three legs, about 20 centimetres high, so a burner fits underneath.' });
  b.add(tri, G.at(G.torus(0.065, 0.004, 8, 40), { r: [Math.PI / 2, 0, 0] }), 'steel', { p: [0, 0.2, 0] });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const x0 = Math.cos(a) * 0.065;
    const z0 = Math.sin(a) * 0.065;
    const x1 = Math.cos(a) * 0.09;
    const z1 = Math.sin(a) * 0.09;
    b.add(tri, G.sweep([[x0, 0.2, z0], [x1 * 0.95, 0.1, z1 * 0.95], [x1, 0.004, z1]], 0.0035, { seg: 6, radial: 6 }), 'steel');
    b.add(tri, G.sphere(0.006, 8, 6), 'rubber', { p: [x1, 0.004, z1] });
  }
  const gauze = b.part('gauze', root, { label: 'Wire gauze', info: 'A square of iron mesh. It spreads the flame over a wide area, so glass on top heats evenly and does not crack where the flame touches.' });
  const wires = [];
  for (let i = -8; i <= 8; i++) wires.push(G.at(G.box(0.0012, 0.0012, 0.15), { p: [i * 0.0093, 0.2065, 0] }), G.at(G.box(0.15, 0.0012, 0.0012), { p: [0, 0.2065, i * 0.0093] }));
  b.add(gauze, G.merge(wires), b.std('#6a6d72', { rough: 0.6, metal: 0.8, name: 'wire' }));
  b.add(gauze, G.rcyl(0.04, 0.0028, 0.0008, 28), b.std('#f2efe4', { rough: 0.9, name: 'ceramic' }), { p: [0, 0.2082, 0] });
  const fp = b.group('pivot_flame', root, { p: [0, 0.03, 0], s: 0.001 });
  const flame = b.part('flame', fp, { label: 'Flame', info: 'A Bunsen flame under the tripod. The tip of the blue cone is the hottest place, and the gauze sits just above it.' });
  b.add(flame, G.profile([[0, 0], [0.011, 0], [0.012, 0.012], [0.008, 0.06], [0.0, 0.14]], { seg: 20, smooth: 3 }), b.std('#5aa0ff', { emissive: '#3a78ff', alpha: 0.75, rough: 1, double: true, name: 'blue_flame' }));
  b.add(flame, G.cyl(0.012, 0.014, 0.03, 16), 'brass', { p: [0, -0.015, 0] });
  b.clip('light', [{ node: fp, scale: [[0, [0.001, 0.001, 0.001]], [0.4, [1.2, 0.6, 1.2]], [1, [1, 1, 1]]] }]);
}

export const actions = [{ id: 'light', label: 'Light the burner', description: 'A blue flame appears under the tripod and heats the underside of the gauze.', parts: ['part_flame', 'part_gauze'], durationSec: 1, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'flame_flicker', part: 'part_flame', params: { scale: 0.16 } }] }];
