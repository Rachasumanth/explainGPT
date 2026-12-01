import * as THREE from 'three';
import { G, ax, rng } from '../kit.mjs';
import { capGeo, helixPoints } from '../shapes.mjs';

const base = { category: 'biology', subjects: ['biology'], grade: '6-8' };
const colors = (names) => ax(names.map((n) => [n, n, n]));

const cell = {
  ...base, id: 'cell_model', name: 'Cell model', count: 24, tags: ['cell', 'organelle', 'nucleus', 'mitochondria', 'membrane', 'cytoplasm', 'microscopic'], effects: ['grow_scale'], grade: '6-8',
  axes: { kind: ax([['animal', 'animal cell', 'animal'], ['plant', 'plant cell', 'plant'], ['bacteria', 'bacterial cell', 'bacteria']]), tint: ax([['pink', 'pink cytoplasm', '#f2b6c4'], ['blue', 'blue cytoplasm', '#a6cdf2'], ['green', 'green cytoplasm', '#b9e3a8'], ['amber', 'amber cytoplasm', '#f2d28f']]), cut: ax([['cut', 'cutaway', true], ['whole', 'whole', false]]) },
  build(b, p, v) {
    const rand = rng(v.id);
    const cut = p.cut; const tint = p.tint;
    const memb = b.std(tint, { alpha: 0.45, rough: 0.3, double: true, name: 'membrane' });
    if (p.kind === 'bacteria') {
      const body = b.part('membrane');
      b.add(body, G.lathe([[0, -0.07], [0.03, -0.06], [0.036, -0.03], [0.036, 0.03], [0.03, 0.06], [0, 0.07]], 20, cut ? 0 : 0, cut ? Math.PI * 1.5 : Math.PI * 2), memb, { r: [0, 0, Math.PI / 2], p: [0, 0.04, 0] });
      b.add(b.part('nucleoid'), G.tube(Array.from({ length: 24 }, (_, i) => [Math.sin(i * 1.7) * 0.05, 0.04 + Math.sin(i * 2.3) * 0.015, Math.cos(i * 1.3) * 0.015]), 0.002, 60, 4), 'plastic:#7a4fb5');
      b.add(b.part('flagellum'), G.tube(Array.from({ length: 16 }, (_, i) => [0.07 + i * 0.012, 0.04 + Math.sin(i * 0.9) * 0.012, 0]), 0.0014, 40, 4), 'plastic:#8a5a36');
      const ribo = []; for (let i = 0; i < 30; i++) ribo.push(G.at(G.sphere(0.0022, 5, 4), { p: [(rand() - 0.5) * 0.11, 0.04 + (rand() - 0.5) * 0.04, (rand() - 0.5) * 0.04] }));
      b.add(b.part('ribosomes'), G.merge(ribo), 'plastic:#3a3a3d');
      return;
    }
    const R = 0.06;
    const c = b.group('', b.root, { p: [0, R + 0.01, 0] });
    if (p.kind === 'plant') {
      b.add(b.part('cell_wall', c), G.box(R * 2.1, R * 1.7, R * 2.1), b.std('#6faa4e', { alpha: 0.35, double: true, name: 'cell_wall' }), { p: [0, 0, 0] });
    }
    b.add(b.part('membrane', c), new THREE.SphereGeometry(R * (p.kind === 'plant' ? 0.95 : 1), 24, 16, 0, cut ? Math.PI * 1.5 : Math.PI * 2), memb);
    b.add(b.part('nucleus', c), G.sphere(R * 0.28, 16, 10), 'plastic:#7a4fb5', { p: [R * 0.15, R * 0.05, R * 0.1] });
    b.add(b.part('nucleolus', c), G.sphere(R * 0.1, 10, 8), 'plastic:#3d2468', { p: [R * 0.2, R * 0.08, R * 0.3] });
    for (let i = 0; i < 4; i++) b.add(b.part('mitochondrion', c), G.sphere(R * 0.12, 10, 8), 'plastic:#e0623b', { p: [(rand() - 0.5) * R * 1.1, (rand() - 0.5) * R * 0.9, -R * 0.2 - rand() * R * 0.4], s: [1.8, 0.8, 0.8], r: [rand() * 3, rand() * 3, rand() * 3] });
    const golgi = b.part('golgi', c, { p: [-R * 0.35, -R * 0.1, R * 0.25] });
    for (let i = 0; i < 4; i++) b.add(golgi, G.torus(R * 0.14 - i * 0.002, 0.003, 5, 12), 'plastic:#f0c24b', { p: [0, i * 0.007, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.6] });
    if (p.kind === 'plant') {
      b.add(b.part('vacuole', c), G.sphere(R * 0.38, 16, 10), b.std('#8fd1ec', { alpha: 0.6, double: true, name: 'vacuole' }), { p: [-R * 0.3, R * 0.15, -R * 0.2] });
      for (let i = 0; i < 4; i++) b.add(b.part('chloroplast', c), G.sphere(R * 0.1, 10, 8), 'plastic:#2e8b3a', { p: [R * (0.4 + rand() * 0.3) * (i % 2 ? 1 : -1), (rand() - 0.5) * R, R * (0.2 + rand() * 0.4)], s: [1.5, 0.7, 1] });
    } else {
      b.add(b.part('lysosome', c), G.sphere(R * 0.07, 8, 6), 'plastic:#d6453d', { p: [-R * 0.45, R * 0.3, R * 0.35] });
    }
    const er = b.part('endoplasmic_reticulum', c, { p: [R * 0.15, R * 0.05, R * 0.1] });
    b.add(er, G.merge([0.36, 0.42, 0.48].map((k) => G.at(G.torus(R * k, 0.0035, 4, 18), { r: [Math.PI / 2 + k * 2, 0, 0] }))), 'plastic:#3b73d1');
  },
};

