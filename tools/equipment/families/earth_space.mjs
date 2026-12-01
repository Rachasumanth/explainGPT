import * as THREE from 'three';
import { G, ax, rng } from '../kit.mjs';
import { capGeo } from '../shapes.mjs';

const base = { category: 'earth_space', subjects: ['earth science'], grade: '6-8' };
const colors = (names) => ax(names.map((n) => [n, n, n]));

// Geometry rotated so its +Y axis points at the given latitude and longitude.
const toward = (geo, lat, lon, scale = 1) => {
  const d = new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, 0, 0), q, new THREE.Vector3(scale, scale, scale)));
  geo.deleteAttribute('uv');
  return geo;
};

const rad = (d) => (d * Math.PI) / 180;
const CONTINENTS = [[48, -100, 0.42], [-15, -60, 0.32], [50, 15, 0.2], [5, 20, 0.4], [45, 90, 0.55], [-25, 135, 0.22], [-82, 0, 0.3], [70, -40, 0.12]];

const globe = {
  ...base, id: 'globe', name: 'Globe', count: 28, tags: ['globe', 'earth', 'continents', 'latitude', 'longitude', 'geography', 'axis', 'map'], effects: ['rotate_orbit'], subjects: ['geography', 'earth science'], grade: '3-5',
  axes: { ocean: ax([['blue', 'blue oceans', '#2f6fb8'], ['teal', 'teal oceans', '#2a9d9a'], ['navy', 'deep blue oceans', '#1f3f7a']]), land: ax([['green', 'green land', '#5aa84a'], ['tan', 'tan land', '#cdb77a'], ['olive', 'olive land', '#8a9a4a']]), stand: ax([['arc', 'meridian stand', 'arc'], ['cradle', 'cradle stand', 'cradle'], ['desk', 'desk pedestal', 'desk']]), grid: ax([['plain', '', false], ['grid', 'with latitude lines', true]]) },
  build(b, p) {
    const R = 0.1; const cy = R + 0.07;
    const tilt = rad(23.5);
    const g = b.part('globe', b.root, { p: [0, cy, 0], r: [0, 0, tilt] });
    b.add(g, G.sphere(R, 32, 20), `plastic:${p.ocean}`);
    b.add(b.part('continents', g), G.merge(CONTINENTS.map(([la, lo, h]) => toward(capGeo(R * 1.004, h, 10, 4), rad(la), rad(lo)))), `plastic:${p.land}`);
    if (p.grid) { const rings = [-60, -30, 0, 30, 60].map((la) => G.at(G.torus(R * Math.cos(rad(la)) * 1.006, 0.0007, 3, 36), { p: [0, R * Math.sin(rad(la)), 0], r: [Math.PI / 2, 0, 0] })); b.add(b.part('grid', g), G.merge(rings), 'plastic:white'); }
    b.add(b.part('axis', g), G.cyl(0.0025, 0.0025, R * 2.5, 8), 'steel');
    const st = b.part('stand');
    b.add(st, G.cyl(0.07, 0.08, 0.012, 24), 'iron', { p: [0, 0.006, 0] });
    if (p.stand === 'arc') { b.add(st, G.torus(R + 0.015, 0.004, 6, 24, Math.PI), 'brass', { p: [0, cy, 0], r: [0, 0, Math.PI / 2 - 0.0] }); b.add(st, G.cyl(0.008, 0.008, 0.06, 8), 'brass', { p: [0, 0.04, 0] }); }
    else if (p.stand === 'cradle') { for (const sz of [-1, 1]) b.add(st, G.torus(R * 0.7, 0.004, 6, 20, Math.PI), 'wood', { p: [0, 0.01, sz * 0.02], r: [0, 0, Math.PI] }); b.add(st, G.cyl(0.02, 0.03, 0.04, 16), 'wood', { p: [0, 0.03, 0] }); }
    else b.add(st, G.cyl(0.02, 0.035, 0.07, 16), 'woodDark', { p: [0, 0.04, 0] });
  },
};

