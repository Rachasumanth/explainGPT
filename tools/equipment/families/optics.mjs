import { G, ax } from '../kit.mjs';
import { lensGeo } from '../shapes.mjs';

const base = { category: 'optics', subjects: ['physics'], grade: '6-8' };
const colors = (names) => ax(names.map((n) => [n, n, n]));
const RAINBOW = ['#ff3b30', '#ff9500', '#ffe14d', '#34c759', '#32ade6', '#5856d6', '#af52de'];

// A thin beam between two points in the XY plane, as an emissive box.
const beam = (b, parent, a, c, color, w = 0.0025) => {
  const dx = c[0] - a[0]; const dy = c[1] - a[1]; const len = Math.hypot(dx, dy);
  return b.add(parent, G.box(len, w, w), `glow:${color}`, { p: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 0], r: [0, 0, Math.atan2(dy, dx)] });
};

const prism = {
  ...base, id: 'prism', name: 'Glass prism', count: 24, tags: ['prism', 'refraction', 'dispersion', 'spectrum', 'light', 'rainbow'], effects: ['light_ray'],
  axes: { shape: ax([['tri', 'triangular prism', 3], ['rect', 'rectangular block', 4], ['hex', 'hexagonal prism', 6]]), size: ax([['s', 'small', 0.7], ['m', '', 1], ['l', 'large', 1.4]]), rays: ax([['none', '', 0], ['white', 'with white ray', 1], ['spectrum', 'with dispersed spectrum', 2]]), glass: ax([['clear', 'clear', 'glass'], ['tint', 'blue-tinted', 'glass:#9ec5ff']]) },
  build(b, p) {
    const s = p.size; const h = 0.06 * s;
    const pr = b.part('prism', b.root, { p: [0, 0.0, 0] });
    if (p.shape === 4) b.add(pr, G.box(0.1 * s, 0.05 * s, 0.05 * s), p.glass, { p: [0, 0.025 * s, 0] });
    else if (p.shape === 3) b.add(pr, G.extrude([[-0.045 * s, 0], [0.045 * s, 0], [0, 0.078 * s]], 0.05 * s), p.glass);
    else b.add(pr, G.prism(p.shape, 0.04 * s, h), p.glass, { p: [0, h / 2, 0], r: [Math.PI / 2, 0, 0] });
    b.add(b.part('base'), G.box(0.16 * s, 0.004, 0.1 * s), 'plastic:#2b2b30', { p: [0, -0.002, 0] });
    if (p.rays) {
      const r = b.part('ray_in', b.root, { p: [0, 0.03 * s, 0] }); beam(b, r, [-0.16, -0.015], [-0.02 * s, 0.0], p.rays === 1 ? '#ffffff' : '#ffffff');
      const out = b.part('ray_out', b.root, { p: [0, 0.03 * s, 0] });
      if (p.rays === 1) beam(b, out, [0.02 * s, 0.0], [0.17, -0.03], '#ffffff');
      else RAINBOW.forEach((c, i) => beam(b, out, [0.02 * s, 0.0], [0.17, -0.07 + i * 0.017], c, 0.0018));
    }
  },
};

const lens = {
  ...base, id: 'lens', name: 'Lens', count: 29, tags: ['lens', 'convex', 'concave', 'focus', 'refraction', 'focal length', 'magnify'], effects: ['light_ray'],
  axes: { kind: ax([['convex', 'convex lens', [0.006, 0.006]], ['concave', 'concave lens', [-0.006, -0.006]], ['plano_convex', 'plano-convex lens', [0.007, 0]], ['plano_concave', 'plano-concave lens', [-0.007, 0]]]), radius: ax([['r2', '40 mm', 0.02], ['r3', '60 mm', 0.03], ['r4', '80 mm', 0.04]]), holder: ax([['stand', 'on stand', 'stand'], ['ring', 'in ring', 'ring'], ['handle', 'magnifier', 'handle']]), rays: ax([['no', '', false], ['rays', 'with rays', true]]) },
  build(b, p) {
    const R = p.radius; const [f, bk] = p.kind; const y = R + 0.05;
    const l = b.part('lens', b.root, { p: [0, y, 0], r: [0, 0, Math.PI / 2] });
    const sf = (f * R) / 0.02; const sb = (bk * R) / 0.02;
    b.add(l, lensGeo(R, sf, sb, 0.002 + Math.max(0, -sf, -sb)), 'glass:#dff0ff');
    const h = b.part('holder');
    if (p.holder === 'stand') { b.add(h, G.box(0.08, 0.01, 0.06), 'iron', { p: [0, 0.005, 0] }); b.add(h, G.cyl(0.004, 0.004, 0.05, 8), 'iron', { p: [0, 0.03, 0] }); }
    else if (p.holder === 'ring') { b.add(h, G.torus(R + 0.003, 0.003, 6, 24), 'brass', { p: [0, y, 0], r: [0, Math.PI / 2, 0] }); b.add(h, G.box(0.08, 0.01, 0.06), 'iron', { p: [0, 0.005, 0] }); b.add(h, G.cyl(0.004, 0.004, y, 8), 'iron', { p: [0, y / 2, 0] }); }
    else { b.add(h, G.torus(R + 0.003, 0.003, 6, 24), 'black', { p: [0, y, 0], r: [0, Math.PI / 2, 0] }); b.add(h, G.cyl(0.007, 0.007, 0.09, 10), 'wood', { p: [0, y - R - 0.05, 0] }); }
    if (p.rays) {
      const r = b.part('rays', b.root, { p: [0, y, 0] });
      for (const dz of [-0.6, -0.3, 0.3, 0.6]) {
        const z0 = dz * R; const conv = f + bk > 0; const fl = 0.14;
        beam(b, r, [-0.2, z0], [0, z0], '#ffe14d', 0.0016);
        beam(b, r, [0, z0], conv ? [fl, 0] : [fl, z0 * 2.2], '#ffe14d', 0.0016);
      }
    }
  },
};

