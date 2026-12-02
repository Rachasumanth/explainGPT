import { bar, ringOf, rod, spin } from '../../mech.mjs';

// Ferris wheel, metres. The wheel turns about Z, each gondola hangs from its own pivot and counter-rotates, so the
// riders stay upright all the way round.
export const meta = {
  grade: '3-5',
  description: 'A Ferris wheel with sixteen gondolas: two steel rims braced with spokes and cables, a hub on a big axle, two A-frame towers, and a boarding platform. Each gondola hangs from its own pin, so it stays upright while the wheel turns.',
};

const R = 14;
const HUB = 17;
const N = 16;
const T = 24;
const alongZ = { r: [Math.PI / 2, 0, 0] };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const blue = b.std('#2a63b8', { rough: 0.4, coat: 0.7, name: 'frame_blue' });

  const towers = b.part('towers', root, { label: 'Support towers', info: 'Two A-shaped steel towers, one on each side. They hold the axle at 17 metres and carry the weight of the wheel and the riders.', fixed: true });
  for (const z of [-4.2, 4.2]) {
    for (const x of [-8, 8]) b.add(towers, rod([x, 0.3, z * 1.3], [0, HUB, z], 0.35, 10), blue);
    b.add(towers, G.rbox(16.4, 0.4, 0.6, 0.1), 'iron', { p: [0, 0.3, z * 1.3] });
    b.add(towers, rod([-4.4, 8, z * 1.15], [4.4, 8, z * 1.15], 0.18, 8), blue);
    b.add(towers, G.at(G.rcyl(1.0, 1.0, 0.15, 18), alongZ), 'steel', { p: [0, HUB, z + (z > 0 ? 0.4 : -0.4)] });
  }
  b.add(towers, rod([0, HUB, -4.2], [0, HUB, 4.2], 0.4, 10), 'iron');
  const plat = b.part('platform', root, { label: 'Boarding platform', info: 'Riders step onto a gondola here at the bottom of the turn. The wheel slows or stops to let them on and off.', fixed: true });
  b.add(plat, G.rbox(34, 0.4, 14, 0.2), b.std('#a89f8c', { rough: 0.95, name: 'deck' }), { p: [0, 0.2, 0] });
  b.add(plat, G.rbox(6, 0.9, 5, 0.2), 'concrete', { p: [-12.5, 0.65, 4.6] });
  b.add(plat, G.merge([-1, 1].map((s) => G.at(G.rbox(8, 0.9, 0.08, 0.02), { p: [-12.5, 1.5, s * 2.6 + 4.6] }))), 'steel');

  const rot = b.group('pivot_wheel', root, { p: [0, HUB, 0] });
  const hub = b.part('hub', rot, { label: 'Hub and axle', info: 'The hub is where all the spokes meet. The axle through it turns in big bearings in the towers, driven by an electric motor and a friction drive.' });
  b.add(hub, G.at(G.rcyl(1.5, 5.6, 0.2, 24), alongZ), 'iron');
  b.add(hub, G.at(G.rcyl(0.6, 10.8, 0.15, 16), alongZ), 'steel');
  const rim = b.part('rim', rot, { label: 'Rims', info: 'Two circular steel trusses. They carry the weight of the gondolas out to the edge.' });
  for (const z of [-2.4, 2.4]) {
    b.add(rim, G.at(G.profile([[R - 0.3, -0.3], [R + 0.3, -0.3], [R + 0.3, 0.3], [R - 0.3, 0.3], [R - 0.3, -0.3]], { seg: 64 }), alongZ), blue, { p: [0, 0, z] });
    b.add(rim, G.at(G.profile([[R - 1.1, -0.15], [R - 0.9, -0.15], [R - 0.9, 0.15], [R - 1.1, 0.15], [R - 1.1, -0.15]], { seg: 64 }), alongZ), blue, { p: [0, 0, z] });
    b.add(rim, ringOf(N * 2, (a) => bar([Math.cos(a) * (R - 1.0), Math.sin(a) * (R - 1.0), z], [Math.cos(a + Math.PI / N) * R, Math.sin(a + Math.PI / N) * R, z], 0.12, 0.12)), blue);
  }
  b.add(rim, ringOf(N, (a) => rod([Math.cos(a) * (R - 0.2), Math.sin(a) * (R - 0.2), -2.4], [Math.cos(a) * (R - 0.2), Math.sin(a) * (R - 0.2), 2.4], 0.15, 8)), 'steel');
  const spokes = b.part('spokes', rot, { label: 'Spokes', info: 'Steel rods from the hub to the rim. Spokes pulling in all directions keep the rim round, just like a bicycle wheel.' });
  for (const z of [-2.4, 2.4]) {
    b.add(spokes, ringOf(N, (a) => rod([Math.cos(a) * 1.3, Math.sin(a) * 1.3, z * 0.55], [Math.cos(a) * (R - 0.5), Math.sin(a) * (R - 0.5), z], 0.07, 6)), 'steel');
    b.add(spokes, ringOf(N, (a) => rod([Math.cos(a + 0.1) * 1.3, Math.sin(a + 0.1) * 1.3, z * 0.55], [Math.cos(a + Math.PI / N) * (R - 0.5), Math.sin(a + Math.PI / N) * (R - 0.5), z], 0.05, 6)), 'steel');
  }
  const lights = b.part('lights', rot, { label: 'Lights', info: 'Lamps all round the rim. At night they chase round in patterns.' });
  b.add(lights, ringOf(48, (a) => G.at(G.sphere(0.18, 8, 6), { p: [Math.cos(a) * (R + 0.45), Math.sin(a) * (R + 0.45), 2.4 * (Math.floor(a * 7) % 2 ? 1 : -1)] })), b.std('#ffe9a8', { emissive: '#ffd36a', rough: 0.4, name: 'bulb' }));

  const cars = b.part('gondolas', rot, { label: 'Gondolas', info: 'Sixteen cabins that each hang from a pin on the rim. Gravity keeps them hanging straight down however the wheel turns.' });
  const hangers = [];
  const colors = ['#d6453d', '#f0902b', '#f2cf2e', '#46a85a', '#2a9d9a', '#3b73d1', '#7a4fb5', '#e283b0'];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const arm = b.group(`pivot_gondola_${i + 1}`, cars, { p: [Math.cos(a) * R, Math.sin(a) * R, 0] });
    hangers.push({ node: arm, a });
    b.add(arm, rod([0, 0, -2.4], [0, 0, 2.4], 0.1, 8), 'steel');
    b.add(arm, rod([0, 0, -2.1], [0, -1.0, -1.2], 0.05, 5), 'steel');
    b.add(arm, rod([0, 0, 2.1], [0, -1.0, 1.2], 0.05, 5), 'steel');
    b.add(arm, G.profile([[0, -2.5], [0.9, -2.45], [1.3, -2.1], [1.3, -1.2], [1.0, -1.0], [0, -1.0]], { seg: 20, smooth: 2 }), b.std(colors[i % colors.length], { rough: 0.35, coat: 0.7, name: 'gondola_' + (i % colors.length) }));
    b.add(arm, G.rbox(1.8, 0.1, 1.5, 0.03), 'woodDark', { p: [0, -2.3, 0] });
    b.add(arm, G.rbox(1.6, 0.6, 0.12, 0.03), 'woodDark', { p: [0, -1.8, -0.55] });
  }
  b.clip('turn', [
    { node: rot, rotate: spin(T, 2, 1, -1, 24) },
    ...hangers.map(({ node }) => ({ node, rotate: spin(T, 2, 1, 1, 24) })),
  ]);
  b.clip('swing', hangers.map(({ node }, i) => ({ node, rotate: Array.from({ length: 9 }, (_, k) => [(k / 8) * 3, [0, 0, 0.14 * Math.sin((k / 8) * Math.PI * 2 + i * 0.4)]]) })));
}

export const actions = [
  { id: 'turn', label: 'Turn the wheel', description: 'The wheel makes a full turn in 24 seconds. Each gondola turns the opposite way at the same rate, so it hangs level all the way round.', parts: ['part_rim', 'part_spokes', 'part_hub', 'part_gondolas'], durationSec: T, loop: true, reversible: true },
  { id: 'swing', label: 'Rock the gondolas', description: 'The gondolas rock gently on their pins like pendulums.', parts: ['part_gondolas'], durationSec: 3, loop: true, reversible: true },
  { id: 'lights', label: 'Switch on the lights', description: 'The lamps round the rim glow.', parts: ['part_lights'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_lights' }] },
];
