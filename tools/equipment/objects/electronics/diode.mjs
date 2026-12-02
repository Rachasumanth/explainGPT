// A 1N4007 rectifier diode, one unit is a millimetre: a black epoxy body 5 mm long and 3 mm wide, with a silver band at the cathode end.
// The silicon chip inside is about 2 mm wide, drawn at true size, and the charges are drawn much bigger than they are.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'A 1N4007 diode: a black body with a silver band at one end and two leads, and inside, a chip of silicon with a p layer, an n layer, and the thin depletion zone between them. Apply forward voltage and current passes, apply it the other way and the zone widens and blocks it.',
};

const Y = 8;

export async function build(b) {
  const { G } = b;
  b.root.setTranslation([0, -0.00635, 0]);
  const body = b.part('body', b.root, { label: 'Epoxy body', info: 'A black plastic cylinder, 5 mm long, that moulds round the chip and holds the two leads. It protects the silicon from moisture and from damage. The part number, 1N4007, is printed on it, with the white or silver band on the cathode side.' });
  b.add(body, G.at(G.rcyl(1.6, 5.0, 0.3, 28), { r: [0, 0, Math.PI / 2] }), b.std('#2a2a2e', { rough: 0.45, coat: 0.35, double: true, name: 'epoxy' }), { p: [0, Y, 0] });
  const band = b.part('cathode_band', b.root, { label: 'Cathode band', info: 'The silver stripe at one end marks the cathode, the side that current flows towards. Current flows easily from the anode (the end without a band) to the cathode (the end with the band), and the arrow of the diode symbol points the same way. If the diode is connected the other way round, almost no current flows.' });
  b.add(band, G.at(G.cyl(1.65, 1.65, 0.8, 28), { r: [0, 0, Math.PI / 2] }), b.std('#9a9fa8', { rough: 0.4, coat: 0.3, metal: 0.4, name: 'band' }), { p: [2.0, Y, 0] });
  b.add(band, G.text('1N4007', { size: 0.9, depth: 0.1, weight: 0.14 }), b.std('#d8dce0', { rough: 0.5, name: 'print' }), { p: [-0.5, Y, 1.62] });

  const la = b.part('anode_lead', b.root, { label: 'Anode lead (+)', info: 'The lead at the end with no band. The plus of the supply goes here for current to flow. It is a tinned copper wire, 0.8 mm thick, which is welded to the p-type side of the chip.' });
  b.add(la, G.cyl(0.4, 0.4, 14, 8), 'steel', { p: [-9.5, Y, 0], r: [0, 0, Math.PI / 2] });
  b.add(la, G.cyl(1.0, 0.7, 0.9, 12), 'gold', { p: [-2.7, Y, 0], r: [0, 0, Math.PI / 2] });
  const lc = b.part('cathode_lead', b.root, { label: 'Cathode lead (-)', info: 'The lead at the banded end, which goes to the minus of the supply. It is welded to the n-type side of the chip. A diode is like a valve in a pipe: it lets current go from the anode to the cathode, and not back.' });
  b.add(lc, G.cyl(0.4, 0.4, 14, 8), 'steel', { p: [9.5, Y, 0], r: [0, 0, Math.PI / 2] });
  b.add(lc, G.cyl(1.0, 0.7, 0.9, 12), 'gold', { p: [2.7, Y, 0], r: [0, 0, Math.PI / 2] });

  const p = b.part('p_layer', b.root, { label: 'P layer (anode side)', info: 'Silicon with a little boron added, so that it has gaps where electrons are missing, called holes. A hole acts like a positive charge, which can move as the neighbouring electrons fill it. P stands for positive.' });
  b.add(p, G.rbox(1.0, 2.0, 2.0, 0.1), b.std('#d85a4a', { rough: 0.35, coat: 0.5, name: 'p_silicon' }), { p: [-1.0, Y, 0] });
  const n = b.part('n_layer', b.root, { label: 'N layer (cathode side)', info: 'Silicon with a little phosphorus added, which has extra electrons that are free to move. N stands for negative. The p layer and the n layer are grown in one crystal, and the join between them is the junction, which only lets current pass one way.' });
  b.add(n, G.rbox(1.0, 2.0, 2.0, 0.1), b.std('#4a78d8', { rough: 0.35, coat: 0.5, name: 'n_silicon' }), { p: [1.0, Y, 0] });
  const dz = b.moving('depletion_zone', b.root, { at: [0, Y, 0], label: 'Depletion zone', info: 'A thin layer at the junction with no free charges. Electrons from the n side fill the holes on the p side, and that leaves a layer of fixed charge that pushes back more electrons from crossing, like a hill. Forward voltage squeezes it thin, and the current goes through. Reverse voltage makes it wider, and blocks the current.' });
  b.add(dz.part, G.rbox(0.28, 2.0, 2.0, 0.05), b.std('#e8e8c8', { alpha: 0.7, rough: 0.3, emissive: '#a09860', name: 'depletion' }), { p: [0, Y, 0] });
  const car = b.moving('charge_carriers', b.root, { at: [0, Y, 0], label: 'Charge carriers', info: 'The electrons (blue) and holes (red) that carry the current. With forward voltage they are pushed towards the junction from both sides and meet there, so a steady current flows. With reverse voltage they are pulled away from it. The current of a 1N4007 is a million times less in reverse than forwards at the same voltage.' });
  const es = [];
  const hs = [];
  for (let i = 0; i < 6; i++) { es.push(G.sphere(0.13, 8, 6).translate(0.5 + (i % 3) * 0.5, Y + (i < 3 ? 0.5 : -0.5), (i % 2 ? 0.5 : -0.4))); hs.push(G.sphere(0.13, 8, 6).translate(-0.5 - (i % 3) * 0.5, Y + (i < 3 ? 0.5 : -0.5), (i % 2 ? -0.5 : 0.4))); }
  b.add(car.part, G.merge(es), b.std('#6a9aff', { emissive: '#3060d0', rough: 0.3, name: 'electron' }));
  b.add(car.part, G.merge(hs), b.std('#ff7a6a', { emissive: '#d03020', rough: 0.3, name: 'hole' }));

  b.clip('forward', [
    { node: car.pivot, scale: [[0, [1, 1, 1]], [1.2, [0.35, 1, 1]], [2.4, [1, 1, 1]]] },
    { node: dz.pivot, scale: [[0, [1, 1, 1]], [1.2, [0.35, 1, 1]], [2.4, [1, 1, 1]]] },
  ]);
  b.clip('reverse', [
    { node: dz.pivot, scale: [[0, [1, 1, 1]], [1.2, [4.0, 1, 1]], [2.4, [1, 1, 1]]] },
    { node: car.pivot, scale: [[0, [1, 1, 1]], [1.2, [2.6, 1, 1]], [2.4, [1, 1, 1]]] },
  ]);
}

const shell = ['part_body', 'part_cathode_band'];
export const actions = [
  { id: 'forward', label: 'Forward bias (current flows)', description: 'The supply is connected with plus to the anode: the charges are pushed in to the junction and the depletion zone shrinks, so the current flows through the diode.', parts: ['part_charge_carriers', 'part_depletion_zone'], durationSec: 2.4, loop: true, reversible: true },
  { id: 'reverse', label: 'Reverse bias (current blocked)', description: 'The supply is connected the other way round: the charges are pulled away from the junction and the depletion zone widens, so no current can cross.', parts: ['part_charge_carriers', 'part_depletion_zone'], durationSec: 2.4, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the body open', description: 'Cuts the epoxy body and the band in half to show the little silicon chip, the p and n layers and the junction between them.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
