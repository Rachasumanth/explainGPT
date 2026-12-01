import { G, ax, rng } from '../kit.mjs';

const base = { category: 'dioramas', subjects: ['earth science', 'biology'], grade: '3-5' };

// Land profile for the water cycle diorama: [x, y] along the tray, shore at x = -0.06, peak at x = 0.18.
const PROFILE = [[-0.06, 0.0], [-0.06, 0.05], [0.0, 0.06], [0.06, 0.09], [0.10, 0.16], [0.15, 0.27], [0.18, 0.31], [0.21, 0.26], [0.25, 0.16], [0.30, 0.10], [0.30, 0.0]];
const surfaceY = (x, k = 1) => {
  for (let i = 1; i < PROFILE.length - 1; i++) {
    const [x0, y0] = PROFILE[i]; const [x1, y1] = PROFILE[i + 1];
    if (x >= x0 && x <= x1) return (y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1)) * (y0 > 0.08 || y1 > 0.08 ? k : 1);
  }
  return 0.05;
};

// Everything that makes the showcase look right is a number here, so the variants only override a few of them.
const SHOWCASE = { land: '#5f9e4a', rock: '#8b8780', snow: true, peak: 1, trees: '#2f7d3a', sun: 0.03, ocean: '#2f78c4', ocean_alpha: 0.78, clouds: 3, name: 'showcase' };

