import { rodGeo } from '../../chem.mjs';
import { travelTrack } from '../../lab.mjs';

// Hydrogen fuel cell (proton exchange membrane) lighting a bulb, metres.
export const meta = {
  grade: '9-12',
  description: 'A hydrogen tank feeds one side of a layered fuel cell and air feeds the other. Protons cross the membrane, electrons take the wire through a bulb, and the two meet at the far side to make water. Cut it open to see the layers.',
};

const Y = 0.106;
const H = 0.18;
const DEPTH = 0.14;
const PLATE = 0.05;

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const base = b.part('base', root, { label: 'Base', info: 'A bench plate that carries the tank and the stack.', fixed: true });
  b.add(base, G.rbox(0.5, 0.016, 0.26, 0.004), 'iron', { p: [0, 0.008, 0.02] });

  const plate = (nm, label, info, c) => {
    const p = b.part(nm, root, { label, info });
    b.add(p, G.rbox(PLATE, H, DEPTH, 0.004), b.std('#58606b', { alpha: 0.5, rough: 0.35, metal: 0.2, double: true, name: 'plate' }), { p: [c, Y, 0] });
    // Serpentine gas channel on the front face
    const ch = [];
    for (let r = 0; r < 6; r++) {
      const y = Y - H / 2 + 0.025 + r * 0.026;
      ch.push(G.at(G.box(0.032, 0.006, 0.002), { p: [c, y, DEPTH / 2 + 0.001] }));
      if (r < 5) ch.push(G.at(G.box(0.006, 0.032, 0.002), { p: [c + (r % 2 ? -1 : 1) * 0.013, y + 0.013, DEPTH / 2 + 0.001] }));
    }
    b.add(p, G.merge(ch), b.std('#15171a', { rough: 0.6, name: 'channel' }));
    return p;
  };
  plate('anode_plate', 'Anode plate', 'A graphite plate with a winding channel cut in it. Hydrogen runs along the channel so that it meets the whole catalyst layer.', -0.051);
  plate('cathode_plate', 'Cathode plate', 'The same kind of plate on the air side. Oxygen from the air runs along its channel, and the water that forms drains away through it.', 0.051);

  const cat = (nm, label, info, c) => {
    const p = b.part(nm, root, { label, info });
    b.add(p, G.rbox(0.02, H - 0.02, DEPTH - 0.02, 0.003), b.std('#2d2f36', { alpha: 0.78, rough: 0.8, name: 'catalyst' }), { p: [c, Y, 0] });
    const speck = [];
    for (let i = 0; i < 30; i++) speck.push(G.at(G.sphere(0.0014, 6, 4), { p: [c + (c < 0 ? 0.0105 : -0.0105), Y - 0.07 + ((i * 37) % 30) * 0.0047, -0.055 + ((i * 53) % 30) * 0.0037] }));
    b.add(p, G.merge(speck), b.std('#c9ced6', { rough: 0.2, metal: 1, name: 'platinum' }));
    return p;
  };
  cat('anode_catalyst', 'Anode catalyst', 'A porous carbon layer dusted with platinum. The platinum splits each hydrogen molecule into two protons and two electrons.', -0.016);
  cat('cathode_catalyst', 'Cathode catalyst', 'Another platinum layer. Oxygen, protons and electrons meet here and make water.', 0.016);

  const mem = b.part('membrane', root, { label: 'Proton exchange membrane', info: 'A thin plastic sheet that lets protons through but blocks electrons and gas. Because the electrons cannot cross it, they must go round the outside wire, and that flow is the electric current.' });
  b.add(mem, G.rbox(0.012, H - 0.01, DEPTH - 0.01, 0.002), b.std('#e8b64a', { alpha: 0.85, rough: 0.25, double: true, name: 'membrane' }), { p: [0, Y, 0] });

  // Hydrogen tank, pipe and air inlet
  const tank = b.part('hydrogen_tank', root, { label: 'Hydrogen tank', info: 'Compressed hydrogen gas. Hydrogen is the fuel: it carries energy and releases it without any carbon dioxide.' });
  b.add(tank, G.at(G.profile([[0, -0.058], [0.026, -0.052], [0.04, -0.03], [0.04, 0.03], [0.026, 0.052], [0, 0.058]], { seg: 32, smooth: 3 }), { r: [0, 0, Math.PI / 2] }), b.std('#3b73d1', { rough: 0.35, coat: 0.7, metal: 0.3, name: 'tank' }), { p: [-0.205, 0.016 + 0.04, 0] });
  b.add(tank, G.text('H2', { size: 0.026, depth: 0.002, weight: 0.004 }), 'white', { p: [-0.205, 0.046, 0.0405] });
  b.add(tank, G.rcyl(0.01, 0.014, 0.002, 14), 'brass', { p: [-0.145, 0.056, 0], r: [0, 0, Math.PI / 2] });
  const pipe = b.part('hydrogen_pipe', root, { label: 'Hydrogen pipe', info: 'Carries hydrogen from the tank to the anode plate.' });
  const hp = [[-0.15, 0.056, 0], [-0.125, 0.056, 0], [-0.105, 0.1, 0], [-0.0765, Y, 0]];
  b.add(pipe, G.sweep(hp, 0.0055, { seg: 20, radial: 8 }), 'steel');
  const air = b.part('air_inlet', root, { label: 'Air inlet', info: 'Air goes in here. Oxygen is a fifth of the air, which is plenty, and the nitrogen simply passes through.' });
  const ap = [[0.15, 0.13, 0], [0.12, 0.12, 0], [0.1, Y, 0], [0.0765, Y, 0]];
  b.add(air, G.sweep(ap, 0.0055, { seg: 20, radial: 8 }), 'steel');
  b.add(air, G.at(G.cone(0.016, 0.03, 16), { p: [0.158, 0.131, 0], r: [0, 0, Math.PI / 2 + 0.1] }), 'steel');
  b.add(air, G.text('AIR', { size: 0.016, depth: 0.002, weight: 0.0026 }), 'white', { p: [0.17, 0.15, 0] });

  // Circuit
  const bulbP = b.part('bulb', root, { label: 'Light bulb', info: 'The load. The current from the cell heats the filament until it glows, which shows that the cell is doing work.' });
  b.add(bulbP, G.cyl(0.009, 0.011, Y + H / 2 - 0.196 + 0.07, 12), 'woodDark', { p: [0, 0.196 + 0.0345, 0] });
  b.add(bulbP, G.rcyl(0.014, 0.022, 0.003, 18), 'brass', { p: [0, 0.274, 0] });
  b.add(bulbP, G.at(G.sphere(0.034, 28, 18), { s: [1, 1.1, 1] }), b.mat('glass!'), { p: [0, 0.322, 0] });
  b.add(bulbP, G.torus(0.008, 0.0012, 6, 16, Math.PI * 1.8), b.std('#ffd24a', { emissive: '#ff9a20', rough: 0.4, name: 'filament' }), { p: [0, 0.322, 0] });
  b.add(bulbP, rodGeo([-0.006, 0.28, 0], [-0.007, 0.318, 0], 0.0008, 6), 'steel');
  b.add(bulbP, rodGeo([0.006, 0.28, 0], [0.007, 0.318, 0], 0.0008, 6), 'steel');
  const gpv = b.group('pivot_bulb_glow', root, { p: [0, 0.322, 0], s: 0.001 });
  const glow = b.part('bulb_glow', gpv, { label: 'Glow', info: 'Light and heat from the filament.' });
  b.add(glow, G.sphere(0.07, 20, 14), b.std('#ffe28a', { emissive: '#ffd24a', alpha: 0.32, rough: 1, double: true, name: 'glow' }));
  const wires = b.part('wires', root, { label: 'Wires', info: 'Copper wire from the anode plate, through the bulb and back to the cathode plate. Electrons run this way, from the hydrogen side to the oxygen side.' });
  b.add(wires, G.sweep([[-0.051, 0.196, 0], [-0.051, 0.235, 0], [-0.03, 0.262, 0], [-0.011, 0.272, 0]], 0.0022, { seg: 16, radial: 6 }), b.std('#1b1c1f', { rough: 0.7, name: 'wire_black' }));
  b.add(wires, G.sweep([[0.051, 0.196, 0], [0.051, 0.235, 0], [0.03, 0.262, 0], [0.011, 0.272, 0]], 0.0022, { seg: 16, radial: 6 }), b.std('#d6232b', { rough: 0.7, name: 'wire_red' }));

  // Water outlet
  const out = b.part('water_outlet', root, { label: 'Water outlet', info: 'The only waste is water. It leaves through the cathode plate and drips into a small dish.' });
  b.add(out, G.sweep([[0.051, 0.06, 0.07], [0.051, 0.06, 0.1], [0.051, 0.05, 0.12]], 0.005, { seg: 8, radial: 8 }), 'steel');
  b.add(out, G.profile([[0, 0.016], [0.026, 0.016], [0.032, 0.03], [0.034, 0.034]], { seg: 24, smooth: 2 }), b.mat('glass!'), { p: [0.051, 0, 0.122] });
  b.add(out, G.profile([[0, 0.018], [0.027, 0.018], [0.028, 0.022], [0, 0.022]], { seg: 24 }), b.mat('liquid:#8fc6ee'), { p: [0.051, 0, 0.122] });
  const drop = b.moving('water_drop', root, { at: [0.051, 0.045, 0.122], label: 'Water drop', info: 'A drop of the water the cell makes: two hydrogens and an oxygen.' });
  b.add(drop.part, G.sphere(0.0045, 10, 8), b.std('#bfe6ff', { alpha: 0.85, rough: 0.05, name: 'drop' }), { p: [0.051, 0.045, 0.122] });
  b.place(drop.pivot, { p: [0.051, 0.045, 0.122], s: 0.001 });

  // Particles
  const swarm = (nm, label, info, n, pts, build) => {
    const part = b.part(nm, root, { label, info });
    const pvs = Array.from({ length: n }, (_, i) => {
      const path = pts(i);
      const pv = b.group(`pivot_${nm}_${i}`, part, { p: path[0], s: 0.001 });
      build(pv);
      return { pv, path };
    });
    return pvs;
  };
  const pair = (color, name, r) => (pv) => {
    const m = b.std(color, { rough: 0.3, coat: 0.6, name });
    b.add(pv, G.sphere(r, 12, 8), m, { p: [0, r * 0.8, 0] });
    b.add(pv, G.sphere(r, 12, 8), m, { p: [0, -r * 0.8, 0] });
  };
  const zs = [0, 0.03, -0.03];
  const ys = [0.0, -0.04, 0.04];
  const h2 = swarm('hydrogen_molecules', 'Hydrogen molecules', 'Pairs of hydrogen atoms (H2) flow along the anode channel towards the catalyst.', 3, (i) => [[-0.1, Y + ys[i], zs[i]], [-0.076, Y + ys[i], zs[i]], [-0.026, Y + ys[i], zs[i]]], pair('#f4f4f2', 'h2', 0.0055));
  const o2 = swarm('oxygen_molecules', 'Oxygen molecules', 'Pairs of oxygen atoms (O2) from the air flow along the cathode channel.', 3, (i) => [[0.1, Y + ys[i], zs[i]], [0.076, Y + ys[i], zs[i]], [0.026, Y + ys[i], zs[i]]], pair('#d6322d', 'o2', 0.0068));
  const pr = swarm('protons', 'Protons', 'Each hydrogen molecule splits into two protons and two electrons. The protons are the only particles that can cross the membrane.', 3, (i) => [[-0.02, Y - ys[i] - 0.02, -zs[i] * 0.8], [0.02, Y - ys[i] - 0.02, -zs[i] * 0.8]], (pv) => b.add(pv, G.sphere(0.0062, 12, 8), b.std('#ffb02e', { emissive: '#ff9a10', rough: 0.4, name: 'proton' })));

  const track = (list, dur, steps = 36) => list.map(({ pv, path }, i) => travelTrack(pv, path, { phase: i / list.length, dur, steps }));
  const dropKeys = { scale: [[0, [0.001, 0.001, 0.001]]], move: [[0, [0, 0, 0]]] };
  for (let t = 0.2; t < 3; t += 1) {
    dropKeys.scale.push([t, [0.001, 0.001, 0.001]], [t + 0.01, [1, 1, 1]], [t + 0.45, [1, 1, 1]], [t + 0.46, [0.001, 0.001, 0.001]]);
    dropKeys.move.push([t, [0, 0, 0]], [t + 0.45, [0, -0.026, 0]], [t + 1, [0, 0, 0]]);
  }
  dropKeys.scale.push([3, [0.001, 0.001, 0.001]]);
  dropKeys.move.push([3, [0, 0, 0]]);
  b.clip('proton_flow', [...track(pr, 2, 24)]);
  b.clip('supply_gases', [...track(h2, 3), ...track(o2, 3)]);
  b.clip('run', [...track(h2, 3), ...track(o2, 3), ...track(pr, 3), { node: drop.pivot, ...dropKeys }, { node: gpv, scale: [[0, [1, 1, 1]], [3, [1, 1, 1]]] }]);
}

