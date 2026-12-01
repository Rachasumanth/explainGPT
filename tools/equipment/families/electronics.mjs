import { G, ax } from '../kit.mjs';
import { helixPoints } from '../shapes.mjs';

const base = { category: 'electronics', subjects: ['physics'], grade: '6-8' };
const colors = (names) => ax(names.map((n) => [n, n, n]));

const battery = {
  ...base, id: 'battery', name: 'Battery', count: 28, tags: ['battery', 'cell', 'voltage', 'power', 'dc', 'terminal'], effects: ['electron_flow', 'spark_arc'],
  axes: {
    kind: ax([['aa', 'AA cell', [0.0072, 0.05, 'plastic:#c9a227']], ['aaa', 'AAA cell', [0.005, 0.044, 'plastic:#2a7bc9']], ['d', 'D cell', [0.0167, 0.061, 'plastic:#3a3a3d']], ['c', 'C cell', [0.0131, 0.05, 'plastic:#2f9e6a']], ['coin', 'coin cell', [0.01, 0.0032, 'chrome']], ['pp3', '9 V battery', [0.0, 0.0, 'plastic:#222']]]),
    series: ax([['x1', 'single', 1], ['x2', 'two in series', 2], ['x3', 'three in series', 3], ['x4', 'four in holder', 4]]),
    holder: ax([['bare', '', false], ['holder', 'in holder', true]]),
  },
  build(b, p) {
    const [r, h, col] = p.kind; const n = p.series;
    if (p.kind[0] === 0) {
      for (let i = 0; i < n; i++) {
        const c = b.part('cell', b.root, { p: [i * 0.03, 0.024, 0] }); b.add(c, G.box(0.017, 0.048, 0.026), col); b.add(c, G.box(0.017, 0.012, 0.026), 'plastic:#3b6fd0', { p: [0, 0.024, 0] });
        b.add(b.part('terminal_pos', c), G.cyl(0.0035, 0.0035, 0.004, 10), 'chrome', { p: [-0.004, 0.05, 0] }); b.add(b.part('terminal_neg', c), G.cyl(0.004, 0.004, 0.003, 10), 'chrome', { p: [0.004, 0.049, 0] });
      }
      return;
    }
    const lay = p.kind[0] === 0.01 ? 0.0 : 1;
    const gap = h + 0.004;
    if (p.holder) { const hd = b.part('holder'); b.add(hd, G.box(n * gap + 0.012, r * 0.9, r * 2 + 0.008), 'plastic:#1d1d20', { p: [(n * gap) / 2 - 0.002, -r * 0.6, 0] }); }
    for (let i = 0; i < n; i++) {
      const c = b.part('cell', b.root, { p: [i * gap, 0, 0] });
      if (lay) {
        b.add(c, G.cyl(r, r, h, 18), col, { p: [h / 2, 0, 0], r: [0, 0, Math.PI / 2] });
        b.add(b.part('terminal_pos', c), G.cyl(r * 0.4, r * 0.4, 0.004, 12), 'chrome', { p: [h + 0.002, 0, 0], r: [0, 0, Math.PI / 2] });
        b.add(b.part('terminal_neg', c), G.cyl(r * 0.9, r * 0.9, 0.001, 14), 'chrome', { p: [-0.0005, 0, 0], r: [0, 0, Math.PI / 2] });
        b.add(c, G.cyl(r * 1.01, r * 1.01, h * 0.12, 18), 'plastic:#f2f2f0', { p: [h * 0.5, 0, 0], r: [0, 0, Math.PI / 2] });
      } else {
        b.add(c, G.cyl(r, r, h, 18), col, { p: [h / 2, 0, 0], r: [0, 0, Math.PI / 2] });
        b.add(b.part('terminal_pos', c), G.cyl(r * 0.5, r * 0.5, 0.0008, 12), 'chrome', { p: [h + 0.0004, 0, 0], r: [0, 0, Math.PI / 2] });
      }
    }
  },
};

