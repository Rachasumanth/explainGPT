// Cross-section through a subduction zone, one unit is 10 km. The block is 400 km wide, 160 km deep and 153 km high, so
// plate thicknesses, the dip of the slab and the distance from the trench to the volcanoes are in true proportion. Ocean
// depth and the volcanoes are the only things that are too small to see at this scale, so they are drawn about twice real size.
export const meta = {
  grade: '6-8',
  unit: 1e4,
  description: 'A cross-section of the Earth\'s outer layers at true proportions: an oceanic plate made at a ridge, diving under a continental plate at a trench, with the hot mantle below, a volcanic arc and earthquake foci. Slide the plates, circulate the mantle, shake the continent.',
};

const D = 16;
const poly = (G, pts) => G.extrude(pts, D);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rock = (c, n, o = {}) => b.std(c, { rough: 0.9, double: true, name: n, ...o });

  const mantle = b.part('mantle', root, { label: 'Mantle', info: 'Hot rock that is solid but flows very slowly, a few centimetres a year, like thick toffee. Heat rising from deep inside keeps it moving. Under the plates it is soft enough that they slide over it.' });
  b.add(mantle, poly(G, [[-20, 0], [20, 0], [20, 5.3], [9.3, 5.3], [8, 6.6], [3.62, 2.22], [-2.57, 8.4], [-20, 8.4]]), rock('#e0561c', 'mantle', { emissive: '#8a2606' }));

  const oc = b.part('oceanic_plate', root, { label: 'Oceanic plate', info: 'A slab of ocean crust and the rigid mantle rock under it, about 60 kilometres thick. It is made new at a ridge, cools and gets denser as it moves, and at the trench it sinks into the mantle. Ocean floor is never older than about 180 million years.' });
  b.add(oc, poly(G, [[-20, 13.9], [-0.29, 13.9], [7.505, 6.105], [3.62, 2.22], [-2.57, 8.4], [-20, 8.4]]), rock('#6c7487', 'lithosphere'));
  b.add(oc, poly(G, [[-20, 14.6], [0, 14.6], [8, 6.6], [7.505, 6.105], [-0.29, 13.9], [-20, 13.9]]), rock('#2c333f', 'ocean_crust'));

  const cont = b.moving('continental_plate', root, { at: [10, 10, 0], label: 'Continental plate', info: 'A plate carrying a continent. Its crust is 30 to 70 kilometres thick and lighter than ocean crust, so it floats higher and does not sink. When the oceanic plate dives under its edge the two lock, then slip suddenly, and that is an earthquake.' });
  b.add(cont.part, poly(G, [[0, 14.6], [1, 15.3], [20, 15.3], [20, 11.8], [2.8, 11.8]]), rock('#b7a98a', 'continental_crust'));
  b.add(cont.part, poly(G, [[2.8, 11.8], [20, 11.8], [20, 5.3], [9.3, 5.3]]), rock('#80705c', 'continental_mantle'));

  const water = b.part('ocean_water', root, { label: 'Ocean', info: 'Sea water over the oceanic plate. The ocean is about 4 kilometres deep on average, which is only 0.4 of a unit on this model, so it looks like a thin film.' });
  b.add(water, poly(G, [[-20, 14.6], [0, 14.6], [0.57, 15.0], [-20, 15.0]]), b.std('#3a86d6', { alpha: 0.6, rough: 0.08, double: true, name: 'water' }));

  const ridge = b.part('mid_ocean_ridge', root, { label: 'Mid-ocean ridge', info: 'A crack where two plates move apart and hot rock rises to fill the gap. It cools into new ocean floor. Ridges form the longest mountain chain on Earth, 65,000 kilometres, mostly hidden under the sea.' });
  b.add(ridge, poly(G, [[-20, 14.6], [-17.2, 14.6], [-18.6, 15.5]]), b.std('#ff7a2a', { emissive: '#ff4a10', rough: 0.8, double: true, name: 'ridge' }));

  const arc = b.part('volcanic_arc', root, { label: 'Volcanic arc', info: 'A line of volcanoes on the continent, about 150 kilometres inland of the trench, directly above the place where the sinking slab is 100 kilometres deep. Water carried down by the slab lowers the melting point of the mantle above it, and the melted rock rises. The Andes and the Cascades are arcs.' });
  b.add(arc, G.merge([-4.5, 0, 4.5].map((z, i) => G.at(G.cone(1.0 + (i % 2) * 0.3, 0.9, 16), { p: [9.5 + (i % 2) * 0.4, 15.3 + 0.45, z * 1.2] }))), b.std('#6a5c4a', { rough: 0.95, name: 'volcano' }));
  const magma = b.part('magma_path', root, { label: 'Rising magma', info: 'Melted rock climbing from the mantle to the volcanoes. It collects in a chamber under the crust, then breaks out as lava and ash.' });
  b.add(magma, G.tube([[6.6, 8.1, 8.2], [7.9, 11.5, 8.2], [8.8, 13.6, 8.2], [9.5, 15.3, 8.2]], 0.26, 24, 8), b.std('#ffb347', { emissive: '#ff8a1f', rough: 0.7, name: 'magma' }));
  b.add(magma, G.sphere(0.8, 18, 12), b.std('#ffb347', { emissive: '#ff8a1f', rough: 0.7, name: 'magma' }), { p: [8.8, 13.4, 8.2], s: [1.2, 0.8, 0.3] });

  const foci = b.part('earthquake_foci', root, { label: 'Earthquake foci', info: 'Red dots show where earthquakes start. They line up along the top of the sinking slab, down to 700 kilometres, because that is where the plates grind together. The deepest ones are far below the continent, not near the trench.' });
  const pts = [[0.7, 1], [1.6, -1], [2.5, 1], [3.4, -1], [4.3, 1], [5.2, -1], [6.1, 1], [7.0, -1], [2.0, -1], [4.8, 1], [3.0, 1], [5.6, -1]];
  b.add(foci, G.merge(pts.flatMap(([x, z]) => [G.sphere(0.24, 10, 8).translate(x, 14.1 - x, z > 0 ? 8.1 : -8.1)])), b.std('#ff2a2a', { emissive: '#ff0000', rough: 0.5, name: 'focus' }));

  const cell = b.moving('convection_cell', root, { at: [-10, 4.2, 0], label: 'Mantle convection', info: 'Rock heated deep down rises, spreads under the plates, cools and sinks again. This slow circling, taking tens of millions of years for one turn, is thought to help drag the plates along, with the pull of the sinking slab doing most of the work.' });
  const ring = (z) => {
    const parts = [G.torus(3, 0.16, 8, 48)];
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) parts.push(G.cone(0.45, 1.0, 12).rotateZ(a).translate(3 * Math.cos(a), 3 * Math.sin(a), 0));
    return G.merge(parts).translate(-10, 4.2, z);
  };
  b.add(cell.part, G.merge([ring(-8.2), ring(8.2)]), b.std('#ffd24a', { emissive: '#ffb21a', rough: 0.5, name: 'arrows' }));

  const mv = b.moving('plate_motion', root, { at: [-16, 14.9, 0], label: 'Plate motion arrows', info: 'Arrows showing which way the oceanic plate moves, away from the ridge and toward the trench, at about the speed your fingernails grow, 2 to 10 centimetres a year.' });
  const arrow = (x, z) => G.merge([G.box(3.2, 0.14, 0.5).translate(x, 0, z), G.cone(0.55, 1.0, 12).rotateZ(-Math.PI / 2).translate(x + 2.1, 0, z)]);
  b.add(mv.part, G.merge([[-16, -4], [-16, 0], [-16, 4]].map(([x, z]) => arrow(x, z))), b.std('#ffffff', { alpha: 0.9, rough: 0.5, double: true, name: 'arrow' }), { p: [0, 14.9, 0] });

  b.clip('quake', [{ node: cont.pivot, move: Array.from({ length: 13 }, (_, i) => [i * 0.1, [Math.sin(i * 7.3) * 0.15 * (i % 12 ? 1 : 0), Math.sin(i * 5.1) * 0.18 * (i % 12 ? 1 : 0), 0]]) }]);
  b.clip('slide', [{ node: mv.pivot, move: [[0, [0, 0, 0]], [4, [8, 0, 0]]] }]);
  b.clip('convect', [{ node: cell.pivot, rotate: Array.from({ length: 5 }, (_, i) => [i * 3, [0, 0, -(Math.PI / 2) * i]]) }]);
}

export const actions = [
  { id: 'slide', label: 'Plates move', description: 'Arrows travel across the oceanic plate from the ridge to the trench, the way the plate itself moves, a few centimetres a year.', parts: ['part_plate_motion', 'part_oceanic_plate'], durationSec: 4, loop: true, reversible: true },
  { id: 'convect', label: 'Mantle circulates', description: 'The soft rock under the plates rises, spreads out, cools and sinks again in a slow loop.', parts: ['part_convection_cell', 'part_mantle'], durationSec: 12, loop: true, reversible: true },
  { id: 'quake', label: 'Earthquake', description: 'The locked edge of the continent slips and the ground shakes.', parts: ['part_continental_plate', 'part_earthquake_foci'], durationSec: 1.2, loop: false, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_earthquake_foci' }] },
  { id: 'magma_glow', label: 'Show the magma', description: 'The molten rock under the arc and at the ridge glows to show where the heat escapes.', parts: ['part_magma_path', 'part_mid_ocean_ridge'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_magma_path' }, { id: 'glow_pulse', part: 'part_mid_ocean_ridge' }] },
];
