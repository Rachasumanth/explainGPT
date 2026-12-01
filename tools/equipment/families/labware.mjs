import { G, ax, rng } from '../kit.mjs';
import { LIQUIDS, graduations, vessel } from '../vessel.mjs';

const liquids = ax(LIQUIDS.map(([k, l, color, formula]) => [k, l, { color, formula }]));
const fills = ax([['f30', '30% full', 0.3], ['f55', 'half full', 0.55], ['f80', '80% full', 0.8]]);
const marks = ax([['grad', 'graduated', true], ['plain', 'plain', false]]);
const base = { category: 'labware', subjects: ['chemistry'], grade: '6-8' };

// Points on a sphere of radius R centred at (0, R) from the bottom pole up to angle `to` (radians from the bottom).
const bowl = (R, to, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = (to * i) / n; return [R * Math.sin(a), R - R * Math.cos(a)]; });

const beaker = {
  ...base, id: 'beaker', name: 'Beaker', count: 46, tags: ['beaker', 'glassware', 'container', 'mixing', 'liquid'], effects: ['liquid_wave', 'bubble_rise', 'vapor_plume'],
  axes: { vol: ax([['50ml', '50 mL', 50], ['100ml', '100 mL', 100], ['250ml', '250 mL', 250], ['400ml', '400 mL', 400], ['600ml', '600 mL', 600], ['1l', '1 L', 1000]]), liquid: liquids, fill: fills, marks },
  build(b, p) {
    const s = Math.cbrt(p.vol / 250); const r = 0.035 * s; const h = 0.095 * s;
    vessel(b, b.root, [[0, 0], [r * 0.92, 0], [r, 0.004 * s], [r, h], [r * 1.07, h + 0.004]], { liquid: p.liquid.color, fill: p.fill });
    if (p.marks) graduations(b, b.root, r, h * 0.15, h * 0.85, 9);
    b.label(b.root, p.liquid.formula, { p: [0, h * 0.5, r * 1.01] }, [r * 0.8, h * 0.16]);
  },
};

const conicalFlask = {
  ...base, id: 'conical_flask', name: 'Conical flask', count: 38, tags: ['erlenmeyer', 'flask', 'glassware', 'titration', 'conical'], effects: ['liquid_wave', 'bubble_rise', 'vapor_plume'],
  axes: { vol: ax([['50ml', '50 mL', 50], ['125ml', '125 mL', 125], ['250ml', '250 mL', 250], ['500ml', '500 mL', 500], ['1l', '1 L', 1000]]), liquid: liquids, fill: fills, stopper: ax([['open', 'open', null], ['cork', 'cork stopper', 'cork'], ['rubber', 'rubber stopper', 'rubber']]) },
  build(b, p) {
    const s = Math.cbrt(p.vol / 250); const R = 0.05 * s; const h = 0.14 * s; const nr = 0.016 * s;
    const profile = [[0, 0], [R * 0.9, 0], [R, 0.004], [R * 0.97, h * 0.1], [nr * 1.1, h * 0.7], [nr, h * 0.74], [nr, h], [nr * 1.25, h + 0.004]];
    vessel(b, b.root, profile, { liquid: p.liquid.color, fill: p.fill * 0.7 });
    if (p.stopper) { const st = b.part('stopper'); b.add(st, G.cyl(nr * 0.95, nr * 0.75, 0.02 * s, 16), p.stopper, { p: [0, h + 0.004, 0] }); }
    b.label(b.root, p.liquid.formula, { p: [0, h * 0.28, R * 0.93], r: [-0.28, 0, 0] }, [R * 0.7, h * 0.12]);
  },
};