export function buildWaterCycle(b, o) {
  const k = o.peak; const D = 0.34;
  const tray = b.part('tray'); b.add(tray, G.box(0.64, 0.02, 0.4), 'woodDark', { p: [0.0, 0.01, 0] }); b.add(tray, G.box(0.6, 0.004, 0.36), 'plastic:#3d3028', { p: [0, 0.022, 0] });
  const oc = b.part('ocean'); b.add(oc, G.box(0.26, 0.05, D), b.std(o.ocean, { alpha: o.ocean_alpha, rough: 0.08, double: true, name: 'ocean' }), { p: [-0.19, 0.049, 0] });
  const waves = []; for (let i = 0; i < 5; i++) waves.push(G.at(G.torus(0.02 + i * 0.016, 0.0008, 3, 28), { p: [-0.19 + (i % 2 ? 0.02 : -0.02), 0.0755, (i - 2) * 0.05], r: [Math.PI / 2, 0, 0] }));
  b.add(b.part('ocean_waves'), G.merge(waves), 'plastic:#d9ecff');
  const prof = PROFILE.map(([x, y]) => [x, y > 0.08 ? y * k : y]).map(([x, y]) => [x, y + 0.024]);
  const land = b.part('land', b.root, { p: [0, 0, 0] });
  b.add(land, G.extrude(prof, D), `plastic:${o.land}`);
  // Rock and snow follow the two peak slopes, found by interpolating the profile at a given height.
  const ys = prof.map(([, y]) => y); const pk = ys.indexOf(Math.max(...ys));
  const xAt = (y, side) => { const [i0, i1] = side < 0 ? [pk - 1, pk] : [pk, pk + 1]; const [xa, ya] = prof[i0]; const [xb, yb] = prof[i1]; return xa + ((y - ya) * (xb - xa)) / (yb - ya); };
  const top = prof[pk][1];
  const rockY = top - 0.09 * k; const snowY = top - 0.045 * k;
  b.add(b.part('mountain_rock'), G.extrude([[xAt(rockY, -1), rockY], [prof[pk][0], top], [xAt(rockY, 1), rockY]], D + 0.002), `plastic:${o.rock}`);
  if (o.snow) b.add(b.part('snow_cap'), G.extrude([[xAt(snowY, -1), snowY], [prof[pk][0], top + 0.0008], [xAt(snowY, 1), snowY], [xAt(snowY, 1) - 0.012, snowY - 0.014], [prof[pk][0], snowY - 0.02], [xAt(snowY, -1) + 0.012, snowY - 0.014]], D + 0.004), 'white');
  // River: follows the land surface from the snow line down to the ocean.
  const riverPts = []; for (let i = 0; i <= 10; i++) { const x = 0.16 - i * 0.022; riverPts.push([x, surfaceY(x, k) + 0.024 + 0.004, 0.06 + Math.sin(i * 0.9) * 0.025]); }
  b.add(b.part('river'), G.tube(riverPts, 0.0045, 30, 5), b.std('#5aa7e8', { alpha: 0.9, rough: 0.1, name: 'river' }));
  // Trees on the lower slopes.
  const rand = rng('tree' + o.name);
  for (let i = 0; i < 6; i++) { const x = -0.03 + i * 0.035; const z = (i % 2 ? 0.1 : -0.09) + (rand() - 0.5) * 0.06; const t = b.part('tree', b.root, { p: [x, surfaceY(x, k) + 0.024, z] }); b.add(t, G.cyl(0.003, 0.004, 0.02, 6), 'woodDark', { p: [0, 0.01, 0] }); b.add(t, G.cone(0.014, 0.035, 8), `plastic:${o.trees}`, { p: [0, 0.035, 0] }); }
  // Sun: glowing ball plus rays, left of the ocean.
  const sun = b.part('sun', b.root, { p: [-0.22, 0.46, -0.06] }); b.add(sun, G.sphere(o.sun, 18, 12), 'glow:#ffb21e');
  const rays = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; rays.push(G.at(G.box(o.sun * 0.7, 0.003, 0.003), { p: [Math.cos(a) * o.sun * 1.6, Math.sin(a) * o.sun * 1.6, 0], r: [0, 0, a] })); }
  b.add(b.part('sun_rays', b.root, { p: [-0.22, 0.46, -0.06] }), G.merge(rays), 'glow:#ffd24a');
  // Evaporation: rising spirals over the ocean.
  const ev = b.part('evaporation'); const evGeos = [];
  for (let i = 0; i < 5; i++) { const x = -0.29 + i * 0.045; const z = (i - 2) * 0.05; evGeos.push(G.at(G.tube(Array.from({ length: 12 }, (_, j) => [x + Math.sin(j * 1.1 + i) * 0.008, 0.08 + j * 0.026, z]), 0.0016, 24, 4))); evGeos.push(G.at(G.cone(0.005, 0.014, 6), { p: [x + Math.sin(11 * 1.1 + i) * 0.008, 0.08 + 11 * 0.026 + 0.01, z] })); }
  b.add(ev, G.merge(evGeos), b.std('#bfe6ff', { alpha: 0.75, emissive: '#6fb7ff', name: 'vapor' }));
  // Clouds.
  const cloud = (name, x, y, z, scale, col) => { const c = b.part(name, b.root, { p: [x, y, z], s: scale }); const blobs = [[0, 0, 0, 0.032], [0.03, 0.006, 0.006, 0.026], [-0.03, 0.003, -0.004, 0.024], [0.012, 0.016, 0, 0.022], [-0.012, 0.012, 0.012, 0.02]].map(([bx, by, bz, r]) => G.at(G.sphere(r, 10, 7), { p: [bx, by, bz], s: [1, 0.72, 0.9] })); b.add(c, G.merge(blobs), col); return c; };
  if (o.clouds >= 1) cloud('cloud_0', -0.1, 0.4, 0.02, 1, 'cloud');
  if (o.clouds >= 2) cloud('cloud_1', -0.2, 0.36, -0.1, 0.8, 'cloud');
  if (o.clouds >= 3) cloud('cloud_rain', 0.12, 0.4 * (0.8 + 0.2 * k), 0.0, 1.25, b.std('#7d8591', { rough: 1, name: 'storm_cloud' }));
  // Rain under the storm cloud.
  if (o.clouds >= 3) {
    const rr = rng('rain' + o.name); const drops = [];
    for (let i = 0; i < 46; i++) { const x = 0.12 + (rr() - 0.5) * 0.09; const z = (rr() - 0.5) * 0.07; const cy = 0.4 * (0.8 + 0.2 * k); const len = 0.018 + rr() * 0.012; const y = surfaceY(x, k) + 0.05 + rr() * (cy - 0.045 - surfaceY(x, k) - 0.05); drops.push(G.at(G.box(0.0013, len, 0.0013), { p: [x - 0.003, y, z], r: [0, 0, 0.12] })); }
    b.add(b.part('rain'), G.merge(drops), b.std('#7fc4ff', { alpha: 0.85, emissive: '#3a86d6', name: 'rain' }));
  }
  // Signposts naming the four stages. The text lives in node extras so the UI can pop it.
  const sign = (name, text, x, base, z) => { const s = b.part('label_' + name, b.root, { p: [x, base, z] }); s.setExtras({ label: text }); b.add(s, G.cyl(0.0015, 0.0015, 0.07, 5), 'steel', { p: [0, 0.035, 0] }); b.add(s, G.box(0.075, 0.024, 0.003), 'plastic:#f4f1e6', { p: [0, 0.075, 0] }); };
  sign('evaporation', 'Evaporation', -0.28, 0.075, 0.15); sign('collection', 'Collection', -0.14, 0.075, 0.15); sign('condensation', 'Condensation', -0.02, surfaceY(-0.02, k) + 0.024, 0.15); sign('precipitation', 'Precipitation', 0.22, surfaceY(0.22, k) + 0.024, 0.15);
}

