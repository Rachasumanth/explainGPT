import { helix } from '../../mech.mjs';

// Single-phase step-down transformer, one unit is a centimetre. Two coils on a laminated iron ring: 20 turns on the
// primary and 10 on the secondary, so the voltage halves.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A transformer: a laminated iron core with a primary coil of many turns on one leg and a secondary coil of fewer turns on the other. An alternating current in the primary makes a changing magnetic flux in the core, which induces a smaller voltage in the secondary.',
};

const LEG_X = 9;
const Y0 = 2.6; // top of the base board
const CY = Y0 + 6;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Base', info: 'A board that holds the core and the terminals.', fixed: true });
  b.add(base, G.rbox(40, 2.2, 16, 0.6), 'woodDark', { p: [0, 1.1, 0] });
  b.add(base, G.text('PRIMARY 230 V', { size: 1.2, depth: 0.1, weight: 0.2 }), 'brass', { p: [-12, 1.1, 8.05] });
  b.add(base, G.text('SECONDARY 115 V', { size: 1.2, depth: 0.1, weight: 0.2 }), 'brass', { p: [12, 1.1, 8.05] });

  const core = b.part('core', root, { label: 'Iron core', info: 'Thin sheets of silicon steel stacked and varnished. Iron guides the magnetic flux round the ring, and the thin sheets stop currents circling inside the iron and wasting energy as heat.' });
  const ring = G.extrudeB([[-12, 0], [12, 0], [12, 22], [-12, 22]], 5.4, { bevel: 0.3, holes: [[[-6, 4], [-6, 18], [6, 18], [6, 4]]] });
  b.add(core, G.at(ring, { p: [0, Y0, 0] }), b.std('#8a919a', { metal: 1, rough: 0.35, name: 'lamination' }));
  const lines = [];
  for (let y = 0.6; y < 22; y += 0.9) lines.push(G.at(G.box(24.1, 0.08, 0.1), { p: [0, Y0 + y, 2.72] }));
  b.add(core, G.merge(lines), b.std('#4b5058', { metal: 0.8, rough: 0.6, name: 'lamination_gap' }));
  const clamp = b.part('clamps', root, { label: 'Core clamps', info: 'Steel bars and bolts that press the sheets together.' });
  b.add(clamp, G.merge([0.7, 21.3].map((y) => G.at(G.rbox(25, 1, 6.2, 0.3), { p: [0, Y0 + y, 0] }))), 'iron');
  b.add(clamp, G.merge([-10.5, 10.5].flatMap((x) => [0.7, 21.3].map((y) => G.at(G.cyl(0.45, 0.45, 0.4, 6), { p: [x, Y0 + y + (y > 10 ? 0.7 : -0.7), 3.1] })))), 'steel');

  const coilPart = (name, label, info, x, turns, wire, color) => {
    const p = b.part(name, root, { label, info });
    b.add(p, G.profile([[4.2, 0], [4.2, 10]], { seg: 28 }), b.std('#2a2c30', { rough: 0.7, double: true, name: 'bobbin' }), { p: [x, CY, 0] });
    for (const dy of [0, 9.6]) b.add(p, G.profile([[4.1, 0], [5.7, 0], [5.7, 0.4], [4.1, 0.4]], { seg: 28 }), b.std('#2a2c30', { rough: 0.7, name: 'flange' }), { p: [x, CY + dy, 0] });
    const step = 8 / turns;
    for (let i = 0; i < turns; i++) b.add(p, G.torus(4.75, wire, 6, 28), color, { p: [x, CY + 1 + step * (i + 0.5), 0], r: [Math.PI / 2, 0, 0] });
    return p;
  };
  coilPart('primary_coil', 'Primary coil', 'The input winding: 20 turns of thin copper wire. The alternating current in it makes the changing magnetic flux.', -LEG_X, 20, 0.2, 'copper');
  coilPart('secondary_coil', 'Secondary coil', 'The output winding: 10 turns of thicker wire. The changing flux induces a voltage in it, half the input because it has half the turns.', LEG_X, 10, 0.4, b.std('#d98a3d', { metal: 1, rough: 0.35, name: 'enamel_wire' }));

  const term = b.part('terminals', root, { label: 'Terminals', info: 'Four brass screw terminals: two for the supply on the left, two for the load on the right.' });
  for (const [x, c] of [[-16, '#d6453d'], [-13.5, '#1b1c1f'], [13.5, '#d6453d'], [16, '#1b1c1f']]) {
    b.add(term, G.rcyl(1, 1.2, 0.25, 14), 'brass', { p: [x, 2.8, 5.2] });
    b.add(term, G.rcyl(0.55, 0.5, 0.15, 12), b.std(c, { rough: 0.5, name: 'knob' }), { p: [x, 3.6, 5.2] });
  }
  const leads = b.part('leads', root, { label: 'Leads', info: 'Wires from the coil ends to the terminals.' });
  b.add(leads, G.sweep([[-LEG_X - 4.7, Y0 + 7.5, 1], [-13, Y0 + 5, 4], [-16, 3.2, 5.2]], 0.2, { seg: 14, radial: 6 }), 'copper');
  b.add(leads, G.sweep([[-LEG_X - 4.7, Y0 + 3.5, -1], [-12, Y0 + 2, 3], [-13.5, 3.2, 5.2]], 0.2, { seg: 14, radial: 6 }), 'copper');
  b.add(leads, G.sweep([[LEG_X + 4.7, Y0 + 7.5, 1], [13, Y0 + 5, 4], [13.5, 3.2, 5.2]], 0.3, { seg: 14, radial: 6 }), 'copper');
  b.add(leads, G.sweep([[LEG_X + 4.7, Y0 + 3.5, -1], [14, Y0 + 2, 3], [16, 3.2, 5.2]], 0.3, { seg: 14, radial: 6 }), 'copper');

  // A glowing ring that hints at the flux: scaled to nothing until the action starts
  const flux = b.group('pivot_flux', root, { p: [0, Y0 + 11, 0], s: [0.001, 0.001, 0.001] });
  const fp = b.part('flux', flux, { label: 'Magnetic flux', info: 'The changing magnetic field that carries energy round the core from the primary to the secondary.' });
  b.add(fp, G.sweep([[-9, -8.5, 0], [9, -8.5, 0], [9, 8.5, 0], [-9, 8.5, 0]], 0.35, { seg: 60, radial: 8, closed: true }), b.std('#7fd1ff', { emissive: '#4fb4ff', alpha: 0.8, rough: 0.4, double: true, name: 'flux' }), { p: [0, 0, 3.3] });
  b.clip('show_flux', [{ node: flux, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

const m = (p) => p.map((v) => v / 100);
const primaryPath = helix(4.9, 8, 4, 0, 10).map(([x, y, z]) => m([x - LEG_X, y + CY + 1, z]));
const secondaryPath = helix(4.9, 8, 4, 0, 10).map(([x, y, z]) => m([x + LEG_X, y + CY + 1, z]));
const fluxPath = [[-9, Y0 + 2, 0], [9, Y0 + 2, 0], [9, Y0 + 20, 0], [-9, Y0 + 20, 0]].map(m);
const shell = ['part_primary_coil', 'part_secondary_coil'];

export const actions = [
  { id: 'energise', label: 'Connect to supply', description: 'Alternating current in the primary coil magnetises the core. The core glows and the flux circles the ring.', parts: ['part_primary_coil', 'part_core', 'part_flux'], durationSec: 1.6, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'glow_pulse', part: 'part_core' }, { id: 'electron_flow', part: 'part_primary_coil', params: { path: primaryPath, speed: 0.35 } }] },
  { id: 'show_flux', label: 'Show magnetic flux', description: 'A loop of flux runs round the iron core, through both coils.', parts: ['part_flux', 'part_core'], durationSec: 0.8, loop: false, reversible: true, effects: [{ id: 'electron_flow', part: 'part_core', params: { path: fluxPath, speed: 0.25 } }] },
  { id: 'induce', label: 'Induced current', description: 'The changing flux drives current round the secondary coil. It has half as many turns, so the voltage is half.', parts: ['part_secondary_coil', 'part_terminals'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_secondary_coil', params: { path: secondaryPath, speed: 0.35 } }, { id: 'glow_pulse', part: 'part_secondary_coil' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the two coils to show the iron legs they are wound on.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