const roundFlask = {
  ...base, id: 'round_flask', name: 'Round-bottom flask', count: 28, tags: ['flask', 'round bottom', 'distillation', 'glassware', 'reflux'], effects: ['liquid_wave', 'bubble_rise', 'vapor_plume'],
  axes: { vol: ax([['100ml', '100 mL', 100], ['250ml', '250 mL', 250], ['500ml', '500 mL', 500], ['1l', '1 L', 1000]]), liquid: liquids, fill: ax([['f30', '30% full', 0.28], ['f55', 'half full', 0.45]]), ring: ax([['ring', 'cork ring', true], ['bare', 'no ring', false]]) },
  build(b, p) {
    const R = 0.045 * Math.cbrt(p.vol / 250); const neck = R * 0.9; const nr = R * 0.32;
    const profile = [...bowl(R, 2.5, 14).slice(0), [nr * 1.0, R * 2 - R * 0.1], [nr, R * 2 + neck], [nr * 1.2, R * 2 + neck + 0.004]];
    const lift = p.ring ? 0.012 : 0;
    const g = b.group('', b.root, { p: [0, lift, 0] });
    vessel(b, g, profile, { liquid: p.liquid.color, fill: p.fill * 0.8 });
    if (p.ring) { const s = b.part('stand'); b.add(s, G.torus(R * 0.5, 0.01, 8, 20), 'cork', { p: [0, 0.01, 0], r: [Math.PI / 2, 0, 0] }); }
  },
};

const volumetricFlask = {
  ...base, id: 'volumetric_flask', name: 'Volumetric flask', count: 16, tags: ['flask', 'volumetric', 'measure', 'dilution', 'glassware'], effects: ['liquid_wave'],
  axes: { vol: ax([['50ml', '50 mL', 50], ['100ml', '100 mL', 100], ['250ml', '250 mL', 250], ['500ml', '500 mL', 500], ['1l', '1 L', 1000]]), liquid: ax(LIQUIDS.slice(0, 4).map(([k, l, color, formula]) => [k, l, { color, formula }])), stopper: ax([['glass', 'glass stopper', 'glass'], ['blue', 'blue stopper', 'plastic:blue']]) },
  build(b, p) {
    const s = Math.cbrt(p.vol / 250); const R = 0.045 * s; const nr = 0.011 * s; const neckH = 0.1 * s;
    const body = bowl(R, 2.2, 12);
    const profile = [...body, [nr, R * 2 - R * 0.12], [nr, R * 2 + neckH], [nr * 1.2, R * 2 + neckH + 0.004]];
    vessel(b, b.root, profile, { liquid: p.liquid.color, fill: 0.72 });
    const m = b.part('mark'); b.add(m, G.torus(nr * 1.04, 0.0008, 4, 20), 'red', { p: [0, R * 2 + neckH * 0.55, 0], r: [Math.PI / 2, 0, 0] });
    const st = b.part('stopper'); b.add(st, G.cyl(nr * 1.1, nr * 0.8, 0.02 * s + 0.01, 16), p.stopper, { p: [0, R * 2 + neckH + 0.01, 0] });
  },
};

const tubeSizes = ax([['12x75', '12 x 75 mm', [0.006, 0.075]], ['16x100', '16 x 100 mm', [0.008, 0.1]], ['18x150', '18 x 150 mm', [0.009, 0.15]], ['25x200', '25 x 200 mm', [0.0125, 0.2]]]);
const tubeProfile = (r, h) => [...bowl(r, Math.PI / 2, 6).map(([x, y]) => [x, y]), [r, h], [r * 1.12, h + 0.002]];

const testTube = {
  ...base, id: 'test_tube', name: 'Test tube', count: 40, tags: ['test tube', 'glassware', 'reaction', 'sample'], effects: ['liquid_wave', 'bubble_rise'],
  axes: { size: tubeSizes, liquid: liquids, fill: fills, closure: ax([['open', 'open', null], ['cork', 'cork', 'cork']]) },
  build(b, p) {
    const [r, h] = p.size;
    b.root.setTranslation([0, 0, 0]);
    const g = b.group('', b.root, { p: [0, 0, 0], r: [0, 0, 0] });
    vessel(b, g, tubeProfile(r, h), { liquid: p.liquid.color, fill: p.fill, seg: 20 });
    if (p.closure) { const c = b.part('cork', g); b.add(c, G.cyl(r * 0.95, r * 0.75, 0.018, 14), 'cork', { p: [0, h + 0.002, 0] }); }
    b.label(g, p.liquid.formula, { p: [0, h * 0.5, r * 1.01], r: [0, 0, 0] }, [r * 1.1, h * 0.14]);
  },
};

