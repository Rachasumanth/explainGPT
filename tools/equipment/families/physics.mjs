import { G, ax } from '../kit.mjs';
import { arrowBetween, ellipse, gearGeo, helixPoints } from '../shapes.mjs';

const base = { category: 'physics', subjects: ['physics'], grade: '6-8' };
const deg = (d) => (d * Math.PI) / 180;
const colors = (names) => ax(names.map((n) => [n, n, n]));

const pendulum = {
  ...base, id: 'pendulum', name: 'Simple pendulum', count: 36, tags: ['pendulum', 'oscillation', 'period', 'gravity', 'swing', 'motion'], effects: ['rotate_orbit'],
  axes: { len: ax([['s', 'short string', 0.2], ['m', 'medium string', 0.32], ['l', 'long string', 0.45], ['xl', 'very long string', 0.6]]), bob: ax([['ball', 'steel ball', 'ball'], ['disc', 'brass disc', 'disc'], ['cone', 'plumb bob', 'cone']]), angle: ax([['a0', 'at rest', 0], ['a20', 'raised 20 deg', 20], ['a40', 'raised 40 deg', 40]]), frame: colors(['wood', 'steel']) },
  build(b, p) {
    const H = 0.75; const f = p.frame;
    const fr = b.part('stand');
    b.add(fr, G.box(0.26, 0.02, 0.16), f, { p: [0, 0.01, 0] });
    for (const sx of [-1, 1]) b.add(fr, G.cyl(0.008, 0.008, H, 10), f, { p: [sx * 0.11, H / 2, 0] });
    b.add(fr, G.box(0.26, 0.02, 0.02), f, { p: [0, H, 0] });
    const pivot = b.part('pivot', b.root, { p: [0, H, 0], r: [0, 0, deg(p.angle)] });
    b.add(pivot, G.cyl(0.0008, 0.0008, p.len, 5), 'black', { p: [0, -p.len / 2, 0] });
    const bob = b.part('bob', pivot, { p: [0, -p.len, 0] });
    if (p.bob === 'ball') b.add(bob, G.sphere(0.03, 16, 10), 'chrome', { p: [0, -0.03, 0] });
    else if (p.bob === 'disc') b.add(bob, G.cyl(0.035, 0.035, 0.014, 20), 'brass', { p: [0, -0.007, 0], r: [Math.PI / 2, 0, 0] });
    else { b.add(bob, G.cone(0.03, 0.07, 14), 'brass', { p: [0, -0.06, 0], r: [Math.PI, 0, 0] }); b.add(bob, G.cyl(0.03, 0.03, 0.03, 14), 'brass', { p: [0, -0.015, 0] }); }
  },
};