const dna = {
  ...base, id: 'dna_helix', name: 'DNA double helix', count: 24, tags: ['dna', 'helix', 'genetics', 'base pair', 'nucleotide', 'heredity', 'gene'], effects: ['rotate_orbit'], grade: '9-12',
  axes: { turns: ax([['t2', '2 turns', 2], ['t3', '3 turns', 3], ['t4', '4 turns', 4]]), scheme: ax([['classic', 'classic base colours', ['#d6453d', '#3b73d1', '#46a85a', '#f2cf2e']], ['pastel', 'pastel bases', ['#f4a3a0', '#a3c4f3', '#a8dba8', '#f6e3a1']], ['cool', 'cool bases', ['#2a9d9a', '#243b7a', '#7a4fb5', '#3b73d1']], ['warm', 'warm bases', ['#f0902b', '#d6453d', '#e283b0', '#f2cf2e']]]), strands: ax([['bw', 'grey backbone', ['#8c9097', '#8c9097']], ['rg', 'two-tone backbone', ['#d6453d', '#3b73d1']]]) },
  build(b, p) {
    const turns = p.turns; const R = 0.03; const pitch = 0.07; const per = 10;
    const mk = (phase, col, name) => {
      const pts = []; for (let i = 0; i <= turns * per * 2; i++) { const a = (i / (per * 2)) * Math.PI * 2 + phase; pts.push([Math.cos(a) * R, (i / (per * 2)) * pitch, Math.sin(a) * R]); }
      b.add(b.part(name), G.tube(pts, 0.004, turns * per * 2, 6), `plastic:${col}`);
    };
    mk(0, p.strands[0], 'backbone_a'); mk(Math.PI, p.strands[1], 'backbone_b');
    const sets = [[], [], [], []];
    for (let i = 0; i < turns * per; i++) {
      const a = (i / per) * Math.PI * 2; const y = (i / per) * pitch;
      const pair = i % 4; const other = [1, 0, 3, 2][pair];
      for (const [sign, ci] of [[1, pair], [-1, other]]) {
        // Half rung: a cylinder from the axis towards one strand, tipped onto the radial direction.
        const dir = new THREE.Vector3(Math.cos(a) * sign, 0, Math.sin(a) * sign);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        const m = new THREE.Matrix4().compose(new THREE.Vector3(dir.x * R * 0.5, y, dir.z * R * 0.5), q, new THREE.Vector3(1, 1, 1));
        const g = G.cyl(0.0035, 0.0035, R, 6); g.applyMatrix4(m); g.deleteAttribute('uv');
        sets[ci].push(g);
      }
    }
    sets.forEach((list, i) => { if (list.length) b.add(b.part('bases_' + 'ATGC'[i]), G.merge(list), `plastic:${p.scheme[i]}`); });
  },
};