const bulb = {
  ...base, id: 'light_bulb', name: 'Light bulb', count: 38, tags: ['bulb', 'lamp', 'light', 'filament', 'led', 'illumination'], effects: ['glow_pulse', 'light_ray'],
  axes: {
    shape: ax([['globe', 'globe bulb', 'globe'], ['candle', 'candle bulb', 'candle'], ['tube', 'tube bulb', 'tube'], ['led', 'LED bulb', 'led']]),
    state: ax([['off', 'off', 0], ['dim', 'dim', 0.5], ['on', 'on', 1]]),
    glass: ax([['clear', 'clear glass', '#e6f2ff'], ['frost', 'frosted', '#f2f2f0'], ['red', 'red tint', '#ff8f8f'], ['blue', 'blue tint', '#9ec5ff']]),
    cap: ax([['screw', 'screw base', 'screw'], ['pin', 'bayonet base', 'pin']]),
  },
  build(b, p) {
    const glassMat = p.state ? `glow:${p.glass}` : `glass:${p.glass}`;
    const g = b.part('glass', b.root, { p: [0, 0.04, 0] });
    const prof = { globe: [[0.012, 0], [0.025, 0.02], [0.03, 0.045], [0.022, 0.08], [0.008, 0.095], [0, 0.097]], candle: [[0.012, 0], [0.016, 0.015], [0.014, 0.05], [0.006, 0.08], [0, 0.085]], tube: [[0.012, 0], [0.016, 0.01], [0.016, 0.16], [0.01, 0.175], [0, 0.178]], led: [[0.012, 0], [0.026, 0.02], [0.03, 0.04], [0.025, 0.065], [0.012, 0.075], [0, 0.077]] }[p.shape];
    b.add(g, G.lathe(prof, 20), glassMat);
    const f = b.part('filament', b.root, { p: [0, 0.07, 0] });
    if (p.shape === 'led') for (let i = -1; i <= 1; i++) b.add(f, G.box(0.003, 0.03, 0.003), p.state ? 'glow:#fff2c0' : 'plastic:#d8c070', { p: [i * 0.008, 0.015, 0], r: [0, 0, i * 0.15] });
    else b.add(f, G.tube(helixPoints(0.004, 0.003, 4, 8, 0).map(([x, y, z]) => [x, y + 0.005, z]), 0.0007, 24, 3), p.state ? 'glow:#ffd36b' : 'steel');
    b.add(f, G.cyl(0.0007, 0.0007, 0.035, 5), 'steel', { p: [-0.005, -0.012, 0] });
    b.add(f, G.cyl(0.0007, 0.0007, 0.035, 5), 'steel', { p: [0.005, -0.012, 0] });
    const bs = b.part('base');
    if (p.cap === 'screw') { b.add(bs, G.cyl(0.0125, 0.0125, 0.03, 16), 'brass', { p: [0, 0.015, 0] }); b.add(bs, G.merge([0.006, 0.014, 0.022].map((y) => G.at(G.torus(0.0125, 0.0012, 4, 16), { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }))), 'chrome'); b.add(bs, G.cyl(0.005, 0.005, 0.004, 8), 'iron', { p: [0, -0.002, 0] }); }
    else { b.add(bs, G.cyl(0.0125, 0.0125, 0.03, 16), 'chrome', { p: [0, 0.015, 0] }); for (const sx of [-1, 1]) b.add(bs, G.cyl(0.0015, 0.0015, 0.004, 6), 'chrome', { p: [sx * 0.0125, 0.018, 0], r: [0, 0, Math.PI / 2] }); }
    if (p.state === 1) b.add(b.part('glow'), G.sphere(0.06, 14, 8), b.std('#fff3b0', { alpha: 0.14, emissive: '#fff3b0', double: true, name: 'halo' }), { p: [0, 0.085, 0] });
  },
};