const incline = {
  ...base, id: 'inclined_plane', name: 'Inclined plane', count: 30, tags: ['ramp', 'incline', 'friction', 'force', 'slope', 'simple machine'], effects: [],
  axes: { angle: ax([['15', '15 degrees', 15], ['25', '25 degrees', 25], ['35', '35 degrees', 35], ['45', '45 degrees', 45], ['55', '55 degrees', 55]]), load: ax([['block', 'wooden block', 'block'], ['roller', 'roller', 'roller'], ['cart', 'trolley', 'cart']]), surface: ax([['wood', 'wood surface', 'wood'], ['rough', 'rough surface', 'plastic:#8b8b86'], ['ice', 'smooth surface', 'plastic:#bfe3f2']]), arrows: ax([['none', '', false], ['forces', 'force arrows', true]]) },
  build(b, p) {
    const a = deg(p.angle); const L = 0.5; const lx = L * Math.cos(a); const ly = L * Math.sin(a);
    const ramp = b.part('ramp');
    b.add(ramp, G.extrude([[-lx / 2, 0], [lx / 2, 0], [lx / 2, ly]], 0.16), 'woodDark');
    // Surface strip lies along the hypotenuse; its centre is half way up the slope.
    b.add(ramp, G.box(L, 0.006, 0.16), p.surface, { p: [0, ly / 2 + 0.003 * Math.cos(a), 0], r: [0, 0, a] });
    const t = 0.35;
    const at = [-lx / 2 + t * lx + 0.006 * -Math.sin(a), t * ly + 0.006 * Math.cos(a) + 0.003, 0];
    const ld = b.part('load', b.root, { p: at, r: [0, 0, a] });
    let top = 0.05;
    if (p.load === 'block') b.add(ld, G.box(0.07, 0.05, 0.07), 'wood', { p: [0, 0.025, 0] });
    else if (p.load === 'roller') { b.add(ld, G.cyl(0.03, 0.03, 0.08, 18), 'brass', { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] }); top = 0.06; }
    else { b.add(ld, G.box(0.1, 0.03, 0.07), 'plastic:red', { p: [0, 0.03, 0] }); for (const [x, z] of [[-0.035, -0.04], [0.035, -0.04], [-0.035, 0.04], [0.035, 0.04]]) b.add(ld, G.cyl(0.014, 0.014, 0.01, 12), 'black', { p: [x, 0.014, z], r: [Math.PI / 2, 0, 0] }); top = 0.045; }
    if (p.arrows) {
      const c = [at[0] - Math.sin(a) * top / 2, at[1] + Math.cos(a) * top / 2, 0.0];
      const ar = b.part('forces', b.root, { p: c });
      arrowBetween(b, ar, [0, 0, 0], [0, -0.1, 0], 'red', 0.003);
      arrowBetween(b, ar, [0, 0, 0], [-Math.sin(a) * 0.08, Math.cos(a) * 0.08, 0], 'plastic:blue', 0.003);
    }
  },
};

const pulley = {
  ...base, id: 'pulley_system', name: 'Pulley system', count: 20, tags: ['pulley', 'rope', 'mechanical advantage', 'simple machine', 'lift'], effects: ['rotate_orbit'],
  axes: { kind: ax([['fixed', 'fixed pulley', 1], ['movable', 'movable pulley', 2], ['block2', 'two-pulley block and tackle', 3], ['block3', 'three-pulley block and tackle', 4]]), load: colors(['red', 'blue', 'green', 'orange', 'purple']) },
  build(b, p) {
    const n = { 1: 1, 2: 1, 3: 2, 4: 3 }[p.kind];
    const top = 0.7;
    const fr = b.part('frame'); b.add(fr, G.box(0.04 + n * 0.05, 0.02, 0.04), 'iron', { p: [0, top + 0.06, 0] }); b.add(fr, G.box(0.35, 0.02, 0.14), 'iron', { p: [0, 0.01, 0] }); b.add(fr, G.cyl(0.01, 0.01, top, 10), 'iron', { p: [-0.15, top / 2, 0] }); b.add(fr, G.box(0.35, 0.02, 0.02), 'iron', { p: [-0.0, top + 0.05, 0] });
    const wheels = [];
    for (let i = 0; i < n; i++) { const w = b.part('wheel', b.root, { p: [-0.05 + i * 0.07, top, 0.0] }); b.add(w, G.cyl(0.03, 0.03, 0.012, 20), 'brass', { r: [Math.PI / 2, 0, 0] }); b.add(w, G.cyl(0.005, 0.005, 0.03, 8), 'steel', { r: [Math.PI / 2, 0, 0] }); wheels.push(w); }
    const lower = p.kind >= 2;
    const ly = lower ? 0.3 : 0.18;
    const rope = b.part('rope');
    const pts = lower ? [[-0.05 - 0.03, top, 0], [-0.08, ly + 0.05, 0]] : [[-0.08, top, 0], [-0.08, 0.15, 0]];
    b.add(rope, G.tube(pts, 0.002, 2, 5), 'plastic:#d8c9a0');
    b.add(rope, G.tube([[-0.05 + 0.03, top, 0], [0.12, top - 0.05, 0], [0.12, 0.12, 0]], 0.002, 8, 5), 'plastic:#d8c9a0');
    const ld = b.part('load', b.root, { p: [-0.08, lower ? ly : 0.1, 0] });
    if (lower) { const w = b.part('wheel_lower', ld, { p: [0, 0.05, 0] }); b.add(w, G.cyl(0.028, 0.028, 0.012, 18), 'brass', { r: [Math.PI / 2, 0, 0] }); }
    b.add(ld, G.box(0.06, 0.06, 0.06), p.load, { p: [0, 0, 0] });
    const eff = b.part('effort', b.root, { p: [0.12, 0.1, 0] }); b.add(eff, G.sphere(0.012, 8, 6), 'plastic:white', { p: [0, 0.02, 0] });
  },
};