const heart = {
  ...base, id: 'heart', name: 'Human heart', count: 14, tags: ['heart', 'circulation', 'ventricle', 'atrium', 'aorta', 'blood', 'cardiac'], effects: ['grow_scale', 'glow_pulse'], grade: '6-8',
  axes: { scheme: ax([['real', 'oxygen-coloured', ['#c0392b', '#3b5fc0', '#d9a3a0']], ['pink', 'single tone', ['#e08a8a', '#e08a8a', '#e8b0b0']], ['bright', 'bright teaching colours', ['#ff3b30', '#0a84ff', '#f2cf2e']]]), size: ax([['s', 'small', 0.75], ['m', '', 1], ['l', 'large', 1.3]]), valves: ax([['no', '', false], ['yes', 'with valves', true]]) },
  build(b, p) {
    const s = p.size; const [red, blue, tissue] = p.scheme;
    const g = b.group('', b.root, { p: [0, 0.07 * s, 0], s });
    b.add(b.part('left_ventricle', g), G.sphere(0.05, 20, 14), `plastic:${tissue}`, { p: [0.015, 0, 0], s: [0.9, 1.15, 0.85], r: [0, 0, -0.35] });
    b.add(b.part('right_ventricle', g), G.sphere(0.04, 18, 12), `plastic:${tissue}`, { p: [-0.032, 0.0, 0.015], s: [0.9, 1.05, 0.8], r: [0, 0, 0.2] });
    b.add(b.part('left_atrium', g), G.sphere(0.024, 14, 10), `plastic:${blue === red ? red : red}`, { p: [0.03, 0.055, -0.025] });
    b.add(b.part('right_atrium', g), G.sphere(0.026, 14, 10), `plastic:${blue}`, { p: [-0.04, 0.05, 0.0] });
    b.add(b.part('aorta', g), G.tube([[0.0, 0.045, 0.005], [0.0, 0.09, 0.0], [0.03, 0.115, -0.01], [0.055, 0.09, -0.02], [0.055, 0.04, -0.03]], 0.0085, 20, 8), `plastic:${red}`);
    b.add(b.part('pulmonary_artery', g), G.tube([[-0.015, 0.04, 0.03], [-0.02, 0.085, 0.03], [-0.005, 0.105, 0.015], [0.02, 0.11, 0.03]], 0.0065, 14, 8), `plastic:${blue}`);
    b.add(b.part('vena_cava', g), G.tube([[-0.045, 0.06, -0.005], [-0.05, 0.11, -0.01], [-0.05, 0.14, -0.01]], 0.0075, 8, 8), `plastic:${blue}`);
    b.add(b.part('pulmonary_vein', g), G.tube([[0.04, 0.065, -0.03], [0.06, 0.07, -0.05]], 0.005, 6, 6), `plastic:${red}`);
    if (p.valves) for (const [x, y, z] of [[0.0, 0.04, 0.01], [-0.025, 0.035, 0.02]]) b.add(b.part('valve', g), G.torus(0.01, 0.0025, 6, 14), 'plastic:#f2f2f0', { p: [x, y, z], r: [Math.PI / 2, 0, 0] });
  },
};

