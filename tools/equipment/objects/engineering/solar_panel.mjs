import { rod } from '../../mech.mjs';

// Roof-type silicon solar panel on a ground mount, metres, tilted 30 degrees and facing +Z. The panel is 1.7 m by 1.0 m
// and makes about 300 watts in full sun. The layers can be pulled apart to show what a panel is made of.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A solar panel on an adjustable mount: aluminium frame, toughened glass, clear EVA film, a grid of silicon cells joined by metal strips, a white back sheet, the junction box and cable. Pull the layers apart and send sunlight through it.',
};

const TILT = 0.52;
const HUB = [0, 1.15, 0];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const mount = b.part('mount', root, { label: 'Mounting frame', info: 'A steel post and rails that hold the panel at the best angle to the Sun, about the same as your latitude. The panel faces the equator: south in the northern hemisphere.', fixed: true });
  b.add(mount, G.rcyl(0.55, 0.08, 0.02, 24), 'concrete', { p: [0, 0.04, 0] });
  b.add(mount, G.cyl(0.05, 0.05, 1.1, 12), b.std('#7d8187', { metal: 0.7, rough: 0.45, name: 'post' }), { p: [0, 0.6, 0] });
  b.add(mount, G.cyl(0.08, 0.08, 0.1, 12), b.std('#7d8187', { metal: 0.7, rough: 0.45, name: 'post' }), { p: [0, 1.15, 0] });

  const pv = b.group('pivot_panel', root, { p: HUB });
  const tilt = b.group('pivot_tilt', pv, { r: [TILT, 0, 0] });
  const rails = b.part('rails', tilt, { label: 'Rails', info: 'Two metal rails under the panel that spread its weight and bolt it to the post.' });
  b.add(rails, G.merge([-0.5, 0.5].map((x) => G.box(0.05, 0.05, 1.0).translate(x, -0.06, 0))), 'steel');

  const frame = b.part('frame', tilt, { label: 'Aluminium frame', info: 'A light, rust-proof frame round the edge. It protects the glass edges and gives something to bolt to, and it is earthed for safety.' });
  const fm = b.std('#c3c8cd', { metal: 0.9, rough: 0.35, name: 'frame' });
  b.add(frame, G.merge([[1.7, 0.04, 0.045, 0, 0.5], [1.7, 0.04, 0.045, 0, -0.5], [0.045, 0.04, 1.0, 0.85, 0], [0.045, 0.04, 1.0, -0.85, 0]].map(([w, h, d, x, z]) => G.box(w, h, d).translate(x, 0, z))), fm);

  const layers = [];
  const mk = (id, label, info, y, build) => {
    const lp = b.moving(id, tilt, { at: [0, y, 0], label, info });
    build(lp.part);
    layers.push({ lp, y });
    return lp;
  };
  mk('back_sheet', 'Back sheet', 'A white plastic sheet on the rear. It insulates the cells electrically, keeps out water, and its white colour reflects a little light back to the cells.', -0.012, (p) => b.add(p, G.rbox(1.64, 0.004, 0.94, 0.001), b.std('#f2f2f0', { rough: 0.6, name: 'back' }), { p: [0, -0.012, 0] }));
  mk('silicon_cells', 'Silicon cells', 'Sixty square slices of silicon, each about 15 centimetres across. When light hits a cell it knocks electrons loose across a junction between two kinds of silicon, and that push makes a voltage of about half a volt. Six rows of ten cells in a row add up to 30 volts.', 0.0, (p) => {
    const cells = [];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) cells.push(G.rbox(0.152, 0.004, 0.152, 0.002).translate(-0.765 + 0.0 + (i + 0.5) * 0.1635 + 0.0, 0, -0.4 + (j + 0.5) * 0.1635 - 0.0).translate(0, 0, -0.08 + 0.0));
    b.add(p, G.merge(cells), b.std('#1b2f78', { metal: 0.5, rough: 0.25, coat: 0.6, name: 'cell' }));
  });
  mk('busbars', 'Metal strips', 'Thin silver strips across every cell collect the electrons and pass them on to the next cell. They are very narrow so they shade as little of the cell as possible.', 0.004, (p) => {
    const strips = [];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) for (const dx of [-0.035, 0.035]) strips.push(G.box(0.004, 0.0015, 0.152).translate(-0.765 + (i + 0.5) * 0.1635 + dx, 0.0045, -0.4 + (j + 0.5) * 0.1635 - 0.08));
    b.add(p, G.merge(strips), 'silver');
  });
  mk('film', 'Clear film (EVA)', 'A clear plastic that melts to glue the glass to the cells and seals them against moisture. It is transparent so that no light is lost.', 0.012, (p) => b.add(p, G.rbox(1.64, 0.004, 0.94, 0.001), b.std('#e8f2f8', { alpha: 0.3, rough: 0.3, double: true, name: 'film' }), { p: [0, 0.012, 0] }));
  mk('glass', 'Glass', 'A 3 millimetre sheet of toughened glass that lets the light in but keeps out rain and hail. It is hard enough to survive a 25 millimetre ice ball at 80 kilometres an hour.', 0.022, (p) => b.add(p, G.rbox(1.68, 0.006, 0.98, 0.002), b.std('#cfe8f5', { alpha: 0.22, rough: 0.04, coat: 1, double: true, name: 'panel_glass' }), { p: [0, 0.022, 0] }));

  const jb = b.part('junction_box', tilt, { label: 'Junction box', info: 'A small sealed box on the back where the cell wiring comes together. It holds diodes that let current go round a shaded cell, so one leaf does not switch off the whole panel.' });
  b.add(jb, G.rbox(0.14, 0.04, 0.09, 0.01), b.std('#2a2d33', { rough: 0.6, name: 'jb' }), { p: [0.4, -0.08, 0.3] });
  const cable = b.part('cable', root, { label: 'Output cable', info: 'A thick cable with waterproof plugs that carries the direct current down the post to the inverter, which turns it into the alternating current used at home.' });
  b.add(cable, G.sweep([[0.4, 1.15 - 0.06, 0.2], [0.3, 0.95, -0.1], [0.05, 0.75, -0.06], [0.05, 0.1, -0.06], [0.6, 0.02, 0.2]], 0.012, { seg: 24, radial: 6 }), b.std('#17181a', { rough: 0.7, name: 'cable' }));
  void rod;

  const sun = b.group('pivot_sun', root, { p: [0, 0, 0] });
  const rays = b.part('sunlight', sun, { label: 'Sunlight', info: 'Light from the Sun lands on the panel. About 20 per cent of it is turned into electricity and the rest becomes heat, so a panel gets hot and works a little worse in the heat.' });
  const rr = [];
  for (const dx of [-0.6, 0, 0.6]) for (const dz of [-0.3, 0.3]) rr.push(rod([dx + 0.9, 3.2 + dz * 0.2, dz + 1.8], [dx, 1.3 + dz * 0.45, dz * 0.9], 0.018, 5));
  b.add(rays, G.merge(rr), b.std('#ffe36a', { emissive: '#ffd030', rough: 0.4, name: 'ray' }));
  b.place(sun, { s: 0.001 });

  const o = [0, 0, 0];
  b.clip('separate_layers', layers.map(({ lp }, i) => ({ node: lp.pivot, move: [[0, o], [1.8, [0, (i - 0.5) * 0.22 - 0.1, 0]], [3.5, [0, (i - 0.5) * 0.22 - 0.1, 0]]] })));
  b.clip('track_sun', [{ node: pv, rotate: [[0, [0, -0.7, 0]], [3, [0, 0.7, 0]], [6, [0, -0.7, 0]]] }]);
  b.clip('sunlight', [{ node: sun, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'separate_layers', label: 'Pull the layers apart', description: 'The glass, clear film, metal strips, cells and back sheet slide apart in the order they are stacked.', parts: ['part_glass', 'part_film', 'part_busbars', 'part_silicon_cells', 'part_back_sheet'], durationSec: 3.5, loop: false, reversible: true },
  { id: 'track_sun', label: 'Follow the Sun', description: 'The panel turns from east to west as the Sun crosses the sky, so it keeps facing the light.', parts: ['part_frame', 'part_silicon_cells', 'part_glass'], durationSec: 6, loop: true, reversible: true },
  { id: 'sunlight', label: 'Shine light on it', description: 'Rays of sunlight arrive at the panel.', parts: ['part_sunlight'], durationSec: 0.8, loop: true, reversible: true },
  { id: 'current', label: 'Make current', description: 'Electrons pushed out by the light run along the cell rows to the junction box and then down the cable.', parts: ['part_silicon_cells', 'part_junction_box', 'part_cable'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_silicon_cells', params: { path: [[-0.7, 1.15, -0.2], [0, 1.2, -0.05], [0.4, 1.1, 0.2], [0.3, 0.95, -0.1], [0.05, 0.75, -0.06], [0.05, 0.1, -0.06]], speed: 0.4 } }, { id: 'glow_pulse', part: 'part_silicon_cells' }] },
];
