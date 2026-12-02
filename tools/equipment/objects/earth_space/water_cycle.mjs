import { noise3, rng } from '../../kit.mjs';

// Water cycle diorama in metres (50 cm by 38 cm): ocean, beach, river, a snowy mountain, clouds, rain and the layers of
// ground with the water table. The part names match the Sun, Rain, All and Reset buttons in water_cycle.controls.json.
export const meta = {
  grade: '3-5',
  description: 'A model landscape with a sun, an ocean, a mountain with a river, clouds and rain, and the water table under the ground. It shows evaporation, condensation, precipitation and collection.',
};

const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const BASE_H = 0.045;
const WATER = 0.012;

export const sidecars = {
  'water_cycle.controls.json': {
    id: 'water_cycle',
    buttons: ['Sun', 'Rain', 'All', 'Reset'],
    modes: {
      sun: { show: ['part_sun', 'part_sun_rays', 'part_evaporation', 'part_ocean'], dim: ['part_rain', 'part_cloud_rain'], effects: [{ node: 'part_sun', effect: 'glow_pulse' }, { node: 'part_evaporation', effect: 'vapor_plume' }, { node: 'part_ocean', effect: 'liquid_wave' }], camera: 'table', caption: 'Sunlight heats the ocean and water evaporates.' },
      rain: { show: ['part_cloud_0', 'part_cloud_1', 'part_cloud_rain', 'part_rain', 'part_river'], dim: ['part_evaporation'], effects: [{ node: 'part_rain', effect: 'rain_streaks' }, { node: 'part_river', effect: 'wave_ripple' }], camera: 'table', caption: 'Vapour condenses into clouds and falls as rain, then runs back to the sea.' },
      all: { show: ['part_sun', 'part_sun_rays', 'part_evaporation', 'part_cloud_0', 'part_cloud_1', 'part_cloud_rain', 'part_rain', 'part_river', 'part_ocean'], dim: [], effects: [{ node: 'part_sun', effect: 'glow_pulse' }, { node: 'part_evaporation', effect: 'vapor_plume' }, { node: 'part_rain', effect: 'rain_streaks' }, { node: 'part_ocean', effect: 'liquid_wave' }], camera: 'table', caption: 'The full cycle: evaporation, condensation, precipitation, collection.' },
      reset: { show: [], dim: [], effects: [], camera: 'table', caption: '' },
    },
    stageLabels: ['part_label_evaporation', 'part_label_condensation', 'part_label_precipitation', 'part_label_collection'],
  },
};

