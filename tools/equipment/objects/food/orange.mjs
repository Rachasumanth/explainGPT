import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 11,
  description: 'A whole orange with a dimpled peel, a thick white pith and juicy flesh. Cut it open to see the pips and the white core.',
  profile: [[0.0, 0.3], [2.0, 0.2], [3.4, 1.0], [3.9, 3.0], [3.5, 5.2], [2.2, 6.6], [0.0, 6.9]],
  skin: { paint: (x, y, z, nz) => { const d = nz(x * 5, y * 5, z * 5) * 0.06; return [0.96 + d, 0.52 + d, 0.08]; }, rough: 0.6, coat: 0.2 },
  skinInfo: 'The peel is full of tiny pockets of oil. Squeeze it near a flame and the oil flares.',
  flesh: { color: '#f8a03a' }, fleshScale: 0.86, fleshInfo: 'Juicy flesh in about ten segments. A thick white layer of pith, which is bitter, sits between it and the peel.',
  core: { shape: 'cyl', r: 0.5, h: 5.4, y: 3.4, color: '#fbf2d6', info: 'The white core runs up the middle where the segments meet.' },
  seeds: { n: 6, size: 0.3, ring: 1.4, y: 3.4, color: '#f2e8c0', info: 'Pips, one or two per segment. A pip can grow into a new tree.' },
  stem: { path: [[0, 6.6, 0], [0, 7.2, 0]], r: 0.3, color: '#5a8a3a', info: 'The button where the orange was joined to the tree.' },
});