const shell = ['part_anode_plate', 'part_cathode_plate'];
export const actions = [
  { id: 'run', label: 'Run the fuel cell', description: 'Hydrogen and air flow in, protons cross the membrane, electrons run through the wire and light the bulb, and water drips out of the cathode side.', parts: ['part_hydrogen_molecules', 'part_oxygen_molecules', 'part_protons', 'part_bulb', 'part_wires', 'part_water_drop'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_wires', params: { speed: 0.18, path: [[-0.051, 0.196, 0], [-0.051, 0.235, 0], [-0.03, 0.262, 0], [0.03, 0.262, 0], [0.051, 0.235, 0], [0.051, 0.196, 0]] } }, { id: 'glow_pulse', part: 'part_bulb' }] },
  { id: 'proton_flow', label: 'Protons cross', description: 'Protons drift from the hydrogen side, through the yellow membrane, to the oxygen side. Nothing else can get through it.', parts: ['part_protons', 'part_membrane'], durationSec: 2, loop: true, reversible: true },
  { id: 'supply_gases', label: 'Feed the gases', description: 'Hydrogen molecules flow in from the tank on the left and oxygen molecules from the air on the right, each along its own channel.', parts: ['part_hydrogen_molecules', 'part_oxygen_molecules', 'part_hydrogen_pipe', 'part_air_inlet'], durationSec: 3, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the two plates open to show the catalyst layers and the membrane between them.', parts: [...shell, 'part_anode_catalyst', 'part_cathode_catalyst', 'part_membrane'], params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