const circuit = {
  ...base, id: 'circuit_board', name: 'Circuit board', count: 36, tags: ['circuit', 'series', 'parallel', 'current', 'switch', 'bulb', 'battery', 'electricity'], effects: ['electron_flow', 'glow_pulse', 'spark_arc'],
  axes: { layout: ax([['series', 'series circuit', 'series'], ['parallel', 'parallel circuit', 'parallel']]), bulbs: ax([['b1', 'one bulb', 1], ['b2', 'two bulbs', 2], ['b3', 'three bulbs', 3]]), cells: ax([['c1', 'one cell', 1], ['c2', 'two cells', 2]]), sw: ax([['closed', 'switch closed', true], ['open', 'switch open', false]]), wire: colors(['red', 'blue', 'green']) },
  build(b, p) {
    const W = 0.36; const D = 0.24;
    b.add(b.part('board'), G.box(W, 0.012, D), 'plastic:#2f5d3a', { p: [0, 0.006, 0] });
    const y = 0.02;
    const wire = (pts) => b.add(b.part('wire'), G.tube(pts.map(([x, z]) => [x, y, z]), 0.0015, pts.length * 2, 4), `plastic:${p.wire}`);
    const bat = b.part('battery', b.root, { p: [-W / 2 + 0.06, y + 0.012, 0] });
    for (let i = 0; i < p.cells; i++) b.add(bat, G.cyl(0.011, 0.011, 0.05, 14), 'plastic:#c9a227', { p: [0, 0, (i - (p.cells - 1) / 2) * 0.05 + 0.0], r: [Math.PI / 2, 0, 0] });
    const sw = b.part('switch', b.root, { p: [0, y, D / 2 - 0.03] });
    b.add(sw, G.box(0.05, 0.01, 0.025), 'black', { p: [0, 0.005, 0] }); b.add(sw, G.box(0.04, 0.003, 0.008), 'brass', { p: [0, 0.012 + (p.sw ? 0 : 0.01), 0], r: [0, 0, p.sw ? 0 : 0.35] });
    const bulbAt = (x, z, i) => {
      const bb = b.part('bulb', b.root, { p: [x, y, z] });
      b.add(bb, G.cyl(0.014, 0.014, 0.012, 12), 'brass', { p: [0, 0.006, 0] });
      b.add(bb, G.sphere(0.02, 14, 10), p.sw ? 'glow:#fff0a0' : 'glass', { p: [0, 0.035, 0] });
    };
    if (p.layout === 'series') {
      const xs = Array.from({ length: p.bulbs }, (_, i) => -0.05 + ((i + 1) * 0.2) / (p.bulbs + 0.2));
      xs.forEach((x, i) => bulbAt(x, -D / 2 + 0.04, i));
      wire([[-W / 2 + 0.06, -0.02], [-W / 2 + 0.06, -D / 2 + 0.04], [xs[0] - 0.02, -D / 2 + 0.04]]);
      for (let i = 0; i < xs.length - 1; i++) wire([[xs[i] + 0.02, -D / 2 + 0.04], [xs[i + 1] - 0.02, -D / 2 + 0.04]]);
      wire([[xs[xs.length - 1] + 0.02, -D / 2 + 0.04], [W / 2 - 0.04, -D / 2 + 0.04], [W / 2 - 0.04, D / 2 - 0.03], [0.03, D / 2 - 0.03]]);
      wire([[-0.03, D / 2 - 0.03], [-W / 2 + 0.06, D / 2 - 0.03], [-W / 2 + 0.06, 0.02]]);
    } else {
      const n = p.bulbs; const zs = Array.from({ length: n }, (_, i) => -D / 2 + 0.04 + (i * (D - 0.1)) / Math.max(1, n - 1 || 1));
      zs.forEach((z, i) => bulbAt(0.06, n === 1 ? -0.02 : z, i));
      wire([[-W / 2 + 0.06, 0.02], [-W / 2 + 0.06, -D / 2 + 0.03], [-0.03, -D / 2 + 0.03], [-0.03, D / 2 - 0.05]]);
      wire([[0.15, -D / 2 + 0.03], [0.15, D / 2 - 0.05]]);
      zs.forEach((z) => { const zz = n === 1 ? -0.02 : z; wire([[-0.03, zz], [0.04, zz]]); wire([[0.08, zz], [0.15, zz]]); });
      wire([[0.15, D / 2 - 0.03], [0.03, D / 2 - 0.03]]); wire([[-0.03, D / 2 - 0.03], [-W / 2 + 0.06, D / 2 - 0.03], [-W / 2 + 0.06, -0.02]]);
    }
  },
};