const testTubeRack = {
  ...base, id: 'test_tube_rack', name: 'Test tube rack', count: 24, tags: ['rack', 'test tube', 'holder', 'samples', 'glassware'], effects: ['liquid_wave'],
  axes: { slots: ax([['4', '4 slots', 4], ['6', '6 slots', 6], ['8', '8 slots', 8], ['10', '10 slots', 10], ['12', '12 slots', 12]]), content: ax([['empty', 'empty', 0], ['mixed', 'mixed colours', 1], ['rainbow', 'rainbow', 2]]), frame: ax([['wood', 'wooden', 'wood'], ['blue', 'blue plastic', 'plastic:blue'], ['steel', 'wire', 'steel']]) },
  build(b, p) {
    const n = p.slots; const pitch = 0.032; const w = n * pitch + 0.02;
    const rack = b.part('rack');
    b.add(rack, G.box(w, 0.012, 0.06), p.frame, { p: [0, 0.03, 0] });
    b.add(rack, G.box(w, 0.012, 0.06), p.frame, { p: [0, 0.075, 0] });
    for (const sx of [-1, 1]) b.add(rack, G.box(0.012, 0.09, 0.06), p.frame, { p: [sx * (w / 2 - 0.006), 0.045, 0] });
    const palette = ['water', 'copper_sulfate', 'hcl', 'indicator', 'kmno4', 'chlorophyll'];
    for (let i = 0; i < n; i++) {
      if (p.content === 0) break;
      const li = LIQUIDS.find((l) => l[0] === palette[p.content === 1 ? (i % 2 ? 0 : 1) : i % palette.length]);
      const t = b.part('tube', b.root, { p: [-w / 2 + 0.01 + pitch * (i + 0.5), 0.03, 0] });
      vessel(b, t, tubeProfile(0.0075, 0.1), { liquid: li[2], fill: 0.5, seg: 10 });
    }
  },
};

const gradCyl = {
  ...base, id: 'graduated_cylinder', name: 'Graduated cylinder', count: 40, tags: ['cylinder', 'measure', 'volume', 'glassware', 'graduated'], effects: ['liquid_wave'],
  axes: { vol: ax([['10ml', '10 mL', [10, 0.008, 0.11]], ['25ml', '25 mL', [25, 0.0105, 0.15]], ['50ml', '50 mL', [50, 0.0135, 0.19]], ['100ml', '100 mL', [100, 0.0165, 0.25]], ['250ml', '250 mL', [250, 0.0225, 0.31]], ['500ml', '500 mL', [500, 0.028, 0.37]]]), liquid: liquids, fill: fills, foot: ax([['hex', 'hex base', 6], ['round', 'round base', 24]]) },
  build(b, p) {
    const [, r, h] = p.vol;
    const foot = b.part('foot');
    b.add(foot, G.cyl(r * 1.9, r * 2.2, 0.012, p.foot), 'plastic:white', { p: [0, 0.006, 0] });
    const g = b.group('', b.root, { p: [0, 0.012, 0] });
    vessel(b, g, [[0, 0], [r, 0], [r, h], [r * 1.12, h + 0.003]], { liquid: p.liquid.color, fill: p.fill, seg: 20 });
    graduations(b, g, r, h * 0.1, h * 0.92, 10);
  },
};