const springScale = {
  ...base, id: 'spring_scale', name: 'Spring scale', count: 24, tags: ['spring scale', 'force', 'newton', 'weight', 'hooke', 'measure'], effects: [],
  axes: { range: ax([['5n', '5 N', 5], ['10n', '10 N', 10], ['20n', '20 N', 20], ['50n', '50 N', 50]]), reading: ax([['r0', 'unloaded', 0], ['r3', '30 percent load', 0.3], ['r6', '60 percent load', 0.6], ['r9', '90 percent load', 0.9]]), body: colors(['yellow', 'blue', 'white']) },
  build(b, p) {
    const L = 0.18 + p.range * 0.002;
    const body = b.part('body', b.root, { p: [0, 0.35, 0] }); b.add(body, G.cyl(0.012, 0.012, L, 14), `plastic:${p.body}`, { p: [0, -L / 2, 0] });
    b.add(body, G.torus(0.01, 0.002, 6, 12), 'steel', { p: [0, 0.015, 0] });
    const sc = b.part('scale', body); b.add(sc, G.box(0.002, L * 0.7, 0.004), 'white', { p: [0.0125, -L * 0.45, 0] });
    const rod = b.part('pointer', b.root, { p: [0, 0.35 - L - p.reading * L * 0.55, 0] }); b.add(rod, G.cyl(0.002, 0.002, L, 6), 'chrome', { p: [0, L / 2, 0] });
    b.add(rod, G.box(0.014, 0.003, 0.004), 'red', { p: [0, L * 0.95, 0] });
    const hook = b.part('hook', b.root, { p: [0, 0.35 - L - p.reading * L * 0.55, 0] }); b.add(hook, G.torus(0.008, 0.0015, 6, 14, Math.PI * 1.5), 'steel', { p: [0, -0.012, 0], r: [0, 0, Math.PI / 2] });
    if (p.reading) { const m = b.part('mass', hook, { p: [0, -0.04, 0] }); b.add(m, G.cyl(0.022, 0.022, 0.03 + p.reading * 0.03, 16), 'brass'); }
  },
};

const springOsc = {
  ...base, id: 'spring_oscillator', name: 'Spring and mass', count: 24, tags: ['spring', 'mass', 'oscillation', 'hooke', 'harmonic motion', 'elastic'], effects: ['rotate_orbit'],
  axes: { coils: ax([['c6', '6 coils', 6], ['c10', '10 coils', 10], ['c14', '14 coils', 14]]), mass: ax([['m1', 'light mass', 0.025], ['m2', 'medium mass', 0.035], ['m3', 'heavy mass', 0.045]]), stretch: ax([['rest', 'at rest', 0], ['pulled', 'stretched', 0.08], ['squeezed', 'compressed', -0.04]]), tone: colors(['red', 'blue', 'green']) },
  build(b, p) {
    const top = 0.65; const free = p.coils * 0.012; const len = free + p.stretch;
    const st = b.part('stand'); b.add(st, G.box(0.2, 0.02, 0.12), 'iron', { p: [0, 0.01, 0] }); b.add(st, G.cyl(0.008, 0.008, top, 10), 'iron', { p: [-0.08, top / 2, 0] }); b.add(st, G.box(0.14, 0.014, 0.014), 'iron', { p: [-0.015, top, 0] });
    const sp = b.part('spring', b.root, { p: [0, top - len, 0] }); b.add(sp, G.tube(helixPoints(0.018, len / p.coils, p.coils, 12), 0.0018, p.coils * 12, 5), 'steel');
    const m = b.part('mass', b.root, { p: [0, top - len - p.mass / 2, 0] }); b.add(m, G.cyl(p.mass * 0.7, p.mass * 0.7, p.mass, 16), p.tone);
    b.add(m, G.cyl(0.002, 0.002, 0.02, 6), 'steel', { p: [0, p.mass / 2 + 0.01, 0] });
  },
};