const plant = {
  ...base, id: 'plant', name: 'Plant', count: 30, tags: ['plant', 'growth', 'leaf', 'stem', 'root', 'photosynthesis', 'seed', 'flower'], effects: ['grow_scale'], grade: '3-5', subjects: ['biology'],
  axes: { kind: ax([['bean', 'bean sprout', 'bean'], ['sunflower', 'sunflower', 'sunflower'], ['tree', 'tree sapling', 'tree'], ['fern', 'fern', 'fern'], ['tulip', 'tulip', 'tulip'], ['cactus', 'cactus', 'cactus']]), stage: ax([['s1', 'young', 1], ['s2', 'growing', 2], ['s3', 'mature', 3]]), pot: ax([['pot', 'in pot', true], ['soil', 'in soil', false]]) },
  build(b, p, v) {
    const st = p.stage; const rand = rng(v.id);
    if (p.pot) { b.add(b.part('pot'), G.lathe([[0, 0], [0.035, 0], [0.05, 0.08], [0.056, 0.08], [0.056, 0.088], [0.048, 0.088]], 20), 'plastic:#c1663c'); b.add(b.part('soil'), G.cyl(0.049, 0.049, 0.004, 20), 'soil', { p: [0, 0.076, 0] }); }
    else b.add(b.part('soil'), G.cyl(0.07, 0.085, 0.03, 20), 'soil', { p: [0, 0.015, 0] });
    const y0 = p.pot ? 0.08 : 0.03;
    b.add(b.part('roots'), G.merge([-0.3, 0, 0.3].map((a) => G.at(G.tube([[0, y0, 0], [Math.sin(a) * 0.02, y0 - 0.025, 0.0], [Math.sin(a) * 0.04, y0 - 0.05, 0.01]], 0.0016, 6, 4), { }))), 'plastic:#e9dcc0');
    const H = 0.06 + st * 0.07;
    const stem = (h, col = 'leaf') => b.add(b.part('stem'), G.tube([[0, y0, 0], [0.004, y0 + h * 0.5, 0], [0, y0 + h, 0]], 0.003 + st * 0.0008, 8, 6), col);
    const leaf = (h, a, size, col = 'leaf') => b.add(b.part('leaf'), G.sphere(size, 10, 6), col, { p: [Math.cos(a) * size * 1.3, y0 + h, Math.sin(a) * size * 1.3], s: [1.4, 0.18, 0.8], r: [0, -a, 0.25] });
    if (p.kind === 'bean') { stem(H); for (let i = 0; i < st + 1; i++) leaf(H * (0.5 + i * 0.15), i * 2.4, 0.016 + st * 0.003); }
    else if (p.kind === 'sunflower') { stem(H * 1.4); for (let i = 0; i < st + 1; i++) leaf(H * (0.3 + i * 0.2), i * 2.1, 0.022); const fl = b.part('flower', b.root, { p: [0, y0 + H * 1.4, 0.01], r: [0.4, 0, 0] }); b.add(fl, G.cyl(0.018 + st * 0.004, 0.018 + st * 0.004, 0.008, 16), 'plastic:#5a3a1e'); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.add(fl, G.sphere(0.012, 6, 4), 'plastic:#f2c21e', { p: [Math.cos(a) * (0.03 + st * 0.005), 0, Math.sin(a) * (0.03 + st * 0.005)], s: [1.6, 0.3, 0.8], r: [0, -a, 0] }); } }
    else if (p.kind === 'tree') { b.add(b.part('stem'), G.cyl(0.005 + st * 0.002, 0.008 + st * 0.002, H * 1.3, 8), 'woodDark', { p: [0, y0 + H * 0.65, 0] }); for (let i = 0; i < st + 2; i++) b.add(b.part('leaf'), G.sphere(0.03 + st * 0.007, 8, 6), 'leaf', { p: [(rand() - 0.5) * 0.05, y0 + H * 1.3 + rand() * 0.03, (rand() - 0.5) * 0.05] }); }
    else if (p.kind === 'fern') { for (let i = 0; i < 3 + st * 2; i++) { const a = (i / (3 + st * 2)) * Math.PI * 2; b.add(b.part('frond'), G.tube([[0, y0, 0], [Math.cos(a) * 0.03, y0 + 0.05 + st * 0.01, Math.sin(a) * 0.03], [Math.cos(a) * 0.07, y0 + 0.07 + st * 0.012, Math.sin(a) * 0.07]], 0.003, 8, 4), 'leaf'); b.add(b.part('leaf'), G.sphere(0.012, 6, 4), 'leaf', { p: [Math.cos(a) * 0.07, y0 + 0.07 + st * 0.012, Math.sin(a) * 0.07], s: [2, 0.4, 1] }); } }
    else if (p.kind === 'tulip') { stem(H); for (const a of [0, 3.1]) leaf(H * 0.3, a, 0.02); const fl = b.part('flower', b.root, { p: [0, y0 + H, 0] }); b.add(fl, G.lathe([[0, 0], [0.012, 0.01], [0.016, 0.03], [0.008, 0.045], [0, 0.04]], 12), 'plastic:#d6453d'); }
    else { b.add(b.part('stem'), G.lathe([[0, y0], [0.02, y0 + 0.02], [0.022, y0 + H * 0.8], [0, y0 + H]], 12), 'plastic:#3f8a4a'); if (st > 1) b.add(b.part('arm'), G.cyl(0.01, 0.01, 0.04, 8), 'plastic:#3f8a4a', { p: [0.03, y0 + H * 0.5, 0], r: [0, 0, Math.PI / 2] }); if (st > 2) b.add(b.part('flower'), G.sphere(0.01, 8, 6), 'plastic:#e283b0', { p: [0, y0 + H + 0.005, 0] }); }
  },
};

