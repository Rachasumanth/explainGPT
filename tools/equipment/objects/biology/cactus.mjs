// A potted saguaro-style cactus, one unit is a centimetre: 46 cm tall with the pot, a ribbed stem 7 cm wide, two arms, spine clusters, a flower and a red fruit.
// The stem is a pivot scaled wider in the 'drink' clip, as the pleats open when it fills with water. The pot and stem are the cutaway shell.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A green ribbed cactus with two arms, clusters of spines, a pink flower and a red fruit, in a terracotta pot. Pour water and the stem swells, or cut it open to see the juicy water-storing tissue inside.',
};

const RIBS = 10;
const R0 = 3.4;
const ribbed = (geo, depth = 0.1) => {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const k = 1 + depth * Math.cos(Math.atan2(z, x) * RIBS);
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  return geo;
};

export async function build(b) {
  const { G } = b;
  const pot = b.part('pot', b.root, { label: 'Pot', info: 'A terracotta pot, which is baked clay with tiny pores, so it lets extra water escape. The pot has a hole at the bottom. A cactus rots if its roots stay wet.' });
  b.add(pot, G.profile([[0, 0], [5.4, 0], [6, 0.4, 1], [7.2, 8.6], [8.2, 8.8, 1], [8.2, 10.4], [7.4, 10.4, 1], [6.9, 9.6], [0, 9.6]], { seg: 36, smooth: 2 }), b.std('#b8602f', { rough: 0.85, double: true, name: 'terracotta' }));
  const soil = b.part('soil', b.root, { label: 'Sandy soil', info: 'A gritty mix of sand and gravel, like a desert soil. Water drains quickly through it, which is what a cactus root needs.', fixed: true });
  b.add(soil, G.cyl(6.9, 6.9, 0.8, 32), b.std('#c9a870', { rough: 1, name: 'cactus_sand' }), { p: [0, 9.2, 0] });
  b.add(soil, G.merge([[3.8, 0.3], [-4.2, -1.8], [1.2, -4.6]].map(([x, z], i) => G.at(G.blob(1, { seed: i, amp: 0.2, ws: 8, hs: 6 }), { p: [x, 9.7, z], s: [0.7, 0.45, 0.6] }))), 'rock');

  const stemP = b.moving('stem', b.root, { at: [0, 9.6, 0], label: 'Stem', info: 'The thick green trunk. It stores water, which is why a cactus can live for months without rain. The ribs are pleats: the stem swells like an accordion when it fills and shrinks as it uses the water. It is green because the stem does the photosynthesis, since the leaves have become spines.' });
  const hs = [[0, 9.5], [R0 - 0.3, 9.5], [R0, 10, 1], [R0, 28], [R0 - 0.2, 33], [R0 - 1.1, 36.2], [R0 - 2.4, 37.5], [0, 38]];
  const stemGeo = ribbed(G.profile(hs, { seg: 80, smooth: 4 }), 0.1);
  G.paint(stemGeo, (x, y, z) => { const t = Math.hypot(x, z) / (R0 * 1.1); return [0.14 + 0.05 * Math.cos(Math.atan2(z, x) * RIBS) * 0.0, 0.46 - 0.08 * t * (y > 12 ? 1 : 0.2), 0.2]; });
  b.add(stemP.part, stemGeo, b.std('#ffffff', { rough: 0.7, coat: 0.15, double: true, name: 'cactus_skin' }));
  const water = b.part('water_tissue', stemP.part, { label: 'Water-storing tissue', info: 'Soft, pale, juicy tissue in the middle of the stem. It is mostly water held in a jelly-like sap, which the cactus slowly uses during droughts. A wax layer on the skin keeps it from evaporating.' });
  b.add(water, G.cyl(R0 - 0.8, R0 - 0.8, 25, 24), b.std('#c4e6a0', { rough: 0.8, name: 'cactus_pith' }), { p: [0, 22, 0] });
  b.add(water, G.merge(Array.from({ length: RIBS }, (_, i) => G.cyl(0.12, 0.12, 25, 5).translate(Math.cos((i / RIBS) * Math.PI * 2) * (R0 - 1.0), 22, Math.sin((i / RIBS) * Math.PI * 2) * (R0 - 1.0)))), b.std('#8fbf6a', { rough: 0.8, name: 'cactus_vessels' }));

  const arms = b.part('arms', stemP.part, { label: 'Arms', info: 'Branches that start sideways and then turn up. They take years to grow, and a big saguaro does not grow its first arm until it is about 75 years old. More arms means more surface for flowers and fruit.' });
  const mkArm = (s, y, len, up) => G.sweep([[s * R0 * 0.8, y, 0], [s * (R0 + 4.5), y + 0.8, 0], [s * (R0 + 7.5), y + 3.5, 0], [s * (R0 + 8), y + 3.5 + up, 0]], 1.45, { seg: 28, radial: 16 });
  b.add(arms, G.merge([mkArm(1, 21, 0, 8), mkArm(-1, 26, 0, 5.5), G.sphere(1.45, 14, 10).translate(R0 + 8, 32.5, 0), G.sphere(1.45, 14, 10).translate(-(R0 + 8), 35, 0)]), b.std('#2f8a43', { rough: 0.7, coat: 0.12, double: true, name: 'cactus_arm' }));

  const spines = b.part('spines', stemP.part, { label: 'Spines', info: 'The spines are the leaves of the cactus, shrunk to needles. They shade the skin from the sun, break up the wind, drink dew and keep animals from eating the water inside. Each cluster sits on a small bump called an areole.' });
  const sp = [];
  for (let r = 0; r < RIBS; r++) {
    const a = (r / RIBS) * Math.PI * 2;
    for (let y = 12; y < 36; y += 2.2) {
      const rr = (y > 33 ? R0 - 0.7 * (y - 33) / 3 : R0) * 1.1 + 0.02;
      for (let k = 0; k < 3; k++) sp.push(G.at(G.cone(0.07, 1.1, 4), { p: [Math.cos(a) * (rr + 0.4), y + k * 0.1, Math.sin(a) * (rr + 0.4)], r: [Math.sin(a) * (0.9 + k * 0.5), 0, -Math.cos(a) * (0.9 + k * 0.5) + (k - 1) * 0.35] }));
    }
  }
  b.add(spines, G.merge(sp), b.std('#efe3c0', { rough: 0.8, name: 'cactus_spine' }));

  const fl = b.part('flower', stemP.part, { label: 'Flower', info: 'A bloom on the top of the stem. Many cactus flowers open at night and last only a day, and are pollinated by bats and moths. Then they turn into a fruit that holds the seeds.' });
  const petals = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; petals.push(G.at(G.sphere(1, 8, 6).scale(1.6, 0.18, 0.55), { p: [Math.cos(a) * 1.5, 38.1, Math.sin(a) * 1.5], r: [0, -a, 0.35] })); }
  b.add(fl, G.merge(petals), b.std('#e86aa0', { rough: 0.6, double: true, name: 'cactus_petal' }));
  b.add(fl, G.sphere(0.5, 10, 8), b.std('#f2cf2e', { rough: 0.6, name: 'cactus_stamen' }), { p: [0, 38.3, 0] });
  const fr = b.part('fruit', stemP.part, { label: 'Fruit', info: 'A red fruit with a soft, sweet pulp full of tiny black seeds. Birds eat it and drop the seeds far away.' });
  b.add(fr, G.sphere(1.35, 14, 10), b.std('#c9302a', { rough: 0.6, coat: 0.15, name: 'cactus_fruit' }), { p: [R0 + 8, 34.2, 0] });

  b.clip('drink', [{ node: stemP.pivot, scale: [[0, [1, 1, 1]], [1.5, [1, 1, 1]], [4, [1.14, 1, 1.14]], [5, [1.14, 1, 1.14]]] }]);
}

const shell = ['part_pot', 'part_stem'];
export const actions = [
  { id: 'drink', label: 'Water the cactus', description: 'The pleated stem swells wider as it soaks up water, then holds the water for the dry months.', parts: ['part_stem', 'part_water_tissue'], durationSec: 5, loop: false, reversible: true, params: { clipLoop: false }, effects: [{ id: 'rain_streaks', part: 'part_stem' }] },
  { id: 'cutaway', label: 'Cut it open', description: 'Cuts the pot and the stem in half to show the pale juicy tissue inside, where the water is stored.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
  { id: 'show_spines', label: 'Point out the spines', description: 'The spines glow. They are leaves that have become needles, to save water and to keep hungry animals away.', parts: ['part_spines'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_spines' }] },
];
