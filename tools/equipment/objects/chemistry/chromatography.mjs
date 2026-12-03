// Paper chromatography, one unit is a centimetre: a strip of filter paper hangs from a stick across a beaker, its tip in water. A black ink dot sits above the water.
// Water creeps up the paper, carrying the ink; the dye in the ink separates because each colour travels at its own speed. All in the 'run' clip.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A beaker of water with a strip of filter paper hanging in it from a stick, a black ink dot near the bottom of the strip. Let the water climb the paper and the black ink splits into yellow, red and blue bands, then cut the beaker to see the water level.',
};

const P0 = 4;
const PH = 12.5;

export async function build(b) {
  const { G } = b;
  const beaker = b.part('beaker', b.root, { label: 'Beaker', info: 'A glass beaker holding a little water. The water level is below the ink dot, which matters: if the ink were under water it would just wash away.' });
  b.add(beaker, G.profile([[0, 0.2], [4.6, 0.2], [4.9, 0.6, 1], [5, 1], [5, 14], [5.25, 14.6]], { seg: 36, smooth: 2 }), b.std('#d8ecff', { alpha: 0.28, rough: 0.05, coat: 0.5, double: true, name: 'beaker_glass' }));
  const water = b.part('water', b.root, { label: 'Water', info: 'The solvent, the liquid that does the carrying. Water is pulled up the paper by capillary action, which is the same pull that drinks water up a paper towel.' });
  b.add(water, G.cyl(4.85, 4.85, 3.1, 32), b.std('#6fb4e8', { alpha: 0.55, rough: 0.1, double: true, name: 'beaker_water' }), { p: [0, 1.85, 0] });
  const stick = b.part('stick', b.root, { label: 'Stick', info: 'A pencil or stick across the top of the beaker that holds the paper so it hangs straight down.' });
  b.add(stick, G.cyl(0.4, 0.4, 13, 10).rotateZ(Math.PI / 2), 'wood', { p: [0, 14.3, 0] });
  const paper = b.part('paper', b.root, { label: 'Filter paper', info: 'A strip of absorbent paper. It is made of tangled cellulose fibres with tiny gaps between them, and water seeps along the gaps. This is the stationary phase: it holds the dyes back by different amounts.' });
  b.add(paper, G.box(3.4, PH, 0.12), b.std('#e4dcc6', { rough: 1, double: true, name: 'filter_paper' }), { p: [0, 14.4 - PH / 2, 0] });
  b.add(paper, G.box(3.6, 0.5, 0.2), b.std('#c9c3b0', { rough: 1, name: 'tape' }), { p: [0, 14.3, 0] });
  b.add(paper, G.box(3.42, 0.06, 0.14), b.std('#555', { rough: 1, name: 'pencil_line' }), { p: [0, P0 + 0.5, 0] });
  const wet = b.moving('wet_zone', b.root, { at: [0, 2, 0], label: 'Wet region', info: 'The darker, wet part of the paper. The water front moves up as long as the paper keeps drawing it.' });
  b.add(wet.part, G.box(3.36, 10.8, 0.2), b.std('#5f9fc4', { alpha: 0.4, rough: 0.4, name: 'wet' }), { p: [0, 2 + 5.4, 0] });
  wet.pivot.setScale([1, 0.32, 1]);
  const dot = b.moving('ink_dot', b.root, { at: [0, P0 + 0.5, 0], label: 'Black ink dot', info: 'A dot of black ink, which is a mixture of several dyes. It looks like one colour but is not.' });
  b.add(dot.part, G.cyl(0.55, 0.55, 0.28, 18).rotateX(Math.PI / 2), b.std('#17181a', { rough: 0.8, name: 'ink_black' }), { p: [0, P0 + 0.5, 0] });
  const bands = [['yellow', '#f2cf2e', 'Yellow dye', 'The yellow dye is the most soluble in water and sticks to the paper least, so it is carried furthest.', 7.8], ['red', '#d6453d', 'Red dye', 'The red dye travels a middle distance.', 5.6], ['blue', '#2f6fd1', 'Blue dye', 'The blue dye clings to the paper most and is carried the least.', 3.4]].map(([id, col, label, info, up]) => {
    const m = b.moving(`band_${id}`, b.root, { at: [0, P0 + 0.5, 0], label, info });
    b.add(m.part, G.cyl(0.45, 0.45, 0.26, 18).rotateX(Math.PI / 2), b.std(col, { rough: 0.8, name: `ink_${id}` }), { p: [0, P0 + 0.5, 0.01] });
    m.pivot.setScale([0.001, 0.001, 0.001]);
    return [m, up];
  });
  const T = 6;
  b.clip('run', [
    { node: wet.pivot, scale: [[0, [1, 0.32, 1]], [T, [1, 0.95, 1]]] },
    { node: dot.pivot, scale: [[0, [1, 1, 1]], [1.5, [1, 1, 1]], [2.2, [0.001, 0.001, 0.001]]] },
    ...bands.flatMap(([m, up]) => [
      { node: m.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.5, [0.001, 0.001, 0.001]], [2.2, [1, 1, 1]], [T, [1, 1.5, 1]]], move: [[0, [0, 0, 0]], [1.5, [0, 0, 0]], [T, [0, up, 0]]] },
    ]),
  ]);
}

const shell = ['part_beaker', 'part_water'];
export const actions = [
  { id: 'run', label: 'Run the chromatogram', description: 'The water climbs the paper. The black dot breaks up into a yellow, a red and a blue spot that move up at different speeds, with yellow furthest, showing that black ink is a mixture of dyes.', parts: ['part_wet_zone', 'part_ink_dot', 'part_band_yellow', 'part_band_red', 'part_band_blue'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'capillary', label: 'Water creeps up', description: 'Little ripples run through the water as it is drawn up into the paper by capillary action.', parts: ['part_water', 'part_paper'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_water' }] },
  { id: 'cutaway', label: 'Cut the beaker open', description: 'Cuts the beaker in half to show the water level, which is just under the ink dot.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