const flower = {
  ...base, id: 'flower_anatomy', name: 'Flower anatomy model', count: 20, tags: ['flower', 'petal', 'stamen', 'pistil', 'pollination', 'reproduction', 'sepal'], effects: ['grow_scale'], grade: '6-8',
  axes: { petals: ax([['p4', '4 petals', 4], ['p5', '5 petals', 5], ['p6', '6 petals', 6], ['p8', '8 petals', 8]]), color: ax([['red', 'red', '#d6453d'], ['yellow', 'yellow', '#f2cf2e'], ['purple', 'purple', '#7a4fb5'], ['pink', 'pink', '#e283b0'], ['white', 'white', '#f4f4f0']]) },
  build(b, p) {
    const n = p.petals;
    b.add(b.part('stem'), G.cyl(0.005, 0.006, 0.12, 8), 'leaf', { p: [0, 0.06, 0] });
    const fl = b.part('flower', b.root, { p: [0, 0.125, 0] });
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.add(b.part('petal', fl), G.sphere(0.025, 10, 6), `plastic:${p.color}`, { p: [Math.cos(a) * 0.03, 0.012, Math.sin(a) * 0.03], s: [1.3, 0.25, 0.7], r: [0, -a, 0.4] }); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; b.add(b.part('sepal', fl), G.sphere(0.014, 6, 4), 'leaf', { p: [Math.cos(a) * 0.015, -0.006, Math.sin(a) * 0.015], s: [1.5, 0.25, 0.6], r: [0, -a, -0.3] }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const st = b.part('stamen', fl, { p: [Math.cos(a) * 0.012, 0, Math.sin(a) * 0.012] }); b.add(st, G.cyl(0.0007, 0.0007, 0.03, 4), 'plastic:#e8e0b0', { p: [0, 0.015, 0] }); b.add(st, G.sphere(0.0035, 6, 4), 'plastic:#f2a31e', { p: [0, 0.031, 0] }); }
    const pi = b.part('pistil', fl); b.add(pi, G.cyl(0.0018, 0.0018, 0.035, 6), 'plastic:#9ec86a', { p: [0, 0.018, 0] }); b.add(pi, G.sphere(0.005, 8, 6), 'plastic:#e0623b', { p: [0, 0.037, 0] });
    b.add(b.part('ovary', fl), G.sphere(0.009, 8, 6), 'plastic:#7fbf5a', { p: [0, -0.006, 0] });
  },
};