export async function build(b) {
  const { G } = b;
  const nz = noise3(31);
  const rand = rng('water-cycle');
  const root = b.root;
  const mountain = (x, z) => 0.17 * Math.exp(-(((x - 0.14) ** 2) / (2 * 0.052 ** 2) + ((z + 0.03) ** 2) / (2 * 0.075 ** 2))) * (1 + 0.28 * nz(x * 38, 1.7, z * 38));
  const height = (x, z) => {
    const land = smooth(-0.085, -0.01, x + 0.012 * Math.sin(z * 24));
    return 0.002 + 0.02 * land + (0.5 + 0.5 * nz(x * 20, 4, z * 20)) * 0.006 * land + mountain(x, z);
  };

  // Layers of ground along the front and sides, with the water table in blue
  const aq = b.part('aquifer', root, { label: 'Water table', info: 'Rain that soaks into the ground fills the gaps in the rock and sand. The top of that wet zone is the water table, and wells reach down to it.' });
  b.add(aq, G.rbox(0.5, 0.012, 0.38, 0.002), b.std('#3d86c6', { alpha: 0.82, rough: 0.1, name: 'groundwater' }), { p: [0, 0.015, 0] });
  const base = b.part('base', root, { label: 'Ground layers', info: 'A block of ground cut open: bedrock at the bottom, wet sand and gravel above it, and soil on top.', fixed: true });
  b.add(base, G.rbox(0.52, 0.009, 0.4, 0.002), b.std('#5a5f66', { rough: 0.95, name: 'bedrock' }), { p: [0, 0.0045, 0] });
  b.add(base, G.rbox(0.5, 0.012, 0.38, 0.002), b.std('#c8b27c', { rough: 1, alpha: 0.35, name: 'sand' }), { p: [0, 0.027, 0] });
  b.add(base, G.rbox(0.5, 0.012, 0.38, 0.002), b.std('#6a4a30', { rough: 1, name: 'soil' }), { p: [0, 0.039, 0] });
  b.add(base, G.rbox(0.54, 0.004, 0.42, 0.001), 'wood', { p: [0, 0.002, 0] });

  const terrain = b.part('terrain', root, { label: 'Land', info: 'Beach, plain and mountain. Rain falling on the high ground runs downhill in a river.' });
  const ter = G.terrain(0.5, 0.38, height, { nx: 90, nz: 68 });
  G.paint(ter, (x, y, z, nx, ny) => {
    const h = y;
    let c = [0.5, 0.64, 0.3];
    c = h < 0.012 ? [0.82, 0.74, 0.5] : c;
    const mixc = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
    c = mixc(c, [0.2, 0.42, 0.2], smooth(0.02, 0.07, h));
    c = mixc(c, [0.48, 0.45, 0.42], smooth(0.08, 0.12, h) + (1 - ny) * 0.7 * smooth(0.04, 0.09, h));
    c = mixc(c, [0.97, 0.98, 1], smooth(0.125, 0.145, h + nz(x * 90, 2, z * 90) * 0.01));
    return c;
  });
  b.add(terrain, ter, b.std('#ffffff', { rough: 0.9, name: 'terrain' }), { p: [0, BASE_H, 0] });

  const ocean = b.part('ocean', root, { label: 'Ocean', info: 'Most of the Earth\'s water is in the oceans. The Sun warms the surface and some of it evaporates.' });
  b.add(ocean, G.rbox(0.19, WATER, 0.38, 0.003), b.std('#2f7fc4', { alpha: 0.75, rough: 0.06, coat: 0.5, double: true, name: 'sea' }), { p: [-0.155, BASE_H + WATER / 2, 0] });

  // River from the mountain down to the sea, hugging the ground
  const river = b.part('river', root, { label: 'River', info: 'Water that runs downhill and collects in a channel on its way back to the sea.' });
  const rp = [[0.115, 0.01], [0.09, 0.03], [0.06, 0.02], [0.03, 0.045], [0.0, 0.05], [-0.03, 0.07], [-0.06, 0.075]].map(([x, z]) => [x, BASE_H + height(x, z) + 0.0012, z]);
  b.add(river, G.sweep(rp, (t) => 0.0034 + t * 0.0016, { seg: 36, radial: 6 }), b.std('#3a8fd4', { rough: 0.05, coat: 0.5, name: 'river' }));

  // Trees on the plain and the lower slopes
  const trees = b.part('trees', root, { label: 'Trees', info: 'Plants pull water up through their roots and let it out of their leaves as vapour, which adds to the water in the air.' });
  const pines = [];
  for (let i = 0; i < 60; i++) {
    const x = -0.04 + rand() * 0.28;
    const z = -0.17 + rand() * 0.34;
    const h = height(x, z);
    if (h > 0.085 || h < 0.016 || Math.abs(z - 0.04) < 0.012 && x < 0.1) continue;
    const s = 0.8 + rand() * 0.7;
    pines.push(G.at(G.cone(0.0055 * s, 0.022 * s, 7), { p: [x, BASE_H + h + 0.011 * s, z] }));
  }
  b.add(trees, G.merge(pines), 'plastic:#2f6a36');

  // Sun with rays
  const sun = b.part('sun', root, { label: 'Sun', info: 'The Sun supplies the heat that drives the whole cycle.' });
  b.add(sun, G.sphere(0.03, 28, 20), b.std('#ffd84a', { emissive: '#ffb81c', rough: 0.8, name: 'sun' }), { p: [-0.19, 0.3, -0.1] });
  const rays = b.part('sun_rays', root, { label: 'Sun rays', info: 'Light and heat travelling from the Sun to the water.' });
  const spikes = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spikes.push(G.at(G.cone(0.006, 0.026, 6), { p: [-0.19 + Math.cos(a) * 0.052, 0.3 + Math.sin(a) * 0.052, -0.1], r: [0, 0, a - Math.PI / 2] }));
  }
  b.add(rays, G.merge(spikes), b.std('#ffcb3a', { emissive: '#ffa510', rough: 0.8, name: 'ray' }));

  // Arrows that carry vapour up
  const evap = b.part('evaporation', root, { label: 'Evaporation', info: 'Warm water turns into an invisible gas, water vapour, and rises. Plants add to it through their leaves.' });
  const vapour = b.std('#f4f8ff', { alpha: 0.5, rough: 1, name: 'vapour' });
  for (const [x, z] of [[-0.19, 0.06], [-0.14, -0.06], [-0.11, 0.13]]) {
    b.add(evap, G.sweep([[x, BASE_H + 0.014, z], [x + 0.012, 0.1, z - 0.01], [x - 0.008, 0.16, z + 0.01], [x + 0.01, 0.21, z]], 0.0045, { seg: 24, radial: 8, caps: false }), vapour);
    b.add(evap, G.at(G.cone(0.012, 0.022, 10), { p: [x + 0.01, 0.222, z] }), vapour);
  }

  // Clouds
  const cloud = (name, label, info, at, size, color, seed) => {
    const mv = b.moving(name, root, { at, label, info });
    const part = mv.part;
    const m = [];
    for (const [dx, dy, dz, r] of [[0, 0, 0, 0.032], [0.034, -0.005, 0.01, 0.026], [-0.034, -0.006, -0.008, 0.026], [0.012, 0.014, -0.008, 0.026], [0.06, -0.01, 0.0, 0.017], [-0.058, -0.011, 0.004, 0.018]]) {
      m.push(G.at(G.blob(r * size, { seed: seed + m.length, amp: 0.1, freq: 1.5, ws: 20, hs: 14 }), { p: [at[0] + dx * size, at[1] + dy * size, at[2] + dz * size] }));
    }
    b.add(part, G.merge(m), b.std(color, { rough: 1, alpha: 0.95, name: name }));
    return mv.pivot;
  };
  const clouds = [];
  clouds.push(cloud('cloud_0', 'Cloud over the sea', 'Vapour cools as it rises. It turns back into tiny drops of liquid water, and billions of drops together make a cloud. This is condensation.', [-0.1, 0.24, 0.0], 1, '#f6f9ff', 50));
  clouds.push(cloud('cloud_1', 'Cloud over the land', 'Wind carries clouds inland. When they rise over a mountain the air cools and the cloud grows.', [0.02, 0.25, -0.06], 1.1, '#f6f9ff', 60));
  clouds.push(cloud('cloud_rain', 'Rain cloud', 'A heavy cloud full of drops that have grown too big to float.', [0.12, 0.22, 0.07], 1.2, '#98a3b2', 70));

  // Rain: streaks, collapsed until the rain starts
  const rainPivot = b.group('pivot_rain', root, { p: [0.12, 0.2, 0.07], s: [1, 0.001, 1] });
  const rain = b.part('rain', rainPivot, { label: 'Rain', info: 'Drops that grow too heavy fall as rain, snow, sleet or hail. This is precipitation.' });
  const streaks = [];
  for (let i = 0; i < 26; i++) streaks.push(G.at(G.box(0.0014, 0.028, 0.0014), { p: [(rand() - 0.5) * 0.09, -0.02 - rand() * 0.07, (rand() - 0.5) * 0.06] }));
  b.add(rain, G.merge(streaks), b.std('#8cc4ff', { alpha: 0.75, rough: 0.2, name: 'rain' }));

  // Stage labels as text on small plates
  const sign = (name, text, at, rot = 0) => {
    const p = b.part(name, root, { label: text, info: `Stage of the cycle: ${text.toLowerCase()}.` });
    const w = text.length * 0.0095 + 0.01;
    b.add(p, G.rbox(w, 0.015, 0.003, 0.0012), b.std('#17304f', { rough: 0.5, name: 'plate' }), { p: at, r: [0, rot, 0] });
    b.add(p, G.text(text, { size: 0.0085, depth: 0.0008, weight: 0.0012 }), 'white', { p: [at[0] + Math.sin(rot) * 0.002, at[1] - 0.004, at[2] + Math.cos(rot) * 0.002], r: [0, rot, 0] });
  };
  sign('label_evaporation', 'Evaporation', [-0.15, 0.1, 0.19], 0);
  sign('label_condensation', 'Condensation', [-0.02, 0.185, 0.17], 0);
  sign('label_precipitation', 'Precipitation', [0.17, 0.15, 0.19], 0);
  sign('label_collection', 'Collection', [-0.05, 0.075, 0.19], 0);

  // ---- animations ----
  b.clip('condense', clouds.map((node) => ({ node, scale: [[0, [0.3, 0.3, 0.3]], [1.8, [1, 1, 1]]] })));
  b.clip('precipitate', [{ node: rainPivot, scale: [[0, [1, 0.001, 1]], [0.8, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'evaporate', label: 'Evaporation', description: 'The Sun warms the sea and vapour rises from the ocean.', parts: ['part_sun', 'part_ocean', 'part_evaporation'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_sun' }, { id: 'vapor_plume', part: 'part_evaporation' }, { id: 'liquid_wave', part: 'part_ocean' }] },
  { id: 'condense', label: 'Condensation', description: 'The vapour cools high up and the clouds form.', parts: ['part_cloud_0', 'part_cloud_1', 'part_cloud_rain'], durationSec: 1.8, loop: false, reversible: true },
  { id: 'precipitate', label: 'Precipitation', description: 'Rain falls from the heavy cloud onto the land and the river fills.', parts: ['part_cloud_rain', 'part_rain', 'part_river'], durationSec: 0.8, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'rain_streaks', part: 'part_rain' }, { id: 'wave_ripple', part: 'part_river' }] },
  { id: 'full_cycle', label: 'Whole cycle', description: 'Everything at once: sunshine and evaporation, clouds, rain and the river running back to the sea.', parts: ['part_sun', 'part_evaporation', 'part_cloud_rain', 'part_river', 'part_ocean'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_sun' }, { id: 'vapor_plume', part: 'part_evaporation' }, { id: 'rain_streaks', part: 'part_rain' }, { id: 'liquid_wave', part: 'part_ocean' }, { id: 'wave_ripple', part: 'part_river' }] },
];
