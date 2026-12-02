import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  description: 'A whole apple with its skin, crisp flesh, a star-shaped core with five seeds and a stem. Cut it open to see where the seeds sit.',
  profile: [[0.0, 0.5], [1.8, 0.2], [3.3, 1.0], [4.0, 2.8], [3.9, 4.6], [3.1, 6.1], [1.6, 6.6], [0.6, 6.2], [0.0, 5.9]],
  skin: { paint: (x, y, z, nz) => { const t = Math.min(1, Math.max(0, 0.5 + nz(x * 0.6, y * 0.6, z * 0.6) * 0.5 + (x - z) * 0.05)); return [0.55 + t * 0.35, 0.12 + (1 - t) * 0.3, 0.1]; }, rough: 0.35, coat: 0.7 },
  skinInfo: 'A waxy red and yellow skin. It keeps water in and germs out, and holds most of the apple\'s fibre.',
  flesh: { color: '#f4ecc0' }, fleshInfo: 'Crisp, juicy flesh full of sugar and water. It turns brown in air because a chemical in it reacts with oxygen.',
  core: { shape: 'cyl', r: 0.9, h: 3.8, y: 3.4, color: '#d9d0a0', info: 'The tough centre in the shape of a five-pointed star. It holds the seeds.' },
  seeds: { n: 5, size: 0.28, ring: 0.55, y: 3.4, color: '#4a2a14', info: 'Five seeds, one in each compartment of the core. Each can grow into a new apple tree.' },
  stem: { path: [[0, 5.6, 0], [0.1, 6.8, 0], [0.5, 7.9, 0.1]], r: 0.2, info: 'The stalk that joined the apple to the branch.', leaf: true },
});
