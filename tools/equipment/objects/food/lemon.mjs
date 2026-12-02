import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 31,
  lie: true,
  description: 'A whole lemon with a bumpy yellow peel, pale pith and sour flesh. Cut it open to see the segments and the pips.',
  profile: [[0.0, 0.0], [0.5, 0.2], [1.8, 0.9], [3.0, 2.2], [3.3, 4.2], [3.0, 6.2], [1.8, 7.5], [0.5, 8.2], [0.0, 8.4]],
  skin: { paint: (x, y, z, nz) => { const d = nz(x * 6, y * 6, z * 6) * 0.05; return [0.97 + d, 0.86 + d, 0.18]; }, rough: 0.55, coat: 0.3 },
  skinInfo: 'A bumpy peel with oil glands. The oil is what gives lemons their smell.',
  flesh: { color: '#f6e56a' }, fleshScale: 0.88, fleshInfo: 'Flesh full of citric acid, which makes it sour. About 5 per cent of the juice is acid.',
  core: { shape: 'cyl', r: 0.45, h: 6.4, y: 4.2, color: '#fbf2d6', info: 'A white core where the segments meet.' },
  seeds: { n: 5, size: 0.28, ring: 1.3, y: 4.2, color: '#f2e8c0', info: 'A few pips in each lemon.' },
  stem: { path: [[0, 8.2, 0], [0, 8.9, 0.2]], r: 0.25, color: '#6a8a3a', info: 'The tip where the stalk was.' },
});