const meter = {
  ...base, id: 'meter', name: 'Electrical meter', count: 20, tags: ['ammeter', 'voltmeter', 'galvanometer', 'meter', 'measure', 'current', 'voltage'], effects: ['glow_pulse'],
  axes: { kind: ax([['ammeter', 'ammeter', ['A', 'plastic:#c23b3b']], ['voltmeter', 'voltmeter', ['V', 'plastic:#2f62c8']], ['galv', 'galvanometer', ['G', 'plastic:#2c8f5a']], ['multi', 'multimeter', ['M', 'plastic:#e0b020']]]), reading: ax([['r0', 'zero reading', -0.8], ['r1', 'low reading', -0.3], ['r2', 'mid reading', 0.2], ['r3', 'high reading', 0.7], ['r4', 'full scale', 1.0]]) },
  build(b, p) {
    const [letter, col] = p.kind;
    b.add(b.part('body'), G.box(0.1, 0.1, 0.045), col, { p: [0, 0.05, 0] });
    b.add(b.part('face'), G.cyl(0.04, 0.04, 0.004, 28), 'white', { p: [0, 0.058, 0.023], r: [Math.PI / 2, 0, 0] });
    const ticks = []; for (let i = 0; i < 11; i++) { const a = -0.9 + i * 0.18; ticks.push(G.at(G.box(0.0015, i % 5 === 0 ? 0.008 : 0.005, 0.001), { p: [Math.sin(a) * 0.033, 0.058 + Math.cos(a) * 0.033, 0.0255], r: [0, 0, -a] })); }
    b.add(b.part('scale'), G.merge(ticks), 'black');
    const needle = b.part('needle', b.root, { p: [0, 0.04, 0.027], r: [0, 0, -p.reading] });
    b.add(needle, G.box(0.0015, 0.036, 0.001), 'red', { p: [0, 0.018, 0] });
    b.add(needle, G.cyl(0.003, 0.003, 0.002, 8), 'black', { r: [Math.PI / 2, 0, 0] });
    b.label(b.root, letter, { p: [0, 0.03, 0.024] }, [0.02, 0.014], 'white');
    for (const [x, c] of [[-0.03, 'black'], [0.03, 'red']]) b.add(b.part('terminal'), G.cyl(0.006, 0.006, 0.012, 10), c, { p: [x, 0.004, 0.012] });
  },
};

const solenoid = {
  ...base, id: 'solenoid', name: 'Solenoid coil', count: 22, tags: ['solenoid', 'coil', 'electromagnet', 'magnetic field', 'current', 'induction'], effects: ['magnet_field_lines', 'electron_flow', 'glow_pulse'],
  axes: { turns: ax([['t6', '6 turns', 6], ['t10', '10 turns', 10], ['t16', '16 turns', 16]]), core: ax([['air', 'air core', null], ['iron', 'iron core', 'iron'], ['nail', 'nail core', 'steel']]), wire: colors(['copper', 'red', 'blue']), field: ax([['no', '', false], ['yes', 'field lines', true]]) },
  build(b, p) {
    const L = p.turns * 0.0075;
    const m = p.wire === 'copper' ? 'copper' : `plastic:${p.wire}`;
    const coil = b.part('coil', b.root, { p: [0, 0.04, 0], r: [0, 0, Math.PI / 2] });
    b.add(coil, G.tube(helixPoints(0.02, L / p.turns, p.turns, 12, -L / 2), 0.0028, p.turns * 12, 5), m);
    if (p.core) b.add(b.part('core', b.root, { p: [0, 0.04, 0], r: [0, 0, Math.PI / 2] }), G.cyl(0.011, 0.011, L + 0.03, 14), p.core);
    b.add(b.part('stand'), G.box(L + 0.06, 0.012, 0.07), 'wood', { p: [0, 0.006, 0] });
    if (p.field) { const geos = []; for (const k of [1, 1.6, 2.3]) geos.push(G.at(G.tube(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * (L / 2 + 0.03) * k, Math.sin(a) * 0.035 * k, 0]; }), 0.0008, 24, 3, true), { p: [0, 0.04, 0] })); b.add(b.part('field_lines'), G.merge(geos), 'plastic:#7fd3ff'); }
    b.add(b.part('lead'), G.tube([[-L / 2 - 0.02, 0.04, 0.02], [-L / 2 - 0.05, 0.03, 0.05], [-L / 2 - 0.05, 0.01, 0.05]], 0.0015, 6, 4), 'plastic:red');
  },
};