const mirror = {
  ...base, id: 'mirror', name: 'Mirror', count: 18, tags: ['mirror', 'reflection', 'concave', 'convex', 'plane', 'image'], effects: ['light_ray'],
  axes: { kind: ax([['plane', 'plane mirror', 0], ['concave', 'concave mirror', 1], ['convex', 'convex mirror', -1]]), size: ax([['s', 'small', 0.7], ['m', '', 1], ['l', 'large', 1.3]]), rays: ax([['no', '', false], ['rays', 'with reflected rays', true]]), frame: colors(['wood', 'black', 'brass']) },
  build(b, p) {
    const s = p.size; const R = 0.07 * s;
    const m = b.part('mirror', b.root, { p: [0, R + 0.05, 0], r: [0, 0, Math.PI / 2] });
    if (p.kind === 0) b.add(m, G.box(0.006, R * 2, R * 1.4), 'chrome');
    else b.add(m, G.lathe([[0, 0.0], [R * 0.5, p.kind * 0.008 * s], [R, p.kind * 0.03 * s]].map(([r, y]) => [r, -y]), 20), 'chrome', { r: [0, 0, 0] });
    const fr = b.part('frame'); b.add(fr, G.box(0.1, 0.01, 0.07), p.frame, { p: [0, 0.005, 0] }); b.add(fr, G.cyl(0.005, 0.005, 0.05, 8), p.frame, { p: [0, 0.03, 0] });
    if (p.rays) {
      const r = b.part('rays');
      for (const dy of [-0.5, 0, 0.5]) { const y = R + 0.05 + dy * R; beam(b, r, [-0.22, y + dy * 0.0], [0, y], '#ffe14d', 0.0016); beam(b, r, [0, y], p.kind === 1 ? [-0.1, R + 0.05] : p.kind === -1 ? [-0.18, y + dy * 0.2] : [-0.18, y + dy * 0.1], '#ffe14d', 0.0016); }
    }
  },
};

const bench = {
  ...base, id: 'optical_bench', name: 'Optical bench', count: 20, tags: ['optical bench', 'lens', 'image', 'screen', 'focal length', 'object distance'], effects: ['light_ray'],
  axes: { obj: ax([['candle', 'candle object', 'candle'], ['arrow', 'arrow object', 'arrow'], ['led', 'lamp object', 'led']]), lensx: ax([['near', 'object close to lens', 0.45], ['mid', 'object at twice focal length', 0.5], ['far', 'object far from lens', 0.62]]), screen: ax([['near', 'screen near', 0.8], ['far', 'screen far', 0.9]]), rail: colors(['steel', 'black']) },
  build(b, p) {
    const L = 0.9;
    const r = b.part('rail'); b.add(r, G.box(L, 0.012, 0.04), p.rail, { p: [0, 0.006, 0] });
    const ticks = []; for (let i = 0; i <= 30; i++) ticks.push(G.at(G.box(0.001, 0.0006, i % 5 ? 0.008 : 0.016), { p: [-L / 2 + 0.02 + (i * (L - 0.04)) / 30, 0.0125, 0.012] })); b.add(r, G.merge(ticks), 'white');
    const o = b.part('object', b.root, { p: [-L / 2 + 0.06, 0.012, 0] });
    b.add(o, G.box(0.03, 0.015, 0.03), 'iron', { p: [0, 0.0075, 0] });
    if (p.obj === 'candle') { b.add(o, G.cyl(0.008, 0.008, 0.06, 12), 'plastic:#f6efe0', { p: [0, 0.045, 0] }); b.add(b.part('flame', o), G.cone(0.005, 0.02, 8), 'glow:#ffb83d', { p: [0, 0.085, 0] }); }
    else if (p.obj === 'arrow') { b.add(o, G.cyl(0.002, 0.002, 0.06, 6), 'plastic:red', { p: [0, 0.045, 0] }); b.add(o, G.cone(0.007, 0.015, 8), 'plastic:red', { p: [0, 0.08, 0] }); }
    else { b.add(o, G.sphere(0.014, 12, 8), 'glow:#fff0a0', { p: [0, 0.035, 0] }); }
    const lx = -L / 2 + 0.06 + (p.lensx - 0.35) * 0.8;
    const ln = b.part('lens', b.root, { p: [lx, 0.012, 0] });
    b.add(ln, G.box(0.03, 0.015, 0.03), 'iron', { p: [0, 0.0075, 0] });
    b.add(ln, lensGeo(0.025, 0.012, 0.012, 0.002), 'glass:#dff0ff', { p: [0, 0.05, 0], r: [0, 0, Math.PI / 2] });
    const sc = b.part('screen', b.root, { p: [-L / 2 + p.screen * L - 0.03, 0.012, 0] });
    b.add(sc, G.box(0.03, 0.015, 0.03), 'iron', { p: [0, 0.0075, 0] }); b.add(sc, G.box(0.004, 0.09, 0.08), 'white', { p: [0, 0.06, 0] });
  },
};

