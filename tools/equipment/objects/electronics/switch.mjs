// Toggle switch on a plate, metres.
export const meta = { grade: '3-5', description: 'A switch on a base plate with two screw terminals. Flip the lever and the contact closes or opens, which lets current through or stops it.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Base plate', info: 'A block of insulating plastic that holds the metal parts apart.', fixed: true });
  b.add(base, G.rbox(0.1, 0.014, 0.05, 0.003), b.std('#d8d0bc', { rough: 0.5, name: 'bakelite' }), { p: [0, 0.007, 0] });
  const terms = b.part('terminals', root, { label: 'Terminals', info: 'Two screws where the wires attach.', fixed: true });
  for (const x of [-0.035, 0.035]) {
    b.add(terms, G.rcyl(0.008, 0.008, 0.0015, 16), 'brass', { p: [x, 0.0185, 0] });
    b.add(terms, G.box(0.011, 0.0016, 0.0022), 'black', { p: [x, 0.0215, 0] });
  }
  b.add(terms, G.rbox(0.014, 0.014, 0.014, 0.002), 'brass', { p: [0.035, 0.026, 0.0] });
  const lever = b.moving('lever', root, { at: [-0.035, 0.026, 0], label: 'Lever', info: 'A copper strip hinged to the left terminal. Down, it touches the right terminal and closes the circuit.' });
  b.add(lever.part, G.rbox(0.07, 0.004, 0.012, 0.001), 'copper', { p: [0, 0.026, 0] });
  b.add(lever.part, G.rcyl(0.008, 0.03, 0.003, 16), 'plastic:#d6232b', { p: [0.0, 0.043, 0], r: [0, 0, Math.PI / 2] });
  b.place(lever.pivot, { p: [-0.035, 0.026, 0], r: [0, 0, 0.95] });
  b.clip('flip', [{ node: lever.pivot, rotate: [[0, [0, 0, 0]], [0.5, [0, 0, -0.95]]] }]);
}

export const actions = [{ id: 'flip', label: 'Close it', description: 'The lever swings down onto the second terminal and closes the circuit.', parts: ['part_lever', 'part_terminals'], durationSec: 0.5, loop: false, reversible: true }];