const motor = {
  ...base, id: 'electric_motor', name: 'Electric motor', count: 18, tags: ['motor', 'generator', 'dc motor', 'armature', 'commutator', 'electromagnetic'], effects: ['rotate_orbit', 'electron_flow', 'spark_arc'],
  axes: { kind: ax([['motor', 'DC motor model', 'motor'], ['gen', 'generator model', 'gen']]), turns: ax([['t1', 'single loop', 1], ['t2', 'double loop', 2], ['t3', 'triple loop', 3]]), angle: ax([['a0', 'coil horizontal', 0], ['a45', 'coil at 45 deg', Math.PI / 4], ['a90', 'coil vertical', Math.PI / 2]]), magnets: ax([['rb', 'red and blue magnets', ['red', 'blue']], ['gb', 'grey and blue magnets', ['chrome', 'blue']]]) },
  build(b, p) {
    const bs = b.part('base'); b.add(bs, G.box(0.22, 0.012, 0.12), 'wood', { p: [0, 0.006, 0] });
    b.add(b.part('magnet_n'), G.box(0.02, 0.07, 0.06), p.magnets[0], { p: [-0.08, 0.06, 0] });
    b.add(b.part('magnet_s'), G.box(0.02, 0.07, 0.06), p.magnets[1], { p: [0.08, 0.06, 0] });
    const coil = b.part('coil', b.root, { p: [0, 0.06, 0], r: [p.angle, 0, 0] });
    for (let i = 0; i < p.turns; i++) { const o = i * 0.004; b.add(coil, G.tube([[-0.05, 0.025 - o, 0.03 - o], [-0.05, -0.025 + o, 0.03 - o], [0.05, -0.025 + o, 0.03 - o], [0.05, 0.025 - o, 0.03 - o]], 0.0016, 10, 4, false), 'copper'); }
    b.add(coil, G.cyl(0.002, 0.002, 0.16, 6), 'steel', { r: [0, 0, Math.PI / 2] });
    const cm = b.part('commutator', b.root, { p: [0.065, 0.06, 0], r: [p.angle, 0, 0] }); b.add(cm, G.lathe([[0.008, -0.006], [0.008, 0.006]], 12, 0.3, Math.PI - 0.6), 'brass', { r: [0, 0, Math.PI / 2] }); b.add(cm, G.lathe([[0.008, -0.006], [0.008, 0.006]], 12, Math.PI + 0.3, Math.PI - 0.6), 'copper', { r: [0, 0, Math.PI / 2] });
    for (const sz of [-1, 1]) b.add(b.part('brush'), G.box(0.004, 0.012, 0.004), 'iron', { p: [0.075, 0.06 + sz * 0.012, 0] });
    b.add(b.part('terminal'), G.cyl(0.005, 0.005, 0.015, 8), p.kind === 'motor' ? 'red' : 'black', { p: [0.1, 0.02, 0.04] });
  },
};

