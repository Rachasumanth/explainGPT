import { noise3, rng } from '../../kit.mjs';

// Layer cake on a turntable, one unit is a centimetre. One wedge is a separate part so the slice can be lifted out and
// show the layers.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A three-layer sponge cake with cream and jam between the layers, icing, strawberries and candles on a turntable. Light the candles, cut a slice or spin it.',
};

const R = 9.5;
const WEDGE = (Math.PI * 2) / 8;
const MID = Math.PI / 4;
// Layers from the bottom: sponge, jam and cream, sponge, cream, sponge.
const LAYERS = [
  { name: 'sponge_bottom', label: 'Bottom sponge', info: 'Sponge cake is air whipped into eggs and sugar. Baking sets the bubbles into a soft crumb.', y0: 1.4, y1: 4.4, color: '#e2b867', crumb: true },
  { name: 'filling_lower', label: 'Jam and cream', info: 'A thin layer of strawberry jam under whipped cream. It keeps the sponge moist and sticks the layers together.', y0: 4.4, y1: 5.3, color: '#f6e3d0', jam: true },
  { name: 'sponge_middle', label: 'Middle sponge', info: 'The same sponge baked in a second tin, so the cake has three even layers.', y0: 5.3, y1: 8.3, color: '#e2b867', crumb: true },
  { name: 'filling_upper', label: 'Cream filling', info: 'Whipped cream is mostly air held in fat. Whipping traps the bubbles.', y0: 8.3, y1: 9.1, color: '#fff4e4' },
  { name: 'sponge_top', label: 'Top sponge', info: 'The top layer carries the icing.', y0: 9.1, y1: 12.0, color: '#e2b867', crumb: true },
];