const magnet = {
  ...base, id: 'magnet', name: 'Magnet', count: 32, tags: ['magnet', 'magnetic field', 'poles', 'north', 'south', 'attract', 'repel'], effects: ['magnet_field_lines'],
  axes: { shape: ax([['bar', 'bar magnet', 'bar'], ['horseshoe', 'horseshoe magnet', 'horseshoe'], ['ring', 'ring magnet', 'ring'], ['disc', 'disc magnet', 'disc']]), size: ax([['small', 'small', 0.7], ['std', '', 1], ['large', 'large', 1.4]]), lines: ax([['bare', '', false], ['field', 'with field lines', true]]), scheme: ax([['rb', 'red and blue', ['red', 'blue']], ['rg', 'red and silver', ['red', 'chrome']]]) },
  build(b, p) {
    const s = p.size; const [n, so] = p.scheme;
    if (p.shape === 'bar') {
      b.add(b.part('north'), G.box(0.06 * s, 0.025 * s, 0.025 * s), n, { p: [0.03 * s, 0.0125 * s, 0] });
      b.add(b.part('south'), G.box(0.06 * s, 0.025 * s, 0.025 * s), so, { p: [-0.03 * s, 0.0125 * s, 0] });
    } else if (p.shape === 'horseshoe') {
      const R = 0.04 * s;
      b.add(b.part('north'), G.torus(R, 0.012 * s, 8, 10, Math.PI / 2), n, { p: [0, R + 0.012 * s, 0], r: [0, 0, 0] });
      b.add(b.part('south'), G.torus(R, 0.012 * s, 8, 10, Math.PI / 2), so, { p: [0, R + 0.012 * s, 0], r: [0, 0, Math.PI / 2] });
      for (const [sx, c, part] of [[1, n, 'north'], [-1, so, 'south']]) b.add(b.part(part + '_leg'), G.box(0.024 * s, 0.05 * s, 0.024 * s), c, { p: [sx * R, 0.06 * s * 0.0 + 0.02 * s, 0] });
      for (const sx of [-1, 1]) b.add(b.part('tip'), G.box(0.026 * s, 0.012 * s, 0.026 * s), 'chrome', { p: [sx * R, 0.006 * s, 0] });
    } else if (p.shape === 'ring') {
      b.add(b.part('north'), G.lathe([[0.02 * s, 0], [0.04 * s, 0], [0.04 * s, 0.01 * s], [0.02 * s, 0.01 * s]], 20, 0, Math.PI), n);
      b.add(b.part('south'), G.lathe([[0.02 * s, 0], [0.04 * s, 0], [0.04 * s, 0.01 * s], [0.02 * s, 0.01 * s]], 20, Math.PI, Math.PI), so);
    } else {
      b.add(b.part('north'), G.cyl(0.03 * s, 0.03 * s, 0.01 * s, 20), n, { p: [0, 0.015 * s, 0] });
      b.add(b.part('south'), G.cyl(0.03 * s, 0.03 * s, 0.01 * s, 20), so, { p: [0, 0.005 * s, 0] });
    }
    if (p.lines) {
      const geos = [];
      for (const k of [0.8, 1.3, 1.9]) for (const rot of [0, Math.PI / 2]) {
        const pts = ellipse(0.09 * s * k, 0.05 * s * k, 24).map(([x, y]) => [x, y * 1.0, 0]);
        geos.push(G.at(G.tube(pts, 0.0008, 24, 3, true), { p: [0, 0.012 * s, 0], r: [rot, 0, 0] }));
      }
      b.add(b.part('field_lines'), G.merge(geos), 'plastic:#7fd3ff');
    }
  },
};

