import * as THREE from 'three';

// A Venus flytrap in a small pot, one unit is a centimetre: 22 cm tall. Each of the four traps has two hinged lobes edged with teeth and three trigger hairs
// inside. The 'snap' clip closes the first trap on a fly. Lobes are pivots that turn about the midrib.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A Venus flytrap in a pot with four stalked traps, each with two toothed lobes and trigger hairs. A fly sits on the first trap. Touch the hairs and the lobes snap shut with the fly inside. Cut the pot to see the shallow roots.',
};

const TRAPS = [
  { a: 0.5, r: 4.2, h: 12, open: true },
  { a: 1.9, r: 5.0, h: 9.5 },
  { a: 3.5, r: 4.4, h: 11.5 },
  { a: 5.0, r: 5.2, h: 8.5 },
];
const OPEN = 1.0;
const PH = 6;
// Half an ellipsoid, the half with z >= 0 (mirrored for the other lobe), centre (1.8, 1.3, 0), so two lobes close into a whole egg shape.
const half = (k, s) => { const g = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI, 0, Math.PI); g.scale(1.8 * k, 1.3 * k, 1.3 * k); if (s < 0) g.scale(1, 1, -1); g.translate(1.8, 1.3, 0); return g; };

export async function build(b) {
  const { G } = b;
  const pot = b.part('pot', b.root, { label: 'Pot', info: 'A small plastic pot of peat and sand. The soil is poor in nutrients on purpose, and has to be kept wet with rain water, because the plant is used to the boggy ground of the Carolinas in the USA.' });
  b.add(pot, G.profile([[0, 0], [3.6, 0], [4, 0.3, 1], [5, PH - 0.2, 1], [5.5, PH], [5.5, PH + 0.6], [4.8, PH + 0.6, 1], [4.8, PH], [0, PH]], { seg: 32, smooth: 1 }), b.std('#6e4a30', { rough: 0.8, double: true, name: 'flytrap_pot' }));
  const soil = b.part('soil', b.root, { label: 'Peat soil', info: 'Acidic peat with almost no minerals in it. The plant gets nitrogen and phosphorus, which this soil lacks, from the insects it catches.', fixed: true });
  b.add(soil, G.cyl(4.9, 4.9, 0.5, 28), b.std('#3b2a1e', { rough: 1, name: 'peat' }), { p: [0, PH + 0.1, 0] });
  const roots = b.part('roots', b.root, { label: 'Roots', info: 'The roots of a flytrap are short and weak. They hold the plant in place and take up a little water, but most of its food comes from the traps.', fixed: true });
  b.add(roots, G.merge([0, 1, 2, 3, 4].map((i) => G.sweep([[0, PH, 0], [Math.cos(i * 1.3) * 1.0, PH - 2, Math.sin(i * 1.3) * 1.0], [Math.cos(i * 1.3) * 1.8, PH - 4.2, Math.sin(i * 1.3) * 1.8]], 0.12, { seg: 10, radial: 5 }))), b.std('#dcd3b4', { rough: 1, name: 'root' }));
  const lg = b.part('stalks', b.root, { label: 'Leaf stalks', info: 'Each leaf has a flat green stalk that makes food by photosynthesis, and a trap at the end. The stalk is the leaf blade, and the trap is the tip of the leaf.' });
  const pivots = [];
  TRAPS.forEach((t, k) => {
    const x = Math.cos(t.a) * t.r;
    const z = Math.sin(t.a) * t.r;
    b.add(lg, G.sweep([[Math.cos(t.a) * 0.4, PH + 0.2, Math.sin(t.a) * 0.4], [Math.cos(t.a) * (t.r - 1.2), PH + (t.h - PH) * 0.65, Math.sin(t.a) * (t.r - 1.2)], [x, t.h - 0.2, z]], (u) => 0.5 - 0.1 * u, { seg: 16, radial: 8 }), b.std('#5e9a3a', { rough: 0.7, name: 'flytrap_stalk' }));
    const trap = b.group('', b.root, { p: [x, t.h, z], r: [0, -t.a, 0] });
    for (const s of [-1, 1]) {
      const piv = b.group(`pivot_trap_${k + 1}_${s > 0 ? 'a' : 'b'}`, trap, { r: [s * OPEN, 0, 0] });
      pivots.push([piv, s, t.open]);
      const lobe = b.part(`trap_${k + 1}_${s > 0 ? 'a' : 'b'}`, piv, { label: `Trap ${k + 1}, lobe ${s > 0 ? 'A' : 'B'}`, info: 'One half of a trap. The inside is red or pink, which draws insects like a flower, and nectar glands on it give a sweet smell. The outside is green. The two halves hinge along the midrib and clap shut in about a tenth of a second.' });
      b.add(lobe, half(1, s), b.std('#5e9a3a', { rough: 0.7, double: true, name: 'trap_outside' }));
      b.add(lobe, half(0.94, s), b.std('#c9453a', { rough: 0.65, double: true, name: 'trap_inside' }));
      const teeth = [];
      for (let i = 1; i < 14; i++) { const ph = (i / 14) * Math.PI * 2 + 0.15; const px = 1.8 + 1.8 * Math.cos(ph); const py = 1.3 + 1.3 * Math.sin(ph); if (py < 0.25) continue; teeth.push(G.at(G.cone(0.1, 0.8, 4), { p: [px, py, s * 0.28 * (i % 2 ? 1 : 1.5)], r: [s * Math.PI / 2, 0, 0] })); }
      b.add(lobe, G.merge(teeth), b.std('#7fb04a', { rough: 0.7, name: 'trap_teeth' }));
    }
    const hair = b.part(`hairs_${k + 1}`, trap, { label: `Trigger hairs ${k + 1}`, info: 'Three short, stiff hairs on each lobe. If an insect brushes one hair, nothing happens. If it touches two hairs within about twenty seconds, or one hair twice, the trap shuts. This count means a falling raindrop or a bit of dust does not waste the plant\'s energy.' });
    b.add(hair, G.merge([-1, 1].flatMap((s) => [1.1, 2.2].map((u) => G.cyl(0.04, 0.04, 0.9, 5).translate(u, 0.8, s * 0.05)))), b.std('#e8e4c8', { rough: 0.7, name: 'trigger_hair' }));
    if (t.open) {
      const fly = b.part('fly', trap, { label: 'Fly', info: 'The meal. Once the trap has closed, the plant makes digestive juices, much like those in our stomach, and takes about a week to dissolve all but the hard shell of the fly.' });
      b.add(fly, G.blob(1, { seed: 2, amp: 0.1, ws: 10, hs: 8, squash: [0.55, 0.3, 0.3] }), b.std('#17181a', { rough: 0.4, coat: 0.3, name: 'fly_body' }), { p: [1.8, 0.45, 0] });
      b.add(fly, G.merge([-1, 1].map((z) => G.sphere(1, 8, 6).scale(0.5, 0.03, 0.2).translate(1.7, 0.75, z * 0.3))), b.std('#cfd8e4', { alpha: 0.6, rough: 0.2, double: true, name: 'fly_wing' }));
    }
  });
  const T = 2.2;
  b.clip('snap', pivots.filter(([, , o]) => o).map(([p, s]) => ({ node: p, rotate: [[0, [0, 0, 0]], [0.6, [0, 0, 0]], [0.75, [-s * OPEN, 0, 0]], [T, [-s * OPEN, 0, 0]]] })));
}

const shell = ['part_pot'];
export const actions = [
  { id: 'snap', label: 'Snap shut', description: 'The fly touches two trigger hairs. Within a fraction of a second the two lobes swing together and the teeth lock like the fingers of two hands, trapping the fly.', parts: ['part_trap_1_a', 'part_trap_1_b', 'part_hairs_1', 'part_fly'], durationSec: 2.2, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'trigger', label: 'Trigger hairs', description: 'The trigger hairs glow. A trap closes only when it is touched twice, so it is not fooled by a drop of rain.', parts: ['part_hairs_1', 'part_hairs_2', 'part_hairs_3', 'part_hairs_4'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_hairs_1' }] },
  { id: 'cutaway', label: 'Cut the pot open', description: 'Cuts the pot in half to show the short roots in the peat.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