export async function build(b) {
  const { G } = b;
  const nz = noise3(13);
  const r = rng('cake');
  const turntable = b.group('pivot_turntable', b.root);

  // Turntable and plate
  const stand = b.part('turntable', turntable, { label: 'Turntable', info: 'A cake stand that spins so the cake can be iced and decorated from every side.', fixed: true });
  b.add(stand, G.profile([[0, 0], [6.5, 0], [6.8, 0.5], [3.2, 0.9], [2.2, 1.2], [2.0, 6.0, 1], [0, 6.0]].map(([x, y]) => [x * 1.0, y * 0.18]), { seg: 32, smooth: 2 }), b.std('#d6453d', { rough: 0.4, coat: 0.6, name: 'stand' }));
  const plate = b.part('plate', turntable, { label: 'Plate', info: 'A china plate with a raised rim.', fixed: true });
  b.add(plate, G.profile([[0, 1.0], [11.5, 1.0], [14.5, 1.3], [15.2, 2.0], [15.0, 2.1], [14.3, 1.6], [11.5, 1.3], [0, 1.3]], { seg: 56, smooth: 3 }), b.std('#f6f4ee', { rough: 0.25, coat: 0.8, double: true, name: 'china' }), { p: [0, 0.9, 0] });
  await b.decal(plate, { preset: 'stripes', a: '#3b73d1', b: '#f6f4ee', n: 7 }, G.decalBand(14.0, 14.8, 0.7, Math.PI * 2, 56), { p: [0, 2.1, 0] });

  // Each layer is a full lathe minus the wedge, the wedge itself is made separately and sits in the gap.
  const phi0 = MID + WEDGE / 2;
  const phiLen = Math.PI * 2 - WEDGE;
  const sponge = (l, from, len, parent, cap) => {
    const geo = G.profile([[0.01, l.y0], [R, l.y0], [R, l.y1], [0.01, l.y1]], { seg: Math.max(6, Math.round((len / (Math.PI * 2)) * 40)), phiStart: from, phiLen: len });
    G.paint(geo, (x, y, z) => {
      if (l.crumb) { const c = nz(x * 1.6, y * 1.6, z * 1.6); return c > 0.35 ? [0.74, 0.5, 0.22] : c < -0.45 ? [0.95, 0.78, 0.42] : [0.86, 0.66, 0.32]; }
      if (l.jam) return y < 4.85 ? [0.78, 0.15, 0.2] : [0.97, 0.9, 0.82];
      return [0.99, 0.95, 0.88];
    });
    b.add(parent, geo, b.std('#ffffff', { rough: l.crumb ? 1 : 0.5, double: true, name: l.crumb ? 'crumb' : 'cream' }), { p: [0, 0, 0] });
    if (cap) {
      // Flat faces on both cut sides of the wedge
      for (const a of [from, from + len]) {
        const mid = R / 2;
        b.add(parent, G.at(G.box(R, l.y1 - l.y0, 0.04), { p: [Math.sin(a) * mid, (l.y0 + l.y1) / 2, Math.cos(a) * mid], r: [0, a - Math.PI / 2, 0] }), b.std(l.color, { rough: 0.9, name: 'cut_face' }));
      }
    }
  };
  for (const l of LAYERS) {
    const part = b.part(l.name, turntable, { label: l.label, info: l.info });
    sponge(l, phi0, phiLen, part, true);
  }

  // Icing: a cap over the top with drips down the side
  const icing = b.part('icing', turntable, { label: 'Icing', info: 'Sugar mixed with butter. It seals the cake and makes the surface smooth enough to decorate.' });
  const icingMat = b.std('#fbe7ee', { rough: 0.5, coat: 0.25, name: 'icing' });
  b.add(icing, G.profile([[0.01, 12.5], [R * 0.6, 12.5], [R + 0.35, 12.2], [R + 0.5, 11.2]], { seg: 40, smooth: 3, phiStart: phi0, phiLen }), b.std('#fbe7ee', { rough: 0.5, coat: 0.25, double: true, name: 'icing' }));
  const drips = [];
  for (let i = 0; i < 18; i++) {
    const a = phi0 + 0.1 + (i / 17) * (phiLen - 0.2);
    const len = 1.4 + r() * 2.4;
    drips.push(G.at(G.cyl(0.42, 0.42, len, 8), { p: [Math.sin(a) * (R + 0.4), 11.2 - len / 2, Math.cos(a) * (R + 0.4)] }), G.at(G.sphere(0.5, 10, 8), { p: [Math.sin(a) * (R + 0.4), 11.2 - len, Math.cos(a) * (R + 0.4)] }));
  }
  b.add(icing, G.merge(drips), icingMat);
  const rosettes = [];
  for (let i = 0; i < 16; i++) {
    const a = phi0 + 0.2 + (i / 15) * (phiLen - 0.4);
    rosettes.push(G.at(G.profile([[0, 0], [0.7, 0.1], [0.9, 0.5], [0.5, 1.1], [0.2, 1.3], [0, 1.4]], { seg: 10, smooth: 2 }), { p: [Math.sin(a) * (R - 0.8), 12.5, Math.cos(a) * (R - 0.8)] }));
  }
  b.add(icing, G.merge(rosettes), icingMat);

  // Strawberries between the rosettes and in the middle
  const berries = b.part('strawberries', turntable, { label: 'Strawberries', info: 'Fresh strawberries add acid and colour. The tiny seeds on the outside are the real fruits.' });
  const berry = (x, z, s) => {
    const g = G.blob(1.5 * s, { seed: Math.round(x * 3 + z), amp: 0.06, ws: 18, hs: 12, squash: [1, 1.15, 1] });
    G.paint(g, (px, py, pz) => (nz(px * 7, py * 7, pz * 7) > 0.62 ? [0.95, 0.88, 0.5] : [0.8 - py * 0.04, 0.1, 0.12]));
    b.add(berries, g, b.std('#ffffff', { rough: 0.5, coat: 0.25, name: 'berry' }), { p: [x, 13.6 + 0.2 * s, z] });
    const leaves = [];
    for (let k = 0; k < 6; k++) leaves.push(G.at(G.cone(0.32 * s, 1.1 * s, 4), { p: [Math.sin((k * Math.PI) / 3) * 0.6 * s, 14.9 + 0.2 * s, Math.cos((k * Math.PI) / 3) * 0.6 * s], r: [Math.PI / 2 + 0.3, (k * Math.PI) / 3, 0] }));
    b.add(berries, G.merge(leaves), 'plastic:#3f9a4a');
  };
  [[0, 0, 1.1], [-3.4, -3.0, 1], [4.2, -3.6, 0.95], [-5.6, 2.8, 0.95], [-0.5, 5.2, 1], [1.2, 5.9, 0.9], [-5, -0.5, 0.9]].forEach(([x, z, s]) => berry(x, z, s));

  // Candles, with flames inside a pivot that is collapsed until they are lit
  const candles = b.part('candles', turntable, { label: 'Candles', info: 'Wax sticks with a cotton wick. The wick draws melted wax up to burn.' });
  const flamePivot = b.group('pivot_flames', turntable, { s: [1, 0.001, 1] });
  const flames = b.part('flames', flamePivot, { label: 'Flames', info: 'Wax vapour burning. The yellow light is glowing soot, and the blue at the base is the hottest part.' });
  const spots = [[-2.4, -1.2], [2.0, -2.6], [-3.0, 2.2], [1.0, 3.2], [3.5, 0.6]];
  for (const [i, [x, z]] of spots.entries()) {
    const h = 6.2;
    b.add(candles, G.rcyl(0.38, h, 0.1, 12), b.std(['#d6453d', '#3b73d1', '#f2cf2e', '#46a85a', '#e283b0'][i], { rough: 0.5, coat: 0.4, name: 'wax' }), { p: [x, 12.5 + h / 2 + 0.6, z] });
    b.add(candles, G.cyl(0.04, 0.04, 0.7, 5), 'black', { p: [x, 12.5 + h + 1.0, z] });
    b.add(flames, G.profile([[0, 0], [0.34, 0.5], [0.32, 1.1], [0, 2.2]], { seg: 10, smooth: 3 }), 'flame', { p: [x, 12.5 + h + 1.25, z] });
    b.add(flames, G.sphere(0.16, 8, 6), b.std('#6fa8ff', { emissive: '#4f8fff', alpha: 0.7, name: 'blue_flame' }), { p: [x, 12.5 + h + 1.35, z] });
  }

  // The slice: a wedge of every layer with its own icing and a berry, lifted out as one piece
  const slicePivot = b.moving('slice', turntable, { at: [0, 6, 0], label: 'Slice', info: 'One eighth of the cake. Taken out, it shows the layers and the cuts the knife left.' });
  const SL = b.part('slice_body', slicePivot.part, { label: 'Slice body', info: 'Every layer of the cake in one piece.' });
  const a0 = MID - WEDGE / 2;
  for (const l of LAYERS) sponge(l, a0, WEDGE, SL, true);
  b.add(SL, G.profile([[0.01, 12.5], [R * 0.6, 12.5], [R + 0.35, 12.2], [R + 0.5, 11.2]], { seg: 6, smooth: 3, phiStart: a0, phiLen: WEDGE }), b.std('#fbe7ee', { rough: 0.5, coat: 0.25, double: true, name: 'icing' }));
  berry(Math.sin(MID) * 5.4, Math.cos(MID) * 5.4, 0.9);

  // ---- animations ----
  b.clip('light_candles', [{ node: flamePivot, scale: [[0, [1, 0.001, 1]], [0.4, [1.2, 0.4, 1.2]], [1.2, [1, 1, 1]]] }]);
  const out = [Math.sin(MID) * 10, 0, Math.cos(MID) * 10];
  b.clip('slice', [{ node: slicePivot.pivot, move: [[0, [0, 0, 0]], [1.2, [0, 3, 0]], [2.6, [out[0], 3.5, out[2]]]], rotate: [[0, [0, 0, 0]], [1.2, [0, 0, 0]], [2.6, [0.25, 0, -0.25]]] }]);
  b.clip('turntable', [{ node: turntable, rotate: [[0, [0, 0, 0]], [2, [0, Math.PI / 2, 0]], [4, [0, Math.PI, 0]], [6, [0, Math.PI * 1.5, 0]], [8, [0, Math.PI * 2, 0]]] }]);
}

export const actions = [
  { id: 'light_candles', label: 'Light candles', description: 'The five candles are lit and their flames flicker.', parts: ['part_candles', 'part_flames'], durationSec: 1.2, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'flame_flicker', part: 'part_flames', params: { scale: 0.1 } }] },
  { id: 'slice', label: 'Cut a slice', description: 'One eighth of the cake lifts out and moves to the side so the layers can be seen.', parts: ['part_slice_body', 'part_slice'], durationSec: 2.6, loop: false, reversible: true },
  { id: 'turntable', label: 'Spin turntable', description: 'The cake turns slowly on its stand so every side shows.', parts: ['part_turntable'], durationSec: 8, loop: true, reversible: true },
];
