import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 23,
  lie: true,
  grade: '3-5',
  lift: 2.7,
  description: 'A strawberry with a red skin dotted with yellow seeds, pale red flesh, a white core, a green cap of sepals and a leafy stalk. Cut it open, or point out the seeds, which are really the tiny true fruits.',
  profile: [[0, 0], [0.35, 0.05], [1.1, 0.7], [1.8, 1.7], [2.1, 2.7], [1.95, 3.4], [1.2, 3.75], [0, 3.85]],
  skin: { paint: (x, y, z, nz) => { const A = (Math.atan2(z, x) / Math.PI) * 9; const B = y * 2.3 + (Math.floor(A) % 2) * 0.5; const d = Math.hypot(A - Math.floor(A) - 0.5, (B - Math.floor(B) - 0.5) * 1.3); return d < 0.2 ? [0.96, 0.82, 0.38] : [0.8 + nz(x * 2, y * 2, z * 2) * 0.1, 0.09, 0.1]; }, rough: 0.55, coat: 0.2 },
  skinLabel: 'Skin and seeds',
  skinInfo: 'A thin red skin with about 200 yellow seeds pressed into it. Each seed is a separate tiny fruit called an achene, which is why a strawberry is not a true berry. The red colour comes from pigments that build up as the fruit ripens.',
  flesh: { color: '#f08a7a' }, fleshScale: 0.9, fleshInfo: 'Juicy flesh, a swollen flower base. It is sweeter and redder near the skin and paler towards the middle, and about 90 per cent of it is water.',
  core: { shape: 'blob', r: 0.55, h: 2.3, y: 2.0, color: '#fbe6dd', info: 'A pale white core in the middle, which joins the fruit to the stalk. Thin strands run from it out to each seed.' },
  seeds: { n: 12, size: 0.1, ring: 1.45, y: 2.0, spread: 0.12, color: '#f2d36a', info: 'The seeds seen from inside, in a ring near the skin where they are joined by thin strands to the core. Each holds an embryo, but strawberries are usually grown from runners, not seed.' },
  stem: { path: [[0, 3.8, 0], [0, 4.6, 0.15]], r: 0.18, color: '#5a8a3a', sepals: true, leaf: false, info: 'A cap of green sepals, the leaf-like parts that wrapped the flower, on a short stalk. A fresh strawberry has bright green sepals, and they wilt as it ages.' },
  extraActions: [
    { id: 'show_seeds', label: 'Point out the seeds', description: 'The seeds glow. Each yellow dot on the outside is a tiny fruit with one seed inside, so the red flesh is a swollen flower base that carries its fruits on the outside.', parts: ['part_seeds', 'part_skin'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_seeds' }] },
  ],
});