const flameKinds = ax([['off', 'unlit', 0], ['low', 'low blue flame', 1], ['high', 'roaring blue flame', 2], ['yellow', 'safety yellow flame', 3]]);
const bunsen = {
  ...base, id: 'bunsen_burner', name: 'Bunsen burner', count: 24, tags: ['bunsen', 'burner', 'heat', 'flame', 'gas'], effects: ['flame_flicker', 'vapor_plume'],
  axes: { flame: flameKinds, body: ax([['steel', 'steel', 'steel'], ['black', 'black', 'iron'], ['brass', 'brass', 'brass']]), air: ax([['open', 'air hole open', 0.014], ['closed', 'air hole closed', 0.0]]), hose: ax([['none', '', ''], ['red', 'red gas hose', 'plastic:red'], ['green', 'green gas hose', 'plastic:green']]) },
  build(b, p) {
    const bs = b.part('base'); b.add(bs, G.cyl(0.04, 0.05, 0.018, 24), p.body, { p: [0, 0.009, 0] });
    const barrel = b.part('barrel'); b.add(barrel, G.cyl(0.0085, 0.0095, 0.1, 18), p.body, { p: [0, 0.07, 0] });
    const collar = b.part('collar'); b.add(collar, G.cyl(0.0125, 0.0125, 0.03, 18), 'steel', { p: [0, 0.04, 0] });
    if (p.air > 0) b.add(collar, G.cyl(0.004, 0.004, 0.03, 8), 'black', { p: [0.0125, 0.04, 0], r: [0, 0, Math.PI / 2] });
    if (p.hose) { const h = b.part('hose'); b.add(h, G.tube([[0.03, 0.018, 0], [0.07, 0.012, 0.02], [0.11, 0.03, 0.06], [0.15, 0.01, 0.08]], 0.005, 16, 6), p.hose); b.add(b.root, G.cyl(0.005, 0.005, 0.03, 8), 'steel', { p: [0.02, 0.025, 0], r: [0, 0, Math.PI / 2] }); }
    const f = p.flame;
    if (f) {
      const fl = b.part('flame');
      const hgt = [0, 0.05, 0.09, 0.12][f];
      const col = f === 3 ? '#ffb83d' : '#5aa6ff';
      b.add(fl, G.cone(0.011, hgt, 14), `glow:${col}`, { p: [0, 0.12 + hgt / 2, 0] });
      if (f !== 3) b.add(fl, G.cone(0.006, hgt * 0.5, 12), 'glow:#bfe0ff', { p: [0, 0.12 + hgt * 0.25, 0] });
    }
  },
};

const burette = {
  ...base, id: 'burette_stand', name: 'Burette on stand', count: 16, tags: ['burette', 'titration', 'stand', 'clamp', 'volumetric analysis'], effects: ['liquid_wave', 'bubble_rise'],
  axes: { vol: ax([['25ml', '25 mL', 0.38], ['50ml', '50 mL', 0.5]]), liquid: ax(LIQUIDS.slice(0, 5).map(([k, l, color, formula]) => [k, l, { color, formula }])), level: ax([['full', 'full', 0.9], ['mid', 'half used', 0.55]]), tap: ax([['closed', 'tap closed', 0], ['open', 'tap open', 1]]) },
  build(b, p) {
    const h = p.vol;
    const st = b.part('stand');
    b.add(st, G.box(0.16, 0.02, 0.1), 'iron', { p: [-0.05, 0.01, 0] });
    b.add(st, G.cyl(0.006, 0.006, 0.7, 12), 'steel', { p: [-0.1, 0.37, 0] });
    const clamp = b.part('clamp'); b.add(clamp, G.box(0.1, 0.014, 0.02), 'steel', { p: [-0.05, 0.62, 0] }); b.add(clamp, G.cyl(0.01, 0.01, 0.03, 12), 'black', { p: [0, 0.62, 0], r: [Math.PI / 2, 0, 0] });
    const y0 = 0.25;
    const g = b.group('', b.root, { p: [0, y0, 0] });
    vessel(b, g, [[0, 0.0], [0.006, 0.0], [0.009, 0.02], [0.009, h], [0.01, h + 0.002]], { liquid: p.liquid.color, fill: p.level, seg: 14 });
    graduations(b, g, 0.009, 0.05, h - 0.03, 11);
    const tap = b.part('tap', g, { p: [0, 0.01, 0] }); b.add(tap, G.cyl(0.003, 0.003, 0.03, 8), 'plastic:orange', { r: [0, 0, p.tap ? 0 : Math.PI / 2] });
    const tip = b.part('tip', g); b.add(tip, G.cyl(0.002, 0.001, 0.03, 8), 'glass', { p: [0, -0.03, 0] });
    if (p.tap) b.add(tip, G.sphere(0.003, 8, 6), `liquid:${p.liquid.color}`, { p: [0, -0.055, 0] });
    const fl = b.part('flask', b.root); b.add(fl, G.lathe([[0, 0], [0.04, 0], [0.04, 0.01], [0.011, 0.1], [0.011, 0.13]], 16), 'glass');
  },
};

