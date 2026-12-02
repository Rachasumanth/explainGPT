// A 2N2222-style NPN transistor in a TO-92 plastic case, one unit is a millimetre: 5 mm across and 5 mm tall with three 0.5 mm legs.
// The silicon die is about 1 mm wide, drawn at true size, and its three layers are only a few micrometres thick, drawn much thicker.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'An NPN transistor in a black plastic TO-92 case with three legs, emitter, base and collector. Inside is a tiny silicon chip with three layers, n-p-n. A small current into the base switches on a much bigger current from the collector to the emitter. Switch it on, or cut the case open.',
};

export async function build(b) {
  const { G } = b;
  b.root.setTranslation([0, 0.008, 0]);
  const body = b.part('case', b.root, { label: 'Plastic case', info: 'A black epoxy case, round at the back and flat on the front, which is where the type number is printed. The flat face has the legs below it. With the flat face towards you and the legs pointing down, the legs from the left are usually emitter, base and collector, but it varies with the type, so check the data sheet.' });
  b.add(body, G.at(G.cyl(2.5, 2.5, 5, 28, false), { p: [0, 7.5, 0] }), b.std('#26262a', { rough: 0.5, coat: 0.3, double: true, name: 'epoxy' }));
  b.add(body, G.at(G.hemi(2.5, 24, 6), { p: [0, 10, 0] }), b.std('#26262a', { rough: 0.5, coat: 0.3, double: true, name: 'epoxy' }));
  b.add(body, G.text('2N2222', { size: 0.95, depth: 0.1, weight: 0.12 }), b.std('#d8dce0', { rough: 0.5, name: 'print' }), { p: [0, 8.2, 2.5] });
  const e = b.part('emitter_lead', b.root, { label: 'Emitter (E)', info: 'The lead the main current leaves by, in an NPN transistor. It connects to the n-type emitter layer, which sends electrons into the base. In a circuit it usually goes to the lowest voltage, ground. The arrow on the transistor symbol is on this lead and points the way the current goes.' });
  b.add(e, G.cyl(0.25, 0.25, 15, 8), 'steel', { p: [-1.27, -0.5, 0] });
  const ba = b.part('base_lead', b.root, { label: 'Base (B)', info: 'The control lead. A very small current into the base, about a hundredth to a thousandth of the main current, lets a much bigger current flow between collector and emitter. The base voltage needs to be about 0.6 volt above the emitter to turn on. This is the switch and the amplifier.' });
  b.add(ba, G.cyl(0.25, 0.25, 15, 8), 'steel', { p: [0, -0.5, 0] });
  const c = b.part('collector_lead', b.root, { label: 'Collector (C)', info: 'The lead the main current comes in by, joined to the n-type collector layer. The collector is the biggest layer, and is also connected to the metal tab on the bottom of the die which carries away heat. It is usually joined to the higher voltage through the load, such as a lamp or a relay.' });
  b.add(c, G.cyl(0.25, 0.25, 15, 8), 'steel', { p: [1.27, -0.5, 0] });

  const D = 7.4;
  const ce = b.part('collector_layer', b.root, { label: 'N layer: collector', info: 'The bottom layer of the chip, made of n-type silicon with extra free electrons. It is lightly doped and thick, so it can stand a high voltage. It collects the electrons that cross the base.' });
  b.add(ce, G.rbox(1.6, 0.7, 1.6, 0.05), b.std('#4a78d8', { rough: 0.35, coat: 0.5, name: 'n_collector' }), { p: [0, D - 0.7, 0] });
  const bs = b.part('base_layer', b.root, { label: 'P layer: base', info: 'A very thin layer of p-type silicon between the two n layers, a few micrometres thick, which is the secret of the transistor. A small current in the base lets electrons from the emitter cross it and be collected, since the layer is so thin that most of them pass right through, instead of falling into the holes there.' });
  b.add(bs, G.rbox(1.6, 0.18, 1.6, 0.03), b.std('#d85a4a', { rough: 0.35, coat: 0.5, name: 'p_base' }), { p: [0, D - 0.26, 0] });
  const em = b.part('emitter_layer', b.root, { label: 'N layer: emitter', info: 'The top layer, heavily doped n-type silicon with a lot of electrons. It sends them into the base when the base-emitter junction is forward biased. Together the three layers form two diodes back to back, n-p and p-n.' });
  b.add(em, G.rbox(1.0, 0.4, 1.0, 0.04), b.std('#3a58b8', { rough: 0.35, coat: 0.5, name: 'n_emitter' }), { p: [0, D + 0.03, 0] });
  const wr = b.part('bond_wires', b.root, { label: 'Bond wires', info: 'Gold wires thinner than a hair, 25 micrometres, that are welded from the pads on the chip to the tops of the base and emitter leads. They are put on by a machine at several wires a second. The collector is joined to its lead through the bottom of the chip.' });
  b.add(wr, G.merge([G.sweep([[0.3, D + 0.3, 0], [-0.4, D + 1.2, 0], [-1.2, 4.0, 0]], 0.05, { seg: 8, radial: 4 }), G.sweep([[0.6, D - 0.2, 0.3], [0.4, D + 0.9, 0.2], [0, 4.2, 0]], 0.05, { seg: 8, radial: 4 })]), 'gold');
  const ch = b.moving('current_path', b.root, { at: [0, D, 0], label: 'Current from collector to emitter', info: 'The path of the main current once the base current has opened the way. A small current in the base, a few tenths of a milliampere, lets the transistor pass a collector current of 50 to 800 milliamperes, over a hundred times more, which is amplification. With the base current off, there is nearly no current, so it is also a switch.' });
  b.add(ch.part, G.sweep([[0, D - 1.0, 0.0], [0, D - 0.2, 0], [0, D + 0.3, 0], [0, D + 1.1, 0]], 0.18, { seg: 6, radial: 8 }), b.std('#ffd24a', { emissive: '#ffb020', alpha: 0.85, rough: 0.4, name: 'current' }));
  b.place(ch.pivot, { p: [0, D, 0], s: 0.001 });
  b.clip('switch_on', [{ node: ch.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

const shell = ['part_case'];
export const actions = [
  { id: 'switch_on', label: 'Switch it on', description: 'A small current into the base turns the transistor on, and a bright path of current appears from the collector, through the base layer, to the emitter. Play it backwards to switch it off.', parts: ['part_current_path', 'part_base_lead', 'part_collector_layer', 'part_emitter_layer'], durationSec: 0.8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'base_glow', label: 'Show the base current', description: 'The thin base layer and the base lead glow, to show the small current that controls the big one.', parts: ['part_base_layer', 'part_base_lead'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_base_layer' }] },
  { id: 'cutaway', label: 'Cut the case open', description: 'Cuts the plastic case in half to show the chip of silicon with its three layers, collector, base and emitter, and the gold wires.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