const PLANETS = [['mercury', 0.006, '#9c9288', 0.08], ['venus', 0.009, '#e3b778', 0.115], ['earth', 0.01, '#3b73d1', 0.15], ['mars', 0.0075, '#c1502e', 0.185], ['jupiter', 0.03, '#d2a679', 0.26], ['saturn', 0.025, '#e0cf9b', 0.33], ['uranus', 0.016, '#9ad9e0', 0.39], ['neptune', 0.015, '#3b4fd1', 0.44]];
const PASTEL = ['#d8d0c8', '#f2dcb0', '#a9c8f2', '#f2b8a4', '#f0d8b8', '#f4ecc8', '#c8f0f4', '#b8c0f4'];
const solar = {
  ...base, id: 'solar_system', name: 'Solar system model', count: 24, tags: ['solar system', 'planets', 'sun', 'orbit', 'astronomy', 'space', 'mercury', 'jupiter'], effects: ['rotate_orbit'], grade: '3-5', subjects: ['astronomy', 'earth science'],
  axes: { n: ax([['p4', 'four inner planets', 4], ['p6', 'six planets', 6], ['p8', 'eight planets', 8]]), orbits: ax([['rings', 'with orbit rings', true], ['bare', '', false]]), belt: ax([['belt', 'with asteroid belt', true], ['nobelt', '', false]]), theme: ax([['real', 'realistic colours', 0], ['pastel', 'pastel colours', 1]]) },
  build(b, p, v) {
    const rand = rng(v.id);
    b.add(b.part('sun', b.root, { p: [0, 0.05, 0] }), G.sphere(0.04, 20, 14), 'glow:#ffb21e');
    const orbitGeos = [];
    PLANETS.slice(0, p.n).forEach(([name, r, col, orb], i) => {
      const a = rand() * Math.PI * 2; const R = orb * (p.n === 4 ? 1.7 : 1);
      const pl = b.part('planet_' + name, b.root, { p: [Math.cos(a) * R, 0.05, Math.sin(a) * R] });
      b.add(pl, G.sphere(r * (p.n === 4 ? 1.4 : 1), 14, 10), `plastic:${p.theme ? PASTEL[i] : col}`);
      if (name === 'saturn') b.add(pl, G.torus(r * 1.7, r * 0.18, 3, 24), 'plastic:#cdbb88', { r: [Math.PI / 2 + 0.3, 0, 0], s: [1, 1, 0.3] });
      if (p.orbits) orbitGeos.push(G.at(G.torus(R, 0.0006, 3, 56), { p: [0, 0.05, 0], r: [Math.PI / 2, 0, 0] }));
    });
    if (orbitGeos.length) b.add(b.part('orbits'), G.merge(orbitGeos), 'plastic:#9aa3b2');
    if (p.belt) { const rocks = []; const R = p.n === 4 ? 0.36 : 0.22; for (let i = 0; i < 70; i++) { const a = rand() * Math.PI * 2; const rr = R + (rand() - 0.5) * 0.03; rocks.push(G.at(G.tetra(0.002 + rand() * 0.002), { p: [Math.cos(a) * rr, 0.05 + (rand() - 0.5) * 0.006, Math.sin(a) * rr], r: [rand() * 3, rand() * 3, 0] })); } b.add(b.part('belt'), G.merge(rocks), 'rock'); }
    const far = (PLANETS[p.n - 1][3] * (p.n === 4 ? 1.7 : 1)) + 0.05;
    b.add(b.part('base'), G.cyl(far, far + 0.01, 0.008, 40), 'plastic:#15171c', { p: [0, 0.004, 0] });
  },
};