// What the Sun / Rain / All / Reset buttons do. The web app reads this next to the glb.
export const WATER_CYCLE_CONTROLS = {
  id: 'water_cycle-showcase',
  buttons: ['Sun', 'Rain', 'All', 'Reset'],
  modes: {
    sun: { show: ['part_sun', 'part_sun_rays', 'part_evaporation', 'part_ocean'], dim: ['part_rain', 'part_cloud_rain'], effects: [{ node: 'part_sun', effect: 'glow_pulse' }, { node: 'part_evaporation', effect: 'vapor_plume' }, { node: 'part_ocean', effect: 'liquid_wave' }], camera: 'table', caption: 'Sunlight heats the ocean and water evaporates.' },
    rain: { show: ['part_cloud_0', 'part_cloud_1', 'part_cloud_rain', 'part_rain', 'part_river'], dim: ['part_evaporation'], effects: [{ node: 'part_rain', effect: 'rain_streaks' }, { node: 'part_river', effect: 'wave_ripple' }], camera: 'table', caption: 'Vapour condenses into clouds and falls as rain, then runs back to the sea.' },
    all: { show: ['part_sun', 'part_sun_rays', 'part_evaporation', 'part_cloud_0', 'part_cloud_1', 'part_cloud_rain', 'part_rain', 'part_river', 'part_ocean'], dim: [], effects: [{ node: 'part_sun', effect: 'glow_pulse' }, { node: 'part_evaporation', effect: 'vapor_plume' }, { node: 'part_rain', effect: 'rain_streaks' }, { node: 'part_ocean', effect: 'liquid_wave' }], camera: 'table', caption: 'The full cycle: evaporation, condensation, precipitation, collection.' },
    reset: { show: [], dim: [], effects: [], camera: 'table', caption: '' },
  },
  stageLabels: ['part_label_evaporation', 'part_label_condensation', 'part_label_precipitation', 'part_label_collection'],
};

const VARIANTS = ax([
  ['showcase', 'showcase', {}],
  ['alpine', 'alpine peaks', { peak: 1.25, land: '#4f8a40', clouds: 3, name: 'alpine' }],
  ['tropical', 'tropical coast', { snow: false, peak: 0.75, land: '#3f9f4a', trees: '#1f8a3a', ocean: '#1fa7c4', sun: 0.04, name: 'tropical' }],
  ['arctic', 'arctic', { land: '#e8eef2', rock: '#aab4be', ocean: '#4f8fb8', trees: '#6b8f7a', peak: 0.9, name: 'arctic' }],
  ['desert', 'desert coast', { land: '#d8b872', rock: '#b08a52', snow: false, trees: '#7a8a3a', clouds: 2, sun: 0.045, ocean: '#2a8fb0', name: 'desert' }],
  ['autumn', 'autumn hills', { land: '#b08a3a', trees: '#c1502e', snow: false, peak: 0.9, ocean: '#2c6aa8', name: 'autumn' }],
]);
const waterCycle = {
  ...base, id: 'water_cycle', name: 'Water cycle diorama', count: 6, tags: ['water cycle', 'evaporation', 'condensation', 'precipitation', 'collection', 'rain', 'clouds', 'ocean', 'sun', 'river'], effects: ['rain_streaks', 'vapor_plume', 'glow_pulse', 'liquid_wave', 'wave_ripple', 'label_pop'], grade: '3-5',
  axes: { scene: VARIANTS },
  title: (p) => (p.scene.key === 'showcase' ? 'Water cycle diorama (showcase)' : `Water cycle diorama (${p.scene.label})`),
  build(b, p) { buildWaterCycle(b, { ...SHOWCASE, ...p.scene }); },
};