const components = {
  ...base, id: 'component', name: 'Electronic component', count: 32, tags: ['resistor', 'capacitor', 'led', 'diode', 'transistor', 'inductor', 'component', 'electronics'], effects: ['glow_pulse', 'spark_arc'],
  axes: {
    kind: ax([['resistor', 'resistor', 'resistor'], ['ceramic', 'ceramic capacitor', 'ceramic'], ['electro', 'electrolytic capacitor', 'electro'], ['led', 'LED', 'led'], ['diode', 'diode', 'diode'], ['transistor', 'transistor', 'transistor'], ['inductor', 'inductor', 'inductor']]),
    tone: ax([['a', '', ['red', 'brown', 'orange']], ['b', '', ['green', 'blue', 'yellow']], ['c', '', ['purple', 'grey', 'red']], ['d', '', ['orange', 'black', 'brown']], ['e', '', ['yellow', 'purple', 'green']]]),
  },
  title: (p) => `${p.kind.label[0].toUpperCase() + p.kind.label.slice(1)} (${p.tone.value.join('-')} coding)`,
  build(b, p) {
    const k = p.kind;
    if (k === 'resistor') {
      b.add(b.part('body'), G.cyl(0.0035, 0.0035, 0.024, 12), 'plastic:#d9c9a0', { p: [0, 0.03, 0], r: [0, 0, Math.PI / 2] });
      p.tone.forEach((c, i) => b.add(b.part('band'), G.cyl(0.00365, 0.00365, 0.0028, 12), `plastic:${c}`, { p: [-0.007 + i * 0.0055, 0.03, 0], r: [0, 0, Math.PI / 2] }));
      b.add(b.part('lead'), G.cyl(0.0006, 0.0006, 0.06, 5), 'chrome', { p: [0, 0.03, 0], r: [0, 0, Math.PI / 2] });
    } else if (k === 'ceramic') { b.add(b.part('body'), G.cyl(0.006, 0.006, 0.003, 14), `plastic:${p.tone[0]}`, { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0] }); for (const x of [-0.002, 0.002]) b.add(b.part('lead'), G.cyl(0.0006, 0.0006, 0.02, 5), 'chrome', { p: [x, 0.01, 0] }); }
    else if (k === 'electro') { b.add(b.part('body'), G.cyl(0.007, 0.007, 0.016, 16), `plastic:${p.tone[1]}`, { p: [0, 0.022, 0] }); b.add(b.part('stripe'), G.box(0.003, 0.014, 0.0145), 'plastic:#e8e8e8', { p: [0.0065, 0.022, 0] }); for (const x of [-0.002, 0.002]) b.add(b.part('lead'), G.cyl(0.0006, 0.0006, 0.02, 5), 'chrome', { p: [x, 0.01, 0] }); }
    else if (k === 'led') { b.add(b.part('dome'), G.lathe([[0.0025, 0.01], [0.0025, 0.016], [0.002, 0.0195], [0, 0.0205]], 14), `glow:${p.tone[0]}`, { }); b.add(b.part('base'), G.cyl(0.0032, 0.0032, 0.002, 14), `plastic:${p.tone[0]}`, { p: [0, 0.011, 0] }); for (const x of [-0.0013, 0.0013]) b.add(b.part('lead'), G.cyl(0.0004, 0.0004, 0.014, 5), 'chrome', { p: [x, 0.005, 0] }); }
    else if (k === 'diode') { b.add(b.part('body'), G.cyl(0.0028, 0.0028, 0.01, 12), `plastic:${p.tone[1]}`, { p: [0, 0.03, 0], r: [0, 0, Math.PI / 2] }); b.add(b.part('stripe'), G.cyl(0.00285, 0.00285, 0.0015, 12), `plastic:${p.tone[0]}`, { p: [0.0035, 0.03, 0], r: [0, 0, Math.PI / 2] }); b.add(b.part('lead'), G.cyl(0.0004, 0.0004, 0.04, 5), 'chrome', { p: [0, 0.03, 0], r: [0, 0, Math.PI / 2] }); }
    else if (k === 'transistor') { b.add(b.part('body'), G.lathe([[0, 0.012], [0.0025, 0.012], [0.0025, 0.0195], [0, 0.0195]], 12, -Math.PI / 2, Math.PI), `plastic:${p.tone[2]}`); b.add(b.part('body'), G.box(0.005, 0.0075, 0.0035), `plastic:${p.tone[2]}`, { p: [0, 0.01575, -0.0008] }); for (const x of [-0.0025, 0, 0.0025]) b.add(b.part('lead'), G.cyl(0.0004, 0.0004, 0.012, 5), 'chrome', { p: [x, 0.006, 0] }); }
    else { b.add(b.part('core'), G.cyl(0.004, 0.004, 0.02, 10), 'plastic:#3a3a3d', { p: [0, 0.03, 0], r: [0, 0, Math.PI / 2] }); b.add(b.part('winding'), G.tube(helixPoints(0.0055, 0.002, 8, 10, -0.008).map(([x, y, z]) => [y, 0.03 + x, z]), 0.0008, 80, 3), p.tone[0] === 'red' ? 'copper' : `plastic:${p.tone[0]}`); }
  },
};

export const electronics = [battery, bulb, circuit, meter, solenoid, motor, components];