const funnel = {
  ...base, id: 'filter_funnel', name: 'Filter funnel', count: 16, tags: ['funnel', 'filtration', 'filter paper', 'separation', 'glassware'], effects: ['liquid_wave'],
  axes: { size: ax([['50', '50 mm', 0.025], ['75', '75 mm', 0.0375], ['100', '100 mm', 0.05], ['150', '150 mm', 0.075]]), paper: ax([['paper', 'with filter paper', true], ['bare', 'bare', false]]), liquid: ax(LIQUIDS.slice(0, 4).map(([k, l, color, formula]) => [k, l, { color, formula }])) },
  build(b, p) {
    const R = p.size; const h = R * 1.5;
    const g = b.group('', b.root, { p: [0, 0.07, 0] });
    const fn = b.part('funnel', g);
    b.add(fn, G.lathe([[0.003, -0.06], [0.004, -0.05], [0.004, -0.02], [R, h - 0.02], [R * 1.04, h - 0.02]], 22), 'glass');
    if (p.paper) { const pa = b.part('paper', g); b.add(pa, G.lathe([[0.001, -0.015], [R * 0.9, h - 0.025]], 22), 'paper'); }
    const lq = b.part('liquid', g); b.add(lq, G.lathe([[0.001, -0.01], [R * 0.7, h * 0.6], [0.001, h * 0.6]], 18), `liquid:${p.liquid.color}`);
    const flask = b.part('flask'); b.add(flask, G.lathe([[0, 0], [0.04, 0], [0.04, 0.012], [0.012, 0.075], [0.012, 0.085]], 18), 'glass');
  },
};

const petri = {
  ...base, subjects: ['biology', 'chemistry'], id: 'petri_dish', name: 'Petri dish', count: 36, tags: ['petri', 'culture', 'bacteria', 'agar', 'microbiology'], effects: ['grow_scale'],
  axes: { dia: ax([['60', '60 mm', 0.03], ['90', '90 mm', 0.045], ['100', '100 mm', 0.05], ['150', '150 mm', 0.075]]), agar: ax([['nutrient', 'nutrient agar', '#e8d79a'], ['blood', 'blood agar', '#a8322e'], ['mac', 'MacConkey agar', '#e07aa0'], ['green', 'selective agar', '#8bc46a'], ['empty', 'empty dish', null]]), lid: ax([['on', 'lid on', 'on'], ['off', 'lid off', 'off'], ['ajar', 'lid ajar', 'ajar']]), colonies: ax([['none', 'clean', 0], ['few', 'few colonies', 6], ['many', 'many colonies', 24]]) },
  build(b, p, v) {
    const R = p.dia;
    const dish = b.part('dish'); b.add(dish, G.lathe([[0, 0], [R, 0], [R, 0.014]], 28), 'glass');
    if (p.agar) { const m = b.part('medium'); b.add(m, G.cyl(R * 0.96, R * 0.96, 0.007, 28), `liquid:${p.agar}`, { p: [0, 0.0045, 0] }); }
    if (p.colonies && p.agar) {
      const rand = rng(v.id); const geos = [];
      for (let i = 0; i < p.colonies; i++) { const a = rand() * Math.PI * 2; const d = Math.sqrt(rand()) * R * 0.82; geos.push(G.at(G.sphere(0.0015 + rand() * 0.002, 8, 5), { p: [Math.cos(a) * d, 0.009, Math.sin(a) * d], s: [1, 0.5, 1] })); }
      b.add(b.part('colonies'), G.merge(geos), p.colonies > 10 ? 'plastic:#f4f0dc' : 'plastic:#f2c94c');
    }
    const lidPos = { on: { p: [0, 0.003, 0] }, off: { p: [R * 2.3, 0.003, 0] }, ajar: { p: [R * 0.35, 0.016, 0], r: [0, 0, 0.12] } }[p.lid];
    const lid = b.part('lid', b.root, lidPos);
    b.add(lid, G.lathe([[0, 0.016], [R * 1.04, 0.016], [R * 1.04, 0.002]], 28), 'glass');
  },
};