const pond = {
  ...base, id: 'pond_ecosystem', name: 'Pond ecosystem', count: 20, tags: ['pond', 'ecosystem', 'habitat', 'food chain', 'fish', 'frog', 'duck', 'plants', 'freshwater'], effects: ['liquid_wave', 'wave_ripple', 'grow_scale'], grade: '3-5',
  axes: { water: ax([['clear', 'clear water', '#5ea7c9'], ['green', 'green water', '#5f9e6a'], ['murky', 'murky water', '#6f7f5a']]), animal: ax([['fish', 'with fish', 'fish'], ['frog', 'with frog', 'frog'], ['duck', 'with duck', 'duck'], ['turtle', 'with turtle', 'turtle']]), plants: ax([['reeds', 'reeds', 'reeds'], ['lilies', 'lily pads', 'lilies']]) },
  build(b, p, v) {
    const rand = rng(v.id);
    b.add(b.part('bank'), G.box(0.44, 0.03, 0.34), 'grass', { p: [0, 0.015, 0] });
    b.add(b.part('water'), G.cyl(0.15, 0.15, 0.012, 32), b.std(p.water, { alpha: 0.82, rough: 0.05, double: true, name: 'pond' }), { p: [0, 0.031, 0], s: [1.2, 1, 0.85] });
    for (let i = 0; i < 6; i++) { const a = rand() * 6.28; b.add(b.part('rock'), G.icosa(0.015 + rand() * 0.01), 'rock', { p: [Math.cos(a) * 0.19, 0.04, Math.sin(a) * 0.14] }); }
    if (p.plants === 'reeds') for (let i = 0; i < 12; i++) { const a = rand() * 6.28; const h = 0.07 + rand() * 0.05; b.add(b.part('reed'), G.cyl(0.0015, 0.0015, h, 5), 'leaf', { p: [Math.cos(a) * 0.15, 0.037 + h / 2, Math.sin(a) * 0.11], r: [(rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3] }); }
    else for (let i = 0; i < 5; i++) { const a = rand() * 6.28; const d = rand() * 0.08; b.add(b.part('lily_pad'), G.lathe([[0, 0], [0.02, 0.0], [0.02, 0.002]], 12, 0.3, Math.PI * 1.85), 'leaf', { p: [Math.cos(a) * d * 1.5, 0.038, Math.sin(a) * d] }); }
    const an = b.part('animal', b.root, { p: [0.03, 0.04, 0.02] });
    if (p.animal === 'fish') { b.add(an, G.sphere(0.014, 10, 8), 'plastic:#f0902b', { p: [0, 0.0, 0], s: [1.8, 1, 0.7] }); b.add(an, G.cone(0.012, 0.018, 4), 'plastic:#f0902b', { p: [-0.032, 0, 0], r: [0, 0, Math.PI / 2] }); }
    else if (p.animal === 'frog') { b.add(an, G.sphere(0.02, 10, 8), 'plastic:#4cae4c', { p: [0, 0.012, 0], s: [1.2, 0.8, 1] }); for (const sz of [-1, 1]) b.add(an, G.sphere(0.006, 6, 5), 'white', { p: [0.014, 0.026, sz * 0.009] }); }
    else if (p.animal === 'duck') { b.add(an, G.sphere(0.022, 12, 8), 'plastic:#f2e6b0', { p: [0, 0.012, 0], s: [1.4, 0.8, 0.9] }); b.add(an, G.sphere(0.012, 8, 6), 'plastic:#3f7d4a', { p: [0.026, 0.03, 0] }); b.add(an, G.cone(0.005, 0.014, 6), 'plastic:#f0902b', { p: [0.04, 0.03, 0], r: [0, 0, -Math.PI / 2] }); }
    else { b.add(an, G.hemi(0.022, 12, 6), 'plastic:#6a8a3a', { p: [0, 0.006, 0], s: [1.2, 0.8, 1] }); b.add(an, G.sphere(0.008, 8, 6), 'plastic:#8aaa5a', { p: [0.028, 0.008, 0] }); }
  },
};

const forest = {
  ...base, id: 'forest_layers', name: 'Forest layers diorama', count: 16, tags: ['forest', 'canopy', 'understory', 'forest floor', 'trees', 'habitat', 'biome', 'seasons'], effects: ['grow_scale', 'rotate_orbit'], grade: '3-5',
  axes: { trees: ax([['t6', 'sparse trees', 6], ['t10', 'medium density', 10], ['t14', 'dense trees', 14], ['t18', 'very dense trees', 18]]), season: ax([['spring', 'spring', ['#7fc65a', '#5aa84a']], ['summer', 'summer', ['#2f7d3a', '#1f6a30']], ['autumn', 'autumn', ['#d9822b', '#b5502a']], ['winter', 'winter', ['#e8f0f4', '#b8c8d0']]]) },
  build(b, p, v) {
    const rand = rng(v.id); const [c1, c2] = p.season;
    b.add(b.part('ground'), G.box(0.5, 0.03, 0.4), p.season[0] === '#e8f0f4' ? 'white' : 'soil', { p: [0, 0.015, 0] });
    for (let i = 0; i < p.trees; i++) {
      const x = (rand() - 0.5) * 0.44; const z = (rand() - 0.5) * 0.34; const tall = i % 3 === 0; const h = tall ? 0.22 : 0.14;
      const t = b.part(tall ? 'emergent_tree' : 'canopy_tree', b.root, { p: [x, 0.03, z] });
      b.add(t, G.cyl(0.006, 0.01, h, 7), 'woodDark', { p: [0, h / 2, 0] });
      b.add(t, G.sphere(tall ? 0.05 : 0.04, 9, 6), `plastic:${i % 2 ? c1 : c2}`, { p: [0, h + 0.02, 0], s: [1, 0.85, 1] });
    }
    for (let i = 0; i < 6; i++) b.add(b.part('shrub'), G.sphere(0.018, 7, 5), `plastic:${c2}`, { p: [(rand() - 0.5) * 0.44, 0.04, (rand() - 0.5) * 0.34], s: [1.2, 0.8, 1.2] });
    for (let i = 0; i < 5; i++) { const m = b.part('mushroom', b.root, { p: [(rand() - 0.5) * 0.44, 0.03, (rand() - 0.5) * 0.34] }); b.add(m, G.cyl(0.002, 0.002, 0.008, 5), 'white', { p: [0, 0.004, 0] }); b.add(m, G.hemi(0.006, 8, 4), 'plastic:#d6453d', { p: [0, 0.008, 0] }); }
  },
};

const desert = {
  ...base, id: 'desert_biome', name: 'Desert biome diorama', count: 12, tags: ['desert', 'biome', 'cactus', 'dunes', 'oasis', 'arid', 'sand', 'habitat'], effects: ['rotate_orbit', 'liquid_wave'], grade: '3-5',
  axes: { oasis: ax([['oasis', 'with oasis', true], ['dry', 'dry', false]]), cacti: ax([['c2', '2 cacti', 2], ['c4', '4 cacti', 4], ['c6', '6 cacti', 6]]), sand: ax([['gold', 'golden sand', '#d8b872'], ['red', 'red sand', '#c27a4a']]) },
  build(b, p, v) {
    const rand = rng(v.id);
    b.add(b.part('ground'), G.box(0.5, 0.03, 0.4), `plastic:${p.sand}`, { p: [0, 0.015, 0] });
    for (const [x, z, s] of [[-0.12, -0.08, 1], [0.1, 0.06, 1.2], [0.0, -0.14, 0.8]]) b.add(b.part('dune'), G.hemi(0.1, 14, 6), `plastic:${p.sand}`, { p: [x, 0.03, z], s: [1.6 * s, 0.35 * s, 1 * s] });
    for (let i = 0; i < p.cacti; i++) { const x = -0.2 + i * 0.07 + rand() * 0.02; const z = (rand() - 0.5) * 0.25; const h = 0.05 + rand() * 0.04; const c = b.part('cactus', b.root, { p: [x, 0.03, z] }); b.add(c, G.cyl(0.008, 0.008, h, 8), 'plastic:#3f8a4a', { p: [0, h / 2, 0] }); b.add(c, G.cyl(0.005, 0.005, 0.02, 6), 'plastic:#3f8a4a', { p: [0.012, h * 0.6, 0], r: [0, 0, 0.0] }); }
    if (p.oasis) { b.add(b.part('oasis_water'), G.cyl(0.05, 0.05, 0.006, 20), b.std('#3aa3c8', { alpha: 0.85, rough: 0.05, name: 'oasis' }), { p: [0.14, 0.032, -0.1] }); const pm = b.part('palm', b.root, { p: [0.18, 0.03, -0.08] }); b.add(pm, G.tube([[0, 0, 0], [0.006, 0.05, 0], [0.002, 0.1, 0]], 0.005, 8, 5), 'woodDark'); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; b.add(pm, G.cone(0.01, 0.07, 4), 'plastic:#3f8a4a', { p: [Math.cos(a) * 0.03, 0.1, Math.sin(a) * 0.03], r: [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2], s: [1, 1, 0.3] }); } }
    b.add(b.part('sun'), G.sphere(0.025, 14, 10), 'glow:#ffb21e', { p: [-0.18, 0.34, -0.1] });
  },
};

