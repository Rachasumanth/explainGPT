import { glassWall, liquidIn } from '../../recipes.mjs';

// Daniell cell: zinc in zinc sulfate, copper in copper sulfate, a salt bridge between them and a voltmeter, metres.
export const meta = {
  grade: '9-12',
  description: 'Two beakers joined by a salt bridge: a zinc strip in zinc sulfate and a copper strip in blue copper sulfate, wired through a voltmeter. Close the circuit and the needle swings to about 1.1 volts while the zinc wears away and copper plates onto the other strip.',
};

const R = 0.045;
const H = 0.1;
const XZ = -0.1;
const XC = 0.1;
const prof = [[0, 0], [R - 0.003, 0], [R, 0.003], [R + 0.001, H - 0.004], [R + 0.004, H - 0.002], [R + 0.0045, H]];
const BR = [[XZ + 0.03, 0.06, 0], [XZ + 0.03, 0.17, 0], [XZ + 0.07, 0.19, 0], [XC - 0.07, 0.19, 0], [XC - 0.03, 0.17, 0], [XC - 0.03, 0.06, 0]];
const ELECTRON_PATH = [[XZ - 0.02, 0.17, 0], [XZ - 0.03, 0.19, 0.05], [-0.04, 0.095, 0.1], [0.04, 0.095, 0.1], [XC + 0.03, 0.19, 0.05], [XC + 0.02, 0.17, 0]];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Base', info: 'A plate that holds the two beakers and the meter.', fixed: true });
  b.add(base, G.rbox(0.44, 0.016, 0.22, 0.004), 'iron', { p: [0, 0.008, 0.02] });

  for (const [x, nm, label, info, color] of [
    [XZ, 'zinc', 'Zinc half-cell', 'A beaker of zinc sulfate solution. It is colourless. Zinc atoms lose electrons here, so this is the negative electrode, the anode.', '#dcecf2'],
    [XC, 'copper', 'Copper half-cell', 'A beaker of copper sulfate solution, which is blue because of the copper ions. Copper ions gain electrons here, so this is the positive electrode, the cathode.', '#3a86d6'],
  ]) {
    const g = b.part(`${nm}_beaker`, root, { label, info });
    glassWall(b, g, { profile: prof, at: [x, 0.016, 0] });
    const s = b.part(`${nm}_solution`, root, { label: nm === 'zinc' ? 'Zinc sulfate solution' : 'Copper sulfate solution', info: nm === 'zinc' ? 'Colourless. It slowly fills with zinc ions as the strip dissolves.' : 'Blue. The blue fades as copper ions leave the solution and become solid copper.' });
    liquidIn(b, s, { profile: prof, h: H, color, level: 0.78, at: [x, 0.016, 0] });
  }

  const strip = (nm, label, info, x, mat, w) => {
    const m = b.moving(`${nm}_electrode`, root, { at: [x, 0.09, 0], label, info });
    b.add(m.part, G.rbox(0.028, 0.13, 0.003, 0.0008), mat, { p: [x, 0.09, 0] });
    return m;
  };
  const zinc = strip('zinc', 'Zinc electrode', 'A strip of zinc. Each zinc atom that leaves the strip as an ion leaves two electrons behind, so the strip gets thinner and the electrons go round the wire.', XZ - 0.012, b.std('#9aa3ad', { rough: 0.45, metal: 1, name: 'zinc' }));
  const copper = strip('copper', 'Copper electrode', 'A strip of copper. Copper ions in the solution take electrons from it and settle on it as new copper, so it gets thicker.', XC + 0.012, 'copper');

  const bridge = b.part('salt_bridge', root, { label: 'Salt bridge', info: 'A bent tube of salt gel that links the two solutions. Ions move through it to keep both beakers electrically balanced. Without it the current stops after a moment.' });
  b.add(bridge, G.sweep(BR, 0.0095, { seg: 40, radial: 12 }), b.mat('glass!'));
  b.add(bridge, G.sweep(BR, 0.0075, { seg: 40, radial: 10 }), b.std('#efe3b8', { rough: 0.7, alpha: 0.9, name: 'gel' }));
  for (const x of [XZ + 0.03, XC - 0.03]) b.add(bridge, G.sphere(0.0085, 10, 8), 'white', { p: [x, 0.06, 0], s: [1, 0.6, 1] });

  const ion = (name, label, info, color, charge, pathPts) => {
    const part = b.part(name, root, { label, info });
    const pvs = [];
    for (let i = 0; i < 3; i++) {
      const pv = b.group(`pivot_${name}_${i}`, part, { p: pathPts[0], s: 0.001 });
      b.add(pv, G.sphere(0.0058, 12, 8), b.std(color, { emissive: color, rough: 0.4, name }));
      pvs.push(pv);
    }
    return pvs;
  };
  const along = (pts, t) => {
    const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]));
    const total = lens.reduce((a, c) => a + c, 0);
    let d = t * total;
    for (let i = 0; i < lens.length; i++) { if (d <= lens[i] || i === lens.length - 1) { const f = Math.min(1, d / lens[i]); return pts[i].map((v, k) => v + (pts[i + 1][k] - v) * f); } d -= lens[i]; }
    return pts.at(-1);
  };
  const rev = [...BR].reverse();
  const cations = ion('bridge_cations', 'Positive ions', 'Positive ions, such as zinc and potassium, drift through the bridge towards the copper beaker.', '#ff8a3d', '+', BR);
  const anions = ion('bridge_anions', 'Negative ions', 'Negative ions, such as sulfate, drift the other way, towards the zinc beaker. The two flows together keep each beaker neutral.', '#46b8ff', '-', rev);

  // Voltmeter
  const meter = b.part('voltmeter', root, { label: 'Voltmeter', info: 'Measures the push of the cell. A zinc and copper cell reads about 1.1 volts at the start, and the reading falls as the reactants are used up.' });
  b.add(meter, G.rbox(0.15, 0.075, 0.06, 0.008), b.std('#2f3540', { rough: 0.5, coat: 0.4, name: 'meter' }), { p: [0, 0.0535, 0.1] });
  b.add(meter, G.rbox(0.13, 0.05, 0.004, 0.002), b.std('#f4f2ea', { rough: 0.6, name: 'dial' }), { p: [0, 0.058, 0.1318] });
  const ticks = [];
  for (let i = 0; i <= 10; i++) { const a = (60 - i * 12) * Math.PI / 180; const l = i % 5 === 0 ? 0.008 : 0.0045; ticks.push(G.at(G.box(0.0014, l, 0.0006), { p: [Math.sin(-a) * (0.043 - l / 2), 0.035 + Math.cos(a) * (0.043 - l / 2) + 0.0, 0.1336], r: [0, 0, a] })); }
  b.add(meter, G.merge(ticks), 'black');
  [['0', 60], ['1', 0], ['2', -60]].forEach(([t, d]) => { const a = (d * Math.PI) / 180; b.add(meter, G.text(t, { size: 0.007, depth: 0.0006, weight: 0.001 }), 'black', { p: [-Math.sin(a) * 0.034, 0.035 + Math.cos(a) * 0.034 - 0.0035, 0.1336] }); });
  b.add(meter, G.text('V', { size: 0.012, depth: 0.0008, weight: 0.0017 }), 'black', { p: [0, 0.0715, 0.1336] });
  for (const [x, c] of [[-0.04, '#1b1c1f'], [0.04, '#d6232b']]) b.add(meter, G.rcyl(0.006, 0.01, 0.002, 12), b.std(c, { rough: 0.4, name: 'post' }), { p: [x, 0.095, 0.1] });

  const needle = b.moving('needle', root, { at: [0, 0.035, 0.1345], label: 'Needle', info: 'Rests at zero. When the circuit is closed it swings to the voltage of the cell.' });
  b.add(needle.part, G.at(G.extrudeB([[-0.0012, 0], [0.0012, 0], [0, 0.04]], 0.0008, { bevel: 0.0002 }), { p: [0, 0.035, 0.1345] }), b.std('#d6232b', { rough: 0.4, name: 'needle' }));
  b.add(needle.part, G.cyl(0.003, 0.003, 0.002, 12), 'black', { p: [0, 0.035, 0.1345], r: [Math.PI / 2, 0, 0] });
  const rest = (60 * Math.PI) / 180;
  b.place(needle.pivot, { p: [0, 0.035, 0.1345], r: [0, 0, rest] });

  const wires = b.part('wires', root, { label: 'Wires', info: 'Electrons travel along the wire from the zinc to the copper, through the meter. That flow of electrons is the current.' });
  b.add(wires, G.sweep([[XZ - 0.012, 0.15, 0], [XZ - 0.03, 0.19, 0.04], [-0.05, 0.12, 0.1], [-0.04, 0.095, 0.1]], 0.0022, { seg: 16, radial: 6 }), b.std('#1b1c1f', { rough: 0.7, name: 'wire_black' }));
  b.add(wires, G.sweep([[XC + 0.012, 0.15, 0], [XC + 0.03, 0.19, 0.04], [0.05, 0.12, 0.1], [0.04, 0.095, 0.1]], 0.0022, { seg: 16, radial: 6 }), b.std('#d6232b', { rough: 0.7, name: 'wire_red' }));

  const off = [0.001, 0.001, 0.001];
  const T = 6;
  const ionTrack = (pvs, pts, reverse) => pvs.map((pv, i) => {
    const phase = i / 3;
    const move = [];
    const scale = [];
    const N = 36;
    for (let k = 0; k <= N; k++) {
      const u = (k / N + phase) % 1;
      const t = (k / N) * 3;
      const p = along(pts, u);
      move.push([t, p.map((v, c) => v - pts[0][c])]);
      scale.push([t, u < 0.06 || u > 0.94 ? off : [1, 1, 1]]);
    }
    return { node: pv, move, scale };
  });
  // one lap per 3 seconds; a wrapped sample is hidden by its scale
  b.clip('ion_flow', [...ionTrack(cations, BR), ...ionTrack(anions, rev)]);
  const swing = (-66 * Math.PI) / 180;
  b.clip('run', [
    { node: needle.pivot, rotate: [[0, [0, 0, 0]], [0.5, [0, 0, 0]], [1.0, [0, 0, swing * 1.35]], [1.4, [0, 0, swing * 0.9]], [1.8, [0, 0, swing * 1.05]], [2.2, [0, 0, swing]], [T, [0, 0, swing * 0.96]]] },
    { node: zinc.pivot, scale: [[0, [1, 1, 1]], [0.5, [1, 1, 1]], [T, [0.55, 1, 1]]] },
    { node: copper.pivot, scale: [[0, [1, 1, 1]], [0.5, [1, 1, 1]], [T, [1.5, 1, 1.4]]] },
  ]);
  b.clip('read_voltage', [{ node: needle.pivot, rotate: [[0, [0, 0, 0]], [0.5, [0, 0, swing]], [1.5, [0, 0, swing]], [2, [0, 0, 0]]] }]);
}