const lever = {
  ...base, id: 'lever', name: 'Lever', count: 18, tags: ['lever', 'fulcrum', 'effort', 'load', 'simple machine', 'torque'], effects: [],
  axes: { cls: ax([['c1', 'first class lever', 1], ['c2', 'second class lever', 2], ['c3', 'third class lever', 3]]), fulcrum: ax([['q', 'fulcrum near load', 0.25], ['m', 'fulcrum centred', 0.5], ['f', 'fulcrum near effort', 0.75]]), load: colors(['red', 'blue', 'green']) },
  build(b, p) {
    const L = 0.6; const fx = p.cls === 1 ? (p.fulcrum - 0.5) * L : p.cls === 2 ? L / 2 - 0.03 - (1 - p.fulcrum) * 0.0 : -L / 2 + 0.03;
    const lx = p.cls === 1 ? -L / 2 + 0.06 : p.cls === 2 ? -p.fulcrum * 0.1 : L / 2 - 0.06;
    const ful = b.part('fulcrum'); b.add(ful, G.cone(0.04, 0.08, 3), 'iron', { p: [fx, 0.04, 0], r: [0, Math.PI / 2, 0] }); b.add(ful, G.box(0.14, 0.012, 0.08), 'iron', { p: [fx, 0.006, 0] });
    const beam = b.part('beam'); b.add(beam, G.box(L, 0.016, 0.05), 'wood', { p: [0, 0.088, 0] });
    const ld = b.part('load'); b.add(ld, G.box(0.05, 0.05, 0.05), p.load, { p: [lx, 0.121, 0] });
    const ef = b.part('effort'); arrowBetween(b, ef, [p.cls === 3 ? (p.fulcrum - 0.5) * 0.4 : L / 2 - 0.04, 0.2, 0], [p.cls === 3 ? (p.fulcrum - 0.5) * 0.4 : L / 2 - 0.04, 0.1, 0], 'plastic:orange', 0.006);
  },
};