const oceanZones = {
  ...base, id: 'ocean_zones', name: 'Ocean zones tank', count: 12, tags: ['ocean', 'zones', 'sunlight zone', 'twilight zone', 'midnight zone', 'depth', 'marine', 'coral', 'fish'], effects: ['liquid_wave', 'bubble_rise'], grade: '6-8', subjects: ['earth science', 'biology'],
  axes: { fish: ax([['f3', 'three fish', 3], ['f5', 'five fish', 5], ['f7', 'seven fish', 7]]), bed: ax([['sand', 'sandy floor', '#d8c38a'], ['rock', 'rocky floor', '#6f6c68']]), coral: ax([['coral', 'with coral', true], ['bare', '', false]]), tone: ax([['std', '', 1], ['deep', 'deeper tank', 1.3]]) },
  build(b, p, v) {
    const rand = rng(v.id); const H = 0.3 * p.tone;
    b.add(b.part('floor'), G.box(0.3, 0.02, 0.14), `plastic:${p.bed}`, { p: [0, 0.01, 0] });
    [['sunlight_zone', '#6fd0ee', 0.38], ['twilight_zone', '#2a7fb8', 0.34], ['midnight_zone', '#0f2f5c', 0.28]].forEach(([n, col, a], i) => b.add(b.part(n), G.box(0.28, H / 3, 0.12), b.std(col, { alpha: a + 0.4, rough: 0.05, double: true, name: n }), { p: [0, 0.02 + H / 3 * (2.5 - i), 0] }));
    b.add(b.part('glass'), G.box(0.3, H + 0.02, 0.14), b.std('#d8ecff', { alpha: 0.12, rough: 0.02, double: true, name: 'tank' }), { p: [0, 0.02 + H / 2, 0] });
    for (let i = 0; i < p.fish; i++) { const f = b.part('fish', b.root, { p: [(rand() - 0.5) * 0.22, 0.04 + rand() * (H - 0.04), (rand() - 0.5) * 0.08], r: [0, rand() > 0.5 ? 0 : Math.PI, 0] }); const col = ['#f0902b', '#f2cf2e', '#e283b0', '#8fe0f0'][i % 4]; b.add(f, G.sphere(0.008, 8, 6), `plastic:${col}`, { s: [1.8, 1, 0.6] }); b.add(f, G.cone(0.006, 0.01, 4), `plastic:${col}`, { p: [-0.018, 0, 0], r: [0, 0, Math.PI / 2] }); }
    if (p.coral) for (let i = 0; i < 4; i++) { const x = -0.11 + i * 0.07; b.add(b.part('coral'), G.merge([0, 1, 2].map((j) => G.at(G.cyl(0.003, 0.005, 0.03 + j * 0.01, 5), { p: [j * 0.006 - 0.006, 0.02 + j * 0.005, 0], r: [0, 0, (j - 1) * 0.35] }))), `plastic:${['#e0623b', '#d6458a', '#9a4fc0', '#f0902b'][i]}`, { p: [x, 0.02, 0.02 * (i % 2 ? 1 : -1)] }); }
  },
};

export const dioramas = [waterCycle, pond, forest, desert, oceanZones];
