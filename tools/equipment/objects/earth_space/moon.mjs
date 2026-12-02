import * as THREE from 'three';
import { noise3 } from '../../kit.mjs';

// Moon on a stand, metres at 1:10,000,000 scale (0.35 m wide).
export const meta = { grade: '3-5', description: 'A model Moon with grey highlands, dark plains and craters. Spin it to see that the same side faces us, and find the largest craters.' };

export async function build(b) {
  const { G } = b;
  const nz = noise3(77);
  const root = b.root;
  const R = 0.12;
  const stand = b.part('stand', root, { label: 'Stand', info: 'A base and a ring that hold the Moon.', fixed: true });
  b.add(stand, G.rcyl(0.08, 0.012, 0.003, 36), 'iron', { p: [0, 0.006, 0] });
  b.add(stand, G.cyl(0.006, 0.006, 0.09, 10), 'steel', { p: [0, 0.057, 0] });
  const spin = b.group('pivot_moon', root, { p: [0, R + 0.1, 0] });
  const surface = b.part('surface', spin, { label: 'Surface', info: 'Grey rock covered in dust. With no air or water to wear it away, craters stay for billions of years.' });
  const g = G.blob(R, { seed: 9, amp: 0.012, freq: 3, ws: 64, hs: 44 });
  G.paint(g, (x, y, z) => { const n = nz(x * 9, y * 9, z * 9); return [0.46 + n * 0.1, 0.45 + n * 0.1, 0.44 + n * 0.1]; });
  b.add(surface, g, b.std('#ffffff', { rough: 0.95, name: 'moon' }));
  const maria = b.part('maria', spin, { label: 'Dark plains', info: 'Smooth dark areas called maria, Latin for seas. They are old lava flows that filled big craters.' });
  // Each dark plain is a cap of a slightly larger sphere, turned to face its direction
  for (const [dx, dy, dz, ang] of [[0.0, 0.2, 1, 0.5], [0.4, 0.0, 0.9, 0.38], [-0.4, 0.5, 0.8, 0.34], [0.7, 0.4, 0.6, 0.26]]) {
    const n = Math.hypot(dx, dy, dz);
    const v = [dx / n, dy / n, dz / n];
    const cap = new THREE.SphereGeometry(R * 1.002, 40, 14, 0, Math.PI * 2, 0, ang);
    b.add(maria, cap, b.std('#4a4a4c', { rough: 1, name: 'mare' }), { r: [Math.atan2(v[2], v[1]), 0, -Math.asin(v[0])] });
  }
  const craters = b.part('craters', spin, { label: 'Craters', info: 'Bowls made by rocks that hit the Moon. The biggest are hundreds of kilometres across.' });
  const rings = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996;
    const y = 1 - (i + 0.5) / 13;
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    const n = [Math.cos(a) * rr, y, Math.sin(a) * rr];
    const size = 0.007 + ((i * 7) % 5) * 0.0035;
    rings.push(G.at(G.at(G.torus(size, size * 0.18, 5, 16), { r: [Math.PI / 2, 0, 0] }), { p: [n[0] * R * 0.997, n[1] * R * 0.997, n[2] * R * 0.997], r: [Math.atan2(n[2], n[1]), 0, -Math.asin(n[0])] }));
  }
  b.add(craters, G.merge(rings), b.std('#d9d9d4', { rough: 0.9, name: 'crater_rim' }));
  b.clip('turn', [{ node: spin, rotate: [[0, [0, 0, 0]], [4, [0, Math.PI / 2, 0]], [8, [0, Math.PI, 0]], [12, [0, Math.PI * 1.5, 0]], [16, [0, Math.PI * 2, 0]]] }]);
}

export const actions = [{ id: 'turn', label: 'Turn', description: 'The Moon turns once on its axis in the time it takes to go once round the Earth, so we always see the same face.', parts: ['part_surface', 'part_maria', 'part_craters'], durationSec: 2, loop: true, reversible: true }];