const reagent = {
  ...base, id: 'reagent_bottle', name: 'Reagent bottle', count: 32, tags: ['bottle', 'reagent', 'dropper', 'chemicals', 'storage'], effects: ['liquid_wave'],
  axes: { size: ax([['30', '30 mL', 0.05], ['60', '60 mL', 0.07], ['125', '125 mL', 0.095], ['250', '250 mL', 0.12]]), glass: ax([['clear', 'clear glass', 'glass'], ['amber', 'amber glass', 'glass:#b8742a'], ['blue', 'cobalt glass', 'glass:#2d52b3']]), cap: ax([['dropper', 'dropper cap', 'dropper'], ['screw', 'screw cap', 'screw'], ['stopper', 'glass stopper', 'stopper']]), liquid: ax(LIQUIDS.slice(0, 4).map(([k, l, color, formula]) => [k, l, { color, formula }])) },
  build(b, p) {
    const h = p.size; const r = h * 0.3;
    vessel(b, b.root, [[0, 0], [r * 0.9, 0], [r, 0.004], [r, h * 0.62], [r * 0.45, h * 0.78], [r * 0.4, h * 0.95]], { liquid: p.liquid.color, fill: 0.62, glass: p.glass });
    const cap = b.part('cap');
    if (p.cap === 'dropper') { b.add(cap, G.cyl(r * 0.48, r * 0.48, 0.016, 14), 'black', { p: [0, h * 0.96, 0] }); b.add(cap, G.hemi(r * 0.4, 12, 6), 'rubber', { p: [0, h * 0.96 + 0.008, 0], s: [1, 1.8, 1] }); }
    else if (p.cap === 'screw') b.add(cap, G.cyl(r * 0.5, r * 0.5, 0.022, 16), 'plastic:white', { p: [0, h * 0.97, 0] });
    else b.add(cap, G.cyl(r * 0.5, r * 0.35, 0.03, 12), 'glass', { p: [0, h * 0.97, 0] });
    b.label(b.root, p.liquid.formula, { p: [0, h * 0.34, r * 1.01] }, [r * 1.3, h * 0.25], 'paper');
  },
};

const thermometer = {
  ...base, subjects: ['physics', 'chemistry'], id: 'thermometer', name: 'Thermometer', count: 14, tags: ['thermometer', 'temperature', 'heat', 'measure'], effects: [],
  axes: { range: ax([['110', '-10 to 110 C', 0.2], ['150', '-20 to 150 C', 0.26], ['360', '-30 to 360 C', 0.3]]), fluid: ax([['red', 'red alcohol', 'red'], ['silver', 'silver', 'chrome']]), temp: ax([['t20', 'room temperature', 0.3], ['t60', 'warm', 0.55], ['t90', 'hot', 0.8]]) },
  build(b, p) {
    const L = p.range;
    const stem = b.part('stem'); b.add(stem, G.cyl(0.0035, 0.0035, L, 12), 'glass', { p: [0, L / 2 + 0.012, 0] });
    const bulb = b.part('bulb'); b.add(bulb, G.sphere(0.0065, 12, 8), 'glass', { p: [0, 0.008, 0] }); b.add(bulb, G.sphere(0.0045, 10, 6), p.fluid === 'red' ? 'red' : 'chrome', { p: [0, 0.008, 0] });
    const col = b.part('column'); const ch = (L - 0.04) * p.temp; b.add(col, G.cyl(0.0012, 0.0012, ch, 8), p.fluid === 'red' ? 'red' : 'chrome', { p: [0, 0.01 + ch / 2, 0] });
    const sc = b.part('scale'); b.add(sc, G.box(0.0015, L * 0.7, 0.008), 'white', { p: [0.0042, L * 0.5, 0] });
    const ticks = []; for (let i = 0; i < 14; i++) ticks.push(G.at(G.box(0.002, 0.0006, i % 5 === 0 ? 0.007 : 0.004), { p: [0.0048, 0.04 + (L * 0.6 * i) / 13, 0] }));
    b.add(sc, G.merge(ticks), 'black');
  },
};