const microscope = {
  ...base, subjects: ['biology', 'physics'], grade: '6-8', id: 'microscope', name: 'Compound microscope', count: 24, tags: ['microscope', 'magnify', 'slide', 'objective', 'eyepiece', 'cells', 'lab'], effects: ['light_ray', 'glow_pulse'],
  axes: { body: ax([['white', 'white body', 'plastic:#eeeeea'], ['black', 'black body', 'plastic:#1f2024'], ['blue', 'blue body', 'plastic:#2f62c8'], ['grey', 'grey body', 'plastic:#8c9097']]), slide: ax([['none', 'no slide', 0], ['stained', 'stained slide', 1], ['green', 'plant slide', 2]]), lamp: ax([['off', 'lamp off', false], ['on', 'lamp on', true]]), turret: ax([['t3', 'three objectives', 3], ['t4', 'four objectives', 4]]) },
  build(b, p) {
    const m = p.body;
    b.add(b.part('base'), G.box(0.18, 0.03, 0.14), m, { p: [0, 0.015, 0] });
    b.add(b.part('arm'), G.tube([[0, 0.03, -0.05], [0, 0.18, -0.07], [0, 0.3, -0.05], [0, 0.34, 0.0]], 0.014, 14, 8), m);
    b.add(b.part('stage'), G.box(0.11, 0.008, 0.1), 'iron', { p: [0, 0.12, 0.02] });
    b.add(b.part('lamp'), G.cyl(0.018, 0.02, 0.012, 14), p.lamp ? 'glow:#fff0a0' : 'plastic:#cfcfcf', { p: [0, 0.036, 0.03] });
    if (p.slide) { b.add(b.part('slide'), G.box(0.075, 0.002, 0.025), 'glass', { p: [0, 0.1255, 0.02] }); b.add(b.part('specimen'), G.cyl(0.006, 0.006, 0.0015, 10), p.slide === 1 ? 'plastic:#8a3fa0' : 'plastic:#3fa854', { p: [0, 0.1275, 0.02] }); }
    const tube = b.part('tube', b.root, { p: [0, 0.2, 0.02], r: [0.35, 0, 0] });
    b.add(tube, G.cyl(0.02, 0.02, 0.18, 16), m, { p: [0, 0, 0] });
    b.add(b.part('eyepiece', tube), G.cyl(0.013, 0.015, 0.05, 14), 'black', { p: [0, 0.115, 0] });
    const tur = b.part('turret', b.root, { p: [0, 0.15, 0.058] });
    b.add(tur, G.cyl(0.03, 0.03, 0.012, 16), 'iron', { p: [0, 0.008, 0] });
    for (let i = 0; i < p.turret; i++) { const a = (i / p.turret) * Math.PI * 2; b.add(b.part('objective', tur), G.cyl(0.006 + i * 0.0015, 0.004, 0.03 + i * 0.006, 10), 'chrome', { p: [Math.sin(a) * 0.022, -0.012, Math.cos(a) * 0.022] }); }
    for (const sx of [-1, 1]) b.add(b.part('focus_knob'), G.cyl(0.016, 0.016, 0.016, 14), 'black', { p: [sx * 0.04, 0.09, -0.05], r: [0, 0, Math.PI / 2] });
  },
};

export const optics = [prism, lens, mirror, bench, microscope];