const volcano = {
  ...base, id: 'volcano', name: 'Volcano model', count: 16, tags: ['volcano', 'lava', 'magma', 'eruption', 'crater', 'vent', 'geology'], effects: ['vapor_plume', 'flame_flicker'], grade: '3-5',
  axes: { state: ax([['dormant', 'dormant', 0], ['active', 'active', 1], ['erupting', 'erupting', 2]]), cut: ax([['solid', '', false], ['cut', 'cross-section with magma chamber', true]]), land: ax([['green', 'forested', '#4d8a3f'], ['ash', 'ash-grey', '#6d6a66']]), size: ax([['m', '', 1], ['l', 'tall', 1.4]]) },
  build(b, p) {
    const s = p.size; const H = 0.16 * s;
    const prof = [[0.16, 0], [0.12, H * 0.25], [0.07, H * 0.7], [0.03, H], [0.024, H * 0.93]];
    b.add(b.part('cone'), G.lathe(prof, 28, p.cut ? 0 : 0, p.cut ? Math.PI * 1.5 : Math.PI * 2), b.std(p.land, { rough: 0.9, double: true, name: 'terrain' }));
    b.add(b.part('crater'), G.lathe([[0.024, H * 0.93], [0.0, H * 0.9]], 14), 'plastic:#2a2220');
    if (p.state) b.add(b.part('lava'), G.lathe([[0.022, H * 0.925], [0, H * 0.935]], 14), 'glow:#ff5a1f');
    if (p.state === 2) {
      b.add(b.part('lava_flow'), G.tube([[0.02, H * 0.92, 0.0], [0.04, H * 0.6, 0.02], [0.07, H * 0.25, 0.04], [0.1, H * 0.03, 0.05]], 0.005, 12, 5), 'glow:#ff7a1f');
      const ash = b.part('ash'); [[0, 0.06], [0.015, 0.1], [-0.01, 0.15], [0.02, 0.2]].forEach(([x, y], i) => b.add(ash, G.sphere(0.025 + i * 0.012, 10, 8), b.std('#555', { alpha: 0.75, rough: 1, name: 'ash' }), { p: [x, H + y, 0] }));
    }
    if (p.cut) {
      b.add(b.part('magma_chamber'), G.sphere(0.04, 14, 10), 'glow:#ff5a1f', { p: [0, 0.03, 0], s: [1.2, 0.7, 1.2] });
      b.add(b.part('conduit'), G.cyl(0.008, 0.008, H * 0.9, 8), 'glow:#ff7a1f', { p: [0, H * 0.45, 0] });
    }
  },
};

const LAYERS = { real: ['#6b8f4e', '#c8622d', '#e8a33a', '#f5de6a'], bright: ['#2f9e5a', '#e0402f', '#f08a1f', '#ffe04a'], pastel: ['#a9d4a0', '#f0a79a', '#f4cf91', '#fbeeb0'] };
const earthLayers = {
  ...base, id: 'earth_layers', name: 'Earth layers model', count: 14, tags: ['earth', 'crust', 'mantle', 'core', 'layers', 'cutaway', 'geology', 'inner core'], effects: ['explode_parts', 'rotate_orbit'], grade: '6-8',
  axes: { wedge: ax([['q', 'quarter cutaway', 90], ['t', 'third cutaway', 120], ['h', 'half cutaway', 180]]), palette: ax([['real', 'natural colours', 'real'], ['bright', 'bright colours', 'bright'], ['pastel', 'pastel colours', 'pastel']]), stand: ax([['ring', 'on ring stand', true], ['none', 'no stand', false]]) },
  build(b, p) {
    const R = 0.1; const cut = rad(p.wedge); const c = LAYERS[p.palette]; const y = R + (p.stand ? 0.03 : 0.0);
    const g = b.group('', b.root, { p: [0, y, 0], r: [0, 2.4, 0] });
    const mat = (i) => b.std(c[i], { double: true, rough: 0.6, name: 'layer' + i });
    const shells = [[1, 0.97, 0, 'crust'], [0.97, 0.55, 1, 'mantle'], [0.55, 0.25, 2, 'outer_core'], [0.25, 0, 3, 'inner_core']];
    const start = 0; const len = Math.PI * 2 - cut;
    for (const [ro, ri, i, name] of shells) {
      const part = b.part(name, g);
      if (i === 0) b.add(part, new THREE.SphereGeometry(R * ro, 32, 20, start, len), mat(0));
      if (i === 3) b.add(part, new THREE.SphereGeometry(R * ro, 14, 10, start, len), mat(3));
      for (const phi of [start, start + len]) {
        const ring = new THREE.RingGeometry(R * ri, R * ro, 28, 1, -Math.PI / 2, Math.PI);
        b.add(part, ring, mat(i), { r: [0, phi + Math.PI / 2, 0] });
      }
    }
    if (p.stand) { b.add(b.part('stand'), G.torus(R * 0.55, 0.006, 6, 24), 'iron', { p: [0, 0.012, 0], r: [Math.PI / 2, 0, 0] }); }
  },
};