const shell = ['part_zinc_beaker', 'part_copper_beaker', 'part_zinc_solution', 'part_copper_solution'];
export const actions = [
  { id: 'run', label: 'Close the circuit', description: 'The needle swings to about 1.1 volts. The zinc strip gets thinner as it dissolves, the copper strip gets thicker as copper plates onto it, and electrons flow round the wire.', parts: ['part_needle', 'part_zinc_electrode', 'part_copper_electrode', 'part_wires'], durationSec: 6, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'electron_flow', part: 'part_wires', params: { speed: 0.14, path: ELECTRON_PATH } }] },
  { id: 'ion_flow', label: 'Ions in the bridge', description: 'Positive ions move through the salt bridge towards the copper beaker and negative ions move towards the zinc beaker, which keeps both solutions neutral.', parts: ['part_salt_bridge', 'part_bridge_cations', 'part_bridge_anions'], durationSec: 3, loop: true, reversible: true },
  { id: 'read_voltage', label: 'Read the voltage', description: 'The needle jumps to the cell voltage and falls back, so you can read the 1.1 volts of the zinc and copper pair.', parts: ['part_voltmeter', 'part_needle'], durationSec: 2, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_voltmeter' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices both beakers open to show the strips and the ends of the salt bridge in the solutions.', parts: [...shell, 'part_zinc_electrode', 'part_copper_electrode', 'part_salt_bridge'], params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