const cradle = {
  ...base, id: 'newtons_cradle', name: "Newton's cradle", count: 14, tags: ['newton', 'cradle', 'momentum', 'collision', 'conservation', 'energy'], effects: [],
  axes: { balls: ax([['b3', '3 balls', 3], ['b5', '5 balls', 5], ['b7', '7 balls', 7]]), raised: ax([['r0', 'at rest', 0], ['r1', 'one ball raised', 1], ['r2', 'two balls raised', 2]]), frame: colors(['wood', 'steel', 'brass']) },
  build(b, p) {
    const n = p.balls; const d = 0.04; const w = n * d + 0.04; const H = 0.18;
    const fr = b.part('frame'); b.add(fr, G.box(w, 0.012, 0.1), p.frame, { p: [0, 0.006, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(fr, G.cyl(0.004, 0.004, H, 8), p.frame, { p: [sx * (w / 2 - 0.006), H / 2, sz * 0.04] });
    for (const sz of [-1, 1]) b.add(fr, G.box(w, 0.008, 0.008), p.frame, { p: [0, H, sz * 0.04] });
    for (let i = 0; i < n; i++) {
      const left = i < p.raised; const ang = left ? -0.7 : 0;
      const piv = b.part('ball', b.root, { p: [(i - (n - 1) / 2) * d, H, 0], r: [0, 0, ang] });
      for (const sz of [-1, 1]) b.add(piv, G.tube([[0, 0, sz * 0.04], [0, -0.1, 0]], 0.0006, 2, 3), 'black');
      b.add(piv, G.sphere(d / 2, 14, 10), 'chrome', { p: [0, -0.1 - d / 2, 0] });
    }
  },
};

const gears = {
  ...base, id: 'gear_train', name: 'Gear train', count: 20, tags: ['gear', 'gears', 'ratio', 'mechanism', 'rotation', 'machine'], effects: ['rotate_orbit'],
  axes: { count: ax([['g2', 'two gears', 2], ['g3', 'three gears', 3], ['g4', 'four gears', 4]]), teeth: ax([['t8', '8 teeth drive', 8], ['t12', '12 teeth drive', 12], ['t16', '16 teeth drive', 16], ['t20', '20 teeth drive', 20]]), tone: ax([['warm', 'warm colours', ['plastic:red', 'plastic:orange', 'plastic:yellow', 'plastic:pink']], ['cool', 'cool colours', ['plastic:blue', 'plastic:teal', 'plastic:green', 'plastic:purple']]]) },
  build(b, p) {
    const pl = b.part('board'); b.add(pl, G.box(0.5, 0.012, 0.25), 'wood', { p: [0, 0.006, 0] });
    let x = 0; let prevR = 0;
    for (let i = 0; i < p.count; i++) {
      const teeth = i === 0 ? p.teeth : p.teeth + ((i % 2) ? 4 : 8);
      const mod = 0.0035; const R = teeth * mod;
      x += i === 0 ? 0 : prevR + R;
      const g = b.part('gear', b.root, { p: [x - 0.1, 0.05, 0], r: [-Math.PI / 2, 0, 0] });
      b.add(g, gearGeo(teeth, R + mod * 0.5, R - mod * 0.6, 0.014), p.tone[i % 4], { r: [0, 0, 0] });
      b.add(g, G.cyl(0.005, 0.005, 0.03, 8), 'steel', { r: [Math.PI / 2, 0, 0] });
      prevR = R;
    }
  },
};

const ripple = {
  ...base, id: 'ripple_tank', name: 'Ripple tank', count: 14, tags: ['waves', 'ripple', 'interference', 'diffraction', 'water waves', 'wavelength'], effects: ['wave_ripple', 'liquid_wave'],
  axes: { source: ax([['point', 'point source', 1], ['double', 'two sources', 2], ['plane', 'plane wave', 0]]), size: ax([['small', 'small tank', 0.8], ['std', '', 1]]), water: ax([['clear', 'clear water', '#9ad0f5'], ['blue', 'dyed water', '#3a86d6'], ['green', 'green water', '#5fc08a']]) },
  build(b, p) {
    const s = p.size; const w = 0.4 * s; const d = 0.3 * s;
    const t = b.part('tank'); b.add(t, G.box(w, 0.015, d), 'glass', { p: [0, 0.0075, 0] });
    for (const [sx, sz] of [[1, 0], [-1, 0]]) b.add(t, G.box(sz ? w : 0.01, 0.05, sz ? 0.01 : d), 'glass', { p: [sx * (w / 2), 0.025, 0] });
    for (const sz of [-1, 1]) b.add(t, G.box(w, 0.05, 0.01), 'glass', { p: [0, 0.025, sz * d / 2] });
    const wt = b.part('water'); b.add(wt, G.box(w - 0.02, 0.03, d - 0.02), `liquid:${p.water}`, { p: [0, 0.03, 0] });
    const rip = b.part('ripples'); const geos = [];
    const centers = p.source === 1 ? [[0, 0]] : p.source === 2 ? [[-0.06 * s, 0], [0.06 * s, 0]] : [];
    for (const [cx, cz] of centers) for (let k = 1; k <= 5; k++) geos.push(G.at(G.torus(0.025 * k * s, 0.0012, 3, 28), { p: [cx, 0.046, cz], r: [Math.PI / 2, 0, 0] }));
    if (!p.source) for (let k = 0; k < 6; k++) geos.push(G.at(G.box(0.002, 0.002, d - 0.04), { p: [-w / 2 + 0.05 + k * 0.045 * s, 0.046, 0] }));
    b.add(rip, G.merge(geos), 'plastic:white');
    const so = b.part('source'); for (const [cx, cz] of centers) b.add(so, G.sphere(0.008, 8, 6), 'plastic:red', { p: [cx, 0.052, cz] });
    if (!p.source) b.add(so, G.box(0.012, 0.012, d - 0.03), 'plastic:red', { p: [-w / 2 + 0.03, 0.052, 0] });
  },
};

export const physics = [pendulum, incline, pulley, springScale, springOsc, magnet, lever, cradle, gears, ripple];