const phasesNames = ['new', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full', 'waning gibbous', 'last quarter', 'waning crescent'];
const moon = {
  ...base, id: 'moon_phases', name: 'Moon phase model', count: 16, tags: ['moon', 'phases', 'lunar', 'orbit', 'crescent', 'full moon', 'new moon', 'astronomy'], effects: ['rotate_orbit'], subjects: ['astronomy', 'earth science'], grade: '3-5',
  axes: { phase: ax(phasesNames.map((n, i) => [n.replace(' ', '_'), n, i])), view: ax([['moon', 'moon only', false], ['orbit', 'with Earth and orbit', true]]) },
  build(b, p) {
    const alpha = ((p.phase - 4) / 8) * Math.PI * 2; // 0 is full
    const d = new THREE.Vector3(Math.sin(alpha), 0, Math.cos(alpha)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    const r = 0.05; const orbit = p.view ? 0.15 : 0;
    const m = b.part('moon', b.root, { p: [0, 0.07, orbit] });
    const lit = b.part('lit_half', m); b.add(lit, G.hemi(r, 24, 8), 'plastic:#e8e6dc', { r: [0, 0, 0] });
    const dark = b.part('dark_half', m); b.add(dark, G.hemi(r, 24, 8), 'plastic:#2d2f38', { r: [Math.PI, 0, 0] });
    for (const n of [lit, dark]) n.setRotation([q.x, q.y, q.z, q.w]);
    b.add(b.part('stand'), G.cyl(0.004, 0.004, 0.07, 8), 'steel', { p: [0, 0.035, orbit] });
    if (p.view) {
      b.add(b.part('earth', b.root, { p: [0, 0.07, 0] }), G.sphere(0.03, 16, 10), 'plastic:#3b73d1');
      b.add(b.part('orbit'), G.torus(0.15, 0.0008, 3, 48), 'plastic:#9aa3b2', { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0] });
      b.add(b.part('sunlight'), G.cone(0.01, 0.04, 8), 'glow:#ffd24a', { p: [0, 0.07, 0.32], r: [Math.PI, 0, 0] });
    }
  },
};

const mineral = {
  ...base, id: 'mineral_specimen', name: 'Mineral specimen', count: 24, tags: ['mineral', 'crystal', 'rock', 'geology', 'quartz', 'geode', 'specimen', 'gem'], effects: ['rotate_orbit'], grade: '3-5',
  axes: { kind: ax([['cluster', 'crystal cluster', 'cluster'], ['cubes', 'cubic crystals', 'cubes'], ['geode', 'geode', 'geode'], ['rock', 'raw rock', 'rock'], ['bipyramid', 'octahedral crystal', 'octa'], ['tower', 'crystal tower', 'tower']]), tint: ax([['clear', 'clear', '#e6f2f6'], ['purple', 'purple', '#8a4fc0'], ['green', 'green', '#3fa86a'], ['amber', 'amber', '#e0902a']]) },
  build(b, p, v) {
    const rand = rng(v.id); const c = p.tint; const crystal = b.std(c, { rough: 0.15, metal: 0.1, alpha: 0.88, name: 'crystal' });
    if (p.kind === 'cluster') { b.add(b.part('matrix'), G.sphere(0.035, 10, 6), 'rock', { p: [0, 0.01, 0], s: [1.3, 0.5, 1] }); for (let i = 0; i < 9; i++) { const a = rand() * 6.28; const t = 0.2 + rand() * 0.6; const h = 0.05 + rand() * 0.05; const cr = b.part('crystal', b.root, { p: [Math.cos(a) * 0.025, 0.015, Math.sin(a) * 0.025], r: [Math.sin(a) * t, 0, -Math.cos(a) * t] }); b.add(cr, G.cyl(0.006, 0.006, h, 6), crystal, { p: [0, h / 2, 0] }); b.add(cr, G.cone(0.006, 0.014, 6), crystal, { p: [0, h + 0.007, 0] }); } }
    else if (p.kind === 'cubes') { b.add(b.part('matrix'), G.box(0.07, 0.02, 0.06), 'rock', { p: [0, 0.01, 0] }); for (let i = 0; i < 6; i++) b.add(b.part('crystal'), G.box(0.02, 0.02, 0.02), crystal, { p: [(rand() - 0.5) * 0.06, 0.03 + rand() * 0.015, (rand() - 0.5) * 0.04], r: [rand() * 0.5, rand() * 1.5, rand() * 0.5] }); }
    else if (p.kind === 'geode') { b.add(b.part('shell'), new THREE.SphereGeometry(0.05, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), 'rock', { p: [0, 0.05, 0], r: [Math.PI - 0.5, 0, 0] }); b.add(b.part('lining'), new THREE.SphereGeometry(0.044, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), b.std(c, { rough: 0.3, double: true, name: 'lining' }), { p: [0, 0.05, 0], r: [Math.PI - 0.5, 0, 0] }); for (let i = 0; i < 12; i++) { const a = rand() * 6.28; const rr = rand() * 0.032; b.add(b.part('crystal'), G.cone(0.005, 0.016, 5), crystal, { p: [Math.cos(a) * rr, 0.02 + (1 - (rr / 0.034) ** 2) * 0.012, Math.sin(a) * rr * 0.9], r: [(rand() - 0.5) * 0.8, 0, (rand() - 0.5) * 0.8] }); } }
    else if (p.kind === 'rock') { b.add(b.part('rock'), G.icosa(0.04), b.std(c, { rough: 0.9, name: 'rock' }), { p: [0, 0.035, 0], s: [1.3, 0.8, 1], r: [0.3, 0.5, 0] }); }
    else if (p.kind === 'octa') { b.add(b.part('crystal'), G.octa(0.04), crystal, { p: [0, 0.045, 0], s: [1, 1.2, 1] }); }
    else { b.add(b.part('base'), G.cyl(0.03, 0.04, 0.012, 8), 'rock', { p: [0, 0.006, 0] }); for (const [x, z, h] of [[0, 0, 0.12], [0.02, 0.012, 0.08], [-0.02, 0.01, 0.07]]) { b.add(b.part('crystal'), G.cyl(0.011, 0.011, h, 6), crystal, { p: [x, 0.012 + h / 2, z] }); b.add(b.part('crystal'), G.cone(0.011, 0.025, 6), crystal, { p: [x, 0.012 + h + 0.0125, z] }); } }
  },
};

const weather = {
  ...base, id: 'weather_station', name: 'Weather instrument', count: 12, tags: ['weather', 'anemometer', 'wind vane', 'rain gauge', 'meteorology', 'wind', 'rainfall'], effects: ['rotate_orbit', 'rain_streaks'], grade: '3-5',
  axes: { kind: ax([['anemometer', 'anemometer', 'anemometer'], ['vane', 'wind vane', 'vane'], ['rain', 'rain gauge', 'rain'], ['station', 'combined weather station', 'station']]), tone: colors(['red', 'blue', 'orange']) },
  build(b, p) {
    const k = p.kind; const col = `plastic:${p.tone}`;
    const pole = (h) => b.add(b.part('mast'), G.cyl(0.006, 0.008, h, 10), 'steel', { p: [0, h / 2 + 0.01, 0] });
    b.add(b.part('base'), G.cyl(0.06, 0.07, 0.01, 18), 'iron', { p: [0, 0.005, 0] });
    const cups = (y) => { const c = b.part('cups', b.root, { p: [0, y, 0] }); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; b.add(c, G.cyl(0.002, 0.002, 0.07, 5), 'steel', { p: [Math.cos(a) * 0.035, 0, Math.sin(a) * 0.035], r: [Math.PI / 2, 0, -a + Math.PI / 2] }); b.add(c, G.hemi(0.02, 12, 6), col, { p: [Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07], r: [0, 0, Math.PI / 2 * (1)], s: 1 }); } };
    const vane = (y) => { const v = b.part('vane', b.root, { p: [0, y, 0] }); b.add(v, G.box(0.14, 0.004, 0.004), 'steel'); b.add(v, G.cone(0.014, 0.04, 8), col, { p: [0.09, 0, 0], r: [0, 0, -Math.PI / 2] }); b.add(v, G.box(0.001, 0.045, 0.05), col, { p: [-0.07, 0, 0] }); };
    const rain = (x) => { const rg = b.part('rain_gauge', b.root, { p: [x, 0, 0] }); b.add(rg, G.lathe([[0, 0.01], [0.03, 0.01], [0.03, 0.12], [0.034, 0.125]], 18), 'glass'); b.add(rg, G.lathe([[0, 0.011], [0.028, 0.011], [0.028, 0.05], [0, 0.05]], 14), 'liquid:#3a86d6'); b.add(rg, G.lathe([[0.036, 0.13], [0.008, 0.095], [0.008, 0.09]], 16), col); };
    if (k === 'anemometer') { pole(0.2); cups(0.22); }
    else if (k === 'vane') { pole(0.22); vane(0.24); }
    else if (k === 'rain') rain(0);
    else { pole(0.26); cups(0.28); vane(0.2); rain(0.1); }
  },
};

export const earthSpace = [globe, solar, volcano, earthLayers, moon, mineral, weather];
