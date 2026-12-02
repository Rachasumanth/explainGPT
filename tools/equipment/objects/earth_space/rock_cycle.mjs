// The rock cycle as a relief section of the crust, one unit is a kilometre: 30 km wide, 10 km deep and 12 km high. Granite
// mountains are weathered and washed down a river into a sea, where the grains build layers of sediment that get buried,
// baked into metamorphic rock beside a magma chamber, and melted and erupted to make new igneous rock. The vertical scale is
// stretched about two times so the mountain and volcano show.
export const meta = {
  grade: '6-8',
  unit: 1000,
  description: 'A section of crust that shows the whole rock cycle: a granite mountain, a river carrying sediment to the sea, layers of sedimentary rock, metamorphic rock beside a magma chamber, and a volcano that makes new igneous rock. Send sediment downhill, erupt the volcano, glow the magma.',
};

const D = 10;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const poly = (pts, depth = D) => G.extrude(pts, depth);
  const rock = (c, n, o = {}) => b.std(c, { rough: 0.95, double: true, name: n, ...o });

  const ig = b.part('igneous_rock', root, { label: 'Igneous rock', info: 'Rock that formed from melted rock that cooled and set. Granite, here in the mountain, cools slowly underground into big visible crystals. Basalt, in the volcano, cools fast on the surface into tiny crystals. All the first rocks on Earth were igneous.' });
  b.add(ig, poly([[-15, 0], [-4, 0], [-4, 6.3], [-6, 9], [-9, 12], [-12, 9.5], [-15, 8]]), rock('#a69b94', 'granite'));

  const sed = b.part('sedimentary_layers', root, { label: 'Sedimentary rock', info: 'Layers of rock made from loose grains such as sand, mud and shell. Grains settle on a sea floor, pile up and get squeezed and glued together over millions of years into sandstone, shale and limestone. These rocks often hold fossils, because dead animals are buried in the sediment.' });
  [['#d9c28a', 2.6, 3.4], ['#b49a72', 3.4, 4.2], ['#8d7f77', 4.2, 5.0]].forEach(([c, y0, y1], i) => b.add(sed, poly([[-4, y0], [15, y0], [15, y1], [-4, y1]]), rock(c, `sediment_${i}`)));
  b.add(sed, poly([[-4, 5.0], [15, 5.0], [15, 5.8], [3, 5.8], [-4, 6.3]]), rock('#c9a15c', 'sediment_top'));

  const meta_ = b.part('metamorphic_rock', root, { label: 'Metamorphic rock', info: 'Rock changed by heat and pressure without melting. Deep buried or next to hot magma, limestone turns into marble and shale into slate and schist, and the crystals grow and line up in bands. It is the one rock type that starts as another rock.' });
  b.add(meta_, poly([[-4, 0], [15, 0], [15, 2.6], [-4, 2.6]]), rock('#6c7a8c', 'metamorphic'));
  b.add(meta_, poly([[-4, 1.2], [15, 1.2], [15, 1.5], [-4, 1.5]], D + 0.04), rock('#a9b4c4', 'band'));
  b.add(meta_, poly([[-4, 2.0], [15, 2.0], [15, 2.2], [-4, 2.2]], D + 0.04), rock('#a9b4c4', 'band'));

  const mag = b.part('magma_chamber', root, { label: 'Magma chamber', info: 'A pocket of molten rock deep in the crust at over 700 degrees Celsius. The magma is lighter than the rock round it, so it rises. Some cools in the crust as granite, and some feeds a volcano. Melting turns any kind of rock back into magma, which closes the loop.' });
  b.add(mag, poly([[3, 0], [11, 0], [10, 1.8], [4, 1.8]], D + 0.06), b.std('#ff7a2a', { emissive: '#ff4a10', rough: 0.8, double: true, name: 'magma' }));
  b.add(mag, poly([[10.7, 1.7], [11.3, 1.7], [11.15, 9.3], [10.85, 9.3]], D + 0.08), b.std('#ff7a2a', { emissive: '#ff4a10', rough: 0.8, double: true, name: 'conduit' }));

  const vol = b.part('volcano', root, { label: 'Volcano', info: 'An island volcano. Magma rises up a pipe, reaches the surface as lava and cools into basalt, a new igneous rock, and ash settles into layers. It is how the cycle goes from melted rock back to solid rock.' });
  b.add(vol, poly([[7.5, 5.8], [10.2, 9.4], [11.0, 9.0], [11.8, 9.4], [14.5, 5.8]]), rock('#3c3a3a', 'basalt'));

  const sea = b.part('ocean_water', root, { label: 'Sea', info: 'Sea water over the sediments. Rivers carry sand and mud here and drop it where the water slows, so the sea floor slowly fills with layers.' });
  b.add(sea, poly([[-0.5, 6.0], [15, 5.8], [15, 6.6], [-0.5, 6.6]], D - 0.3), b.std('#3a86d6', { alpha: 0.6, rough: 0.08, double: true, name: 'water' }));

  const lab = b.part('process_labels', root, { label: 'Process labels', info: 'The processes that join the rocks: weathering and erosion break the mountain down and carry it away, deposition drops it in the sea, burial and compaction make sedimentary rock, heat and pressure make metamorphic rock, melting makes magma, and cooling makes new igneous rock.', fixed: true });
  const t = (str, x, y, s = 0.55) => b.add(lab, G.text(str, { size: s, depth: 0.04, weight: s * 0.14 }), 'white', { p: [x, y, D / 2 + 0.1] });
  t('WEATHERING', -9.5, 5, 0.6);
  t('AND EROSION', -9.5, 4.1, 0.6);
  t('DEPOSITION', 5, 7.3, 0.6);
  t('COMPACTION', 5.5, 4.0, 0.5);
  t('HEAT + PRESSURE', 2.3, 2.1, 0.45);
  t('MELTING', 5.8, 0.6, 0.55);
  t('COOLING', 11.6, 10, 0.55);

  // Grains travelling down the slope and the river to the sea
  const sh = b.moving('sediment_transport', root, { at: [-7.5, 10.7, 0], label: 'Sediment on the move', info: 'Grains broken off the mountain by frost, rain and roots, carried by water. A river picks up rock, sand and mud, and drops them in the sea. Rock that took millions of years to rise is worn down by a few centimetres a year.' });
  const grains = [];
  const gr = (x, y, z, s) => G.dodeca(s).translate(x, y, z);
  [[-7.7, 10.75, -1.2, 0.3], [-7.4, 10.7, 0.4, 0.22], [-7.6, 10.7, 1.6, 0.26], [-7.5, 10.75, 2.4, 0.2]].forEach((g) => grains.push(gr(...g)));
  b.add(sh.part, G.merge(grains), b.std('#7a6a5a', { rough: 0.95, name: 'grain' }));
  b.place(sh.pivot, { p: [-7.5, 10.7, 0] });

  const lava = b.moving('lava', root, { at: [11, 9.2, 0], label: 'Lava', info: 'Molten rock that reaches the surface. It flows out of the crater and cools within hours into black basalt.' });
  b.add(lava.part, G.sphere(0.9, 16, 12), b.std('#ff7a2a', { emissive: '#ff4a10', rough: 0.8, name: 'lava' }), { p: [11, 9.3, 0], s: [1, 0.6, 1] });
  b.place(lava.pivot, { p: [11, 9.2, 0], s: 0.01 });

  const path = [[0, [0, 0, 0]], [1, [1.5, -1.5, 0]], [2, [3.5, -4.2, 0]], [3, [10.5, -4.7, 0]], [4, [13.5, -4.8, 0]]];
  b.clip('transport', [{ node: sh.pivot, move: path }]);
  b.clip('erupt', [{ node: lava.pivot, scale: [[0, [0.01, 0.01, 0.01]], [1, [1, 1, 1]], [2.5, [1.7, 2.2, 1.7]], [4, [0.01, 0.01, 0.01]]] }]);
}

export const actions = [
  { id: 'transport', label: 'Erosion carries sediment', description: 'Grains weathered off the granite mountain run down the slope with the river and are carried to the sea.', parts: ['part_sediment_transport', 'part_igneous_rock', 'part_ocean_water'], durationSec: 4, loop: true, reversible: true },
  { id: 'erupt', label: 'Volcano erupts', description: 'Magma comes up the pipe and pours out of the crater as lava, which cools into new igneous rock.', parts: ['part_lava', 'part_volcano', 'part_magma_chamber'], durationSec: 4, loop: false, reversible: true },
  { id: 'melt', label: 'Show the heat', description: 'The magma chamber and the pipe glow to show where rock melts, and where the nearby rock is baked into metamorphic rock.', parts: ['part_magma_chamber', 'part_metamorphic_rock'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_magma_chamber' }] },
];
