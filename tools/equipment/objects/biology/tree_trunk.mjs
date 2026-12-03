import { noise3 } from '../../kit.mjs';

// A sawn tree trunk standing on its base, one unit is a centimetre: 34 cm tall, 40 cm across, cut flat on top to show the growth rings. Bark, inner bark (phloem), cambium,
// sapwood, heartwood and pith are nested layers, so exploding the object peels them apart. The top face is painted with 26 rings and a crack.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A tree trunk cut flat on top, showing a pale outer ring of sapwood, a darker heartwood and a pith in the middle, with growth rings, under a rough bark. Take the layers apart, count the rings, and watch water rise and sugar sink through it.',
};

const H = 34;
const R = { bark: 20, phloem: 19, cambium: 18.4, sapwood: 18.2, heart: 11, pith: 1.6 };

export async function build(b) {
  const { G } = b;
  const nz = noise3(14);
  const tube = (r0, r1, y1, name) => G.profile([[r0, 0], [r1, 0], [r1, y1], [r0, y1]], { seg: 64 });
  const bark = b.part('bark', b.root, { label: 'Bark', info: 'The tough outer skin of the tree. It is dead cork cells that protect the living wood from fire, insects, cold and loss of water. The pattern of ridges and cracks is different for every kind of tree.' });
  const bg = G.profile([[19, 0], [22.4, 0], [22.6, 4], [22, 10], [22.4, 22], [22, 32], [22.2, H], [19, H]], { seg: 96, smooth: 4 });
  const bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i);
    const y = bp.getY(i);
    const z = bp.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.065 * Math.sin(a * 11 + nz(a * 2, 0, 3) * 4) + 0.025 * (nz(Math.cos(a) * 3, y * 0.08, Math.sin(a) * 3) - 0.5);
    bp.setX(i, x * (Math.hypot(x, z) > 20 ? k : 1));
    bp.setZ(i, z * (Math.hypot(x, z) > 20 ? k : 1));
  }
  const bg2 = G.smooth(bg);
  G.paint(bg2, (x, y, z) => { const n = 0.75 + 0.5 * nz(Math.atan2(z, x) * 4, y * 0.05, 1); return [0.4 * n, 0.3 * n, 0.2 * n]; });
  b.add(bark, bg2, b.std('#ffffff', { rough: 1, double: true, name: 'bark' }));
  const lay = (name, label, info, r0, r1, y, color) => { const p = b.part(name, b.root, { label, info }); b.add(p, G.profile([[r0, 0.2], [r1, 0.2], [r1, y], [r0, y]], { seg: 64 }), b.std(color, { rough: 0.85, double: true, name })); return p; };
  lay('phloem', 'Inner bark (phloem)', 'A thin layer of living tubes just under the bark. Sugar made by the leaves flows down through it to feed the trunk and the roots. If a ring of it is cut all the way round, the tree starves.', R.cambium, R.phloem, H + 0.1, '#c9b27a');
  lay('cambium', 'Cambium', 'A layer as thin as a sheet of paper where all the growth takes place. Its cells divide: those on the outside become phloem and those on the inside become new wood. This is how the trunk gets fatter every year.', R.sapwood, R.cambium, H + 0.2, '#9fc66a');
  lay('sapwood', 'Sapwood', 'The pale outer wood. Its tubes, the xylem, carry water and minerals from the roots up to the leaves, and in some trees it can lift water over 100 metres. It is the young wood, and each year the oldest of it turns into heartwood.', R.heart, R.sapwood, H + 0.3, '#e0c58a');
  lay('heartwood', 'Heartwood', 'The dark middle of the trunk. It is old wood that no longer carries water. It is filled with tannins and resins, which make it hard and rot-resistant, so it holds the tree up and is the best part for timber.', R.pith, R.heart, H + 0.4, '#8a5a34');
  const pith = b.part('pith', b.root, { label: 'Pith', info: 'A soft core in the very centre, from the first year the tree was a seedling. It is the middle of all the rings.' });
  b.add(pith, G.cyl(R.pith, R.pith, H + 0.5, 20), b.std('#5a3a20', { rough: 0.9, name: 'pith' }), { p: [0, (H + 0.5) / 2, 0] });

  const rings = b.part('growth_rings', b.root, { label: 'Growth rings', info: 'Each year the cambium adds a ring of new wood: wide and pale in the wet spring, narrow and dark in summer. Count the rings and you know the age of the tree. Wide rings mean a good year with lots of rain, and thin ones a dry or cold year.' });
  const disc = G.profile(Array.from({ length: 121 }, (_, i) => [(i / 120) * R.sapwood, 0]), { seg: 128 });
  G.paint(disc, (x, y, z) => {
    const r = Math.hypot(x, z) + 0.6 * (nz(x * 0.2, 0, z * 0.2) - 0.5) * 2;
    const t = (r % (R.sapwood / 26)) / (R.sapwood / 26);
    const band = t < 0.3 ? 0.62 : 1.0;
    const heart = r < R.heart;
    const c = heart ? [0.42, 0.24, 0.12] : [0.7, 0.52, 0.28];
    const crack = Math.abs(Math.atan2(z, x) - 0.6) < 0.025 && r > 2 && r < 14 ? 0.4 : 1;
    return c.map((v) => v * band * crack);
  });
  b.add(rings, disc, b.std('#ffffff', { rough: 0.9, double: true, name: 'rings' }), { p: [0, H + 0.55, 0] });
  b.add(rings, G.cyl(1.1, 1.1, 0.14, 14), b.std('#4a3018', { rough: 0.9, name: 'pith_top' }), { p: [0, H + 0.64, 0] });
}

const line = (r, y0, y1) => [0, 0.25, 0.5, 0.75, 1].map((t) => [r * 0.01, +((y0 + (y1 - y0) * t) * 0.01).toFixed(4), 0]);
export const actions = [
  { id: 'show_rings', label: 'Count the rings', description: 'The growth rings glow. There are 26 of them, so this tree was 26 years old when it was cut. Wide rings were good years, narrow ones were dry or cold.', parts: ['part_growth_rings', 'part_heartwood', 'part_sapwood'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_growth_rings' }] },
  { id: 'water_up', label: 'Water goes up', description: 'Dots rise through the sapwood. Water is pulled up from the roots to the leaves, because water that evaporates from the leaves pulls more up behind it, the way a drink rises in a straw.', parts: ['part_sapwood', 'part_cambium'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_sapwood', params: { path: line(15, 2, 32), speed: 0.18 } }, { id: 'electron_flow', part: 'part_sapwood', params: { path: line(-15, 2, 32), speed: 0.15 } }] },
  { id: 'sugar_down', label: 'Sugar goes down', description: 'Dots move down through the phloem just under the bark. They carry sugar made in the leaves by photosynthesis to the trunk and roots.', parts: ['part_phloem'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_phloem', params: { path: line(18.7, 32, 2), speed: 0.15 } }, { id: 'electron_flow', part: 'part_phloem', params: { path: line(-18.7, 32, 2), speed: 0.12 } }] },
];