const lungs = {
  ...base, id: 'lungs', name: 'Lungs model', count: 12, tags: ['lungs', 'respiration', 'breathing', 'bronchi', 'trachea', 'diaphragm', 'oxygen'], effects: ['grow_scale'], grade: '6-8',
  axes: { inflate: ax([['out', 'exhaled', 0.85], ['mid', 'resting', 1], ['in', 'inhaled', 1.18]]), tone: ax([['pink', 'pink lungs', '#e89a9a'], ['grey', 'smoker teaching model', '#7d7a74']]), diaphragm: ax([['yes', 'with diaphragm', true], ['no', '', false]]) },
  build(b, p) {
    const s = p.inflate;
    for (const [sx, name] of [[-1, 'lung_right'], [1, 'lung_left']]) {
      const l = b.part(name, b.root, { p: [sx * 0.045 * s, 0.1, 0], s: [s * 0.95, s, s * 0.8] });
      b.add(l, G.sphere(0.05, 18, 12), `plastic:${p.tone}`, { s: [0.85, 1.3, 0.8] });
    }
    b.add(b.part('trachea'), G.cyl(0.008, 0.008, 0.09, 10), 'plastic:#f0e4d0', { p: [0, 0.19, 0] });
    b.add(b.part('bronchi'), G.merge([[-1, 0.2], [1, 0.2]].map(([sx]) => G.at(G.tube([[0, 0.15, 0], [sx * 0.02, 0.12, 0], [sx * 0.04, 0.09, 0]], 0.005, 6, 6)))), 'plastic:#f0e4d0');
    if (p.diaphragm) b.add(b.part('diaphragm'), G.lathe([[0.1, 0], [0.09, -0.005 * s], [0.04, -0.02 * s], [0, -0.025 * s]].map(([r, y]) => [r, y]), 20), 'plastic:#b5503f', { p: [0, 0.02 + (1 - s) * 0.05, 0], s: [1, 1, 0.7] });
  },
};

const eye = {
  ...base, id: 'eye_model', name: 'Eye model', count: 16, tags: ['eye', 'vision', 'retina', 'iris', 'pupil', 'cornea', 'optic nerve', 'sight'], effects: ['light_ray'], grade: '6-8',
  axes: { iris: ax([['brown', 'brown iris', '#6b3f1e'], ['blue', 'blue iris', '#3b73d1'], ['green', 'green iris', '#3f9a4a'], ['hazel', 'hazel iris', '#a07a2e']]), cut: ax([['whole', 'whole eye', false], ['cut', 'cross-section', true]]), pupil: ax([['small', 'small pupil', 0.006], ['large', 'large pupil', 0.012]]) },
  build(b, p) {
    const R = 0.05; const g = b.group('', b.root, { p: [0, R + 0.02, 0], r: [Math.PI / 2, 0, 0] });
    b.add(b.part('sclera', g), new THREE.SphereGeometry(R, 24, 16, p.cut ? Math.PI / 2 : 0, p.cut ? Math.PI * 1.5 : Math.PI * 2, Math.PI * 0.18, Math.PI * 0.8), b.std('#f4f1ea', { double: true, name: 'sclera' }));
    b.add(b.part('retina', g), new THREE.SphereGeometry(R * 0.96, 20, 12, p.cut ? Math.PI / 2 : 0, p.cut ? Math.PI * 1.5 : Math.PI * 2, Math.PI * 0.35, Math.PI * 0.45), b.std('#c0443f', { double: true, name: 'retina' }));
    b.add(b.part('cornea', g), capGeo(R * 0.62, 1.02, 18, 6), b.std('#e6f4ff', { alpha: 0.35, rough: 0.05, double: true, name: 'cornea' }), { p: [0, R * 0.53, 0] });
    b.add(b.part('iris', g), G.lathe([[p.pupil, R * 0.8], [R * 0.5, R * 0.8]], 20), b.std(p.iris, { double: true, name: 'iris' }));
    b.add(b.part('lens', g), G.sphere(R * 0.24, 14, 10), b.std('#dff0ff', { alpha: 0.5, rough: 0.05, double: true, name: 'lens' }), { p: [0, R * 0.6, 0], s: [1, 0.55, 1] });
    b.add(b.part('optic_nerve', g), G.cyl(0.008, 0.008, 0.05, 10), 'plastic:#f2d27a', { p: [0, -R * 1.15, 0.01] });
    b.add(b.part('vitreous', g), G.sphere(R * 0.62, 12, 8), b.std('#bfe3f2', { alpha: 0.18, double: true, name: 'vitreous' }), { p: [0, -R * 0.1, 0] });
  },
};

export const biology = [cell, dna, heart, plant, flower, lungs, eye];