const balance = {
  ...base, subjects: ['physics', 'math'], id: 'beam_balance', name: 'Beam balance', count: 16, tags: ['balance', 'mass', 'weight', 'scale', 'measure', 'equal'], effects: [],
  axes: { left: ax([['l0', '', 0], ['l1', 'one block left', 1], ['l2', 'two blocks left', 2], ['l3', 'three blocks left', 3]]), right: ax([['r0', 'empty right', 0], ['r1', 'one block right', 1], ['r2', 'two blocks right', 2], ['r3', 'three blocks right', 3]]), pan: ax([['steel', 'steel pans', 'steel'], ['brass', 'brass pans', 'brass']]) },
  build(b, p) {
    const tilt = Math.max(-0.35, Math.min(0.35, (p.right - p.left) * 0.12));
    const st = b.part('stand'); b.add(st, G.cyl(0.07, 0.08, 0.02, 20), 'iron', { p: [0, 0.01, 0] }); b.add(st, G.cyl(0.01, 0.014, 0.26, 12), 'iron', { p: [0, 0.15, 0] });
    const beam = b.part('beam', b.root, { p: [0, 0.28, 0], r: [0, 0, tilt] });
    b.add(beam, G.box(0.36, 0.01, 0.012), p.pan);
    const hang = (sign, n, name) => {
      const x = sign * 0.17;
      const pan = b.part(name, beam, { p: [x, 0, 0], r: [0, 0, -tilt] });
      b.add(pan, G.cyl(0.0008, 0.0008, 0.12, 6), 'steel', { p: [0, -0.06, 0] });
      b.add(pan, G.cyl(0.05, 0.04, 0.008, 22), p.pan, { p: [0, -0.125, 0] });
      for (let i = 0; i < n; i++) b.add(pan, G.box(0.03, 0.03, 0.03), ['blue', 'red', 'green'][i], { p: [(i - (n - 1) / 2) * 0.034, -0.105, 0] });
    };
    hang(-1, p.left, 'pan_left'); hang(1, p.right, 'pan_right');
  },
};

const heating = {
  ...base, id: 'heating_setup', name: 'Heating setup', count: 14, tags: ['tripod', 'gauze', 'heating', 'burner', 'boiling'], effects: ['flame_flicker', 'vapor_plume', 'bubble_rise', 'liquid_wave'],
  axes: { vessel: ax([['none', 'bare tripod', 'none'], ['beaker', 'with beaker', 'beaker'], ['dish', 'with evaporating dish', 'dish'], ['crucible', 'with crucible', 'crucible']]), flame: ax([['off', 'unlit', 0], ['low', 'low flame', 1], ['high', 'strong flame', 2]]), gauze: ax([['wire', 'wire gauze', '#8e9399'], ['ceramic', 'ceramic gauze', '#d9d2c0']]) },
  build(b, p) {
    const t = b.part('tripod');
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; b.add(t, G.tube([[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1], [Math.cos(a) * 0.065, 0.2, Math.sin(a) * 0.065]], 0.004, 2, 6), 'iron'); }
    b.add(t, G.torus(0.065, 0.004, 6, 24), 'iron', { p: [0, 0.195, 0], r: [Math.PI / 2, 0, 0] });
    const gz = b.part('gauze'); b.add(gz, G.cyl(0.065, 0.065, 0.003, 24), p.gauze, { p: [0, 0.2, 0] });
    if (p.vessel === 'beaker') vessel(b, b.part('beaker', b.root, { p: [0, 0.2, 0] }), [[0, 0], [0.035, 0], [0.035, 0.09], [0.037, 0.093]], { liquid: '#8cc8ff', fill: 0.6, seg: 20 });
    if (p.vessel === 'dish') b.add(b.part('dish'), G.lathe([[0, 0.2], [0.03, 0.203], [0.045, 0.225], [0.048, 0.226]], 20), 'plastic:#efe9db', { });
    if (p.vessel === 'crucible') b.add(b.part('crucible'), G.lathe([[0, 0.2], [0.012, 0.2], [0.018, 0.235], [0.02, 0.236]], 16), 'plastic:#f1efe6');
    b.add(b.part('burner'), G.cyl(0.009, 0.01, 0.1, 12), 'steel', { p: [0, 0.05, 0] });
    if (p.flame) { const h = p.flame === 1 ? 0.05 : 0.09; b.add(b.part('flame'), G.cone(0.011, h, 12), 'glow:#5aa6ff', { p: [0, 0.1 + h / 2, 0] }); }
  },
};

const sepFunnel = {
  ...base, id: 'separating_funnel', name: 'Separating funnel', count: 12, tags: ['separating funnel', 'extraction', 'immiscible', 'layers', 'density'], effects: ['liquid_wave', 'bubble_rise'],
  axes: { vol: ax([['100', '100 mL', 0.8], ['250', '250 mL', 1], ['500', '500 mL', 1.25]]), layers: ax([['one', 'one layer', 1], ['two', 'water and oil layers', 2]]), tap: ax([['closed', 'tap closed', 0], ['open', 'tap open', 1]]) },
  build(b, p) {
    const s = p.vol; const R = 0.04 * s;
    const g = b.group('', b.root, { p: [0, 0.08, 0] });
    const prof = [[0.004, 0], [0.005, 0.03], [R * 0.9, 0.1 * s], [R, 0.15 * s], [R * 0.9, 0.2 * s], [0.012, 0.26 * s], [0.012, 0.29 * s]];
    b.add(b.part('funnel', g), G.lathe(prof, 20), 'glass');
    const lq = b.part('liquid', g); b.add(lq, G.lathe([[0.001, 0.02], [R * 0.9, 0.1 * s], [R, 0.15 * s], [0.001, 0.15 * s]], 18), 'liquid:#8cc8ff');
    if (p.layers === 2) b.add(lq, G.lathe([[0.001, 0.15 * s], [R, 0.15 * s], [R * 0.9, 0.2 * s - 0.01], [0.001, 0.2 * s - 0.01]], 18), 'liquid:#e9b83a');
    b.add(b.part('stopper', g), G.cyl(0.014, 0.01, 0.025, 12), 'plastic:blue', { p: [0, 0.3 * s, 0] });
    b.add(b.part('tap', g, { p: [0, 0.02, 0] }), G.cyl(0.003, 0.003, 0.04, 8), 'plastic:orange', { r: [0, 0, p.tap ? 0 : Math.PI / 2] });
    const ring = b.part('ring'); b.add(ring, G.torus(0.03, 0.004, 6, 20), 'iron', { p: [0, 0.2 * s + 0.08, 0], r: [Math.PI / 2, 0, 0] }); b.add(ring, G.cyl(0.005, 0.005, 0.3, 8), 'iron', { p: [-0.06, 0.12 + 0.1, 0] }); b.add(ring, G.box(0.1, 0.012, 0.08), 'iron', { p: [-0.02, 0.006, 0] });
  },
};

export const labware = [beaker, conicalFlask, roundFlask, volumetricFlask, testTube, testTubeRack, gradCyl, bunsen, burette, funnel, petri, reagent, thermometer, balance, heating, sepFunnel];
