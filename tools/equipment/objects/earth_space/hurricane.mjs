import { noise3, rng } from '../../kit.mjs';

// A mature hurricane over a warm sea, one unit is 10 km. The sea is 480 km across, the eye is 40 km wide and the eyewall
// is 15 km high. The storm is stretched 3 times in height, otherwise it would be a film 1 unit thick on a 24 unit sea (it is really about 30 times wider than tall). The spiral arms and the
// pattern of the cloud shield are drawn simply, since no two storms are alike.
export const meta = {
  grade: '6-8',
  unit: 1e4,
  description: 'A hurricane, stretched 3 times in height, over a warm ocean: the clear eye, the tall eyewall, spiral rain bands, the high cloud shield, and arrows for air spiralling in at the surface and out at the top. Spin the storm, make it rain, cut it open to see the eyewall.',
};

const Y0 = 0.4;
const RS = 24;
const nz = noise3(41);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
const spiral = (r, th, k) => 0.5 + 0.5 * Math.sin(3 * th + 2.4 * Math.log(Math.max(r, 0.5)) + k);

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const sea = b.part('ocean', root, { label: 'Warm ocean', info: 'A hurricane feeds on warm sea water, at least 26.5 degrees Celsius down to about 50 metres. Water evaporates from it, and when the vapour turns to cloud it gives off heat that powers the storm. Over cool water or land a hurricane weakens.', fixed: true });
  const prof = [[0, 0], [RS, 0], [RS, Y0]];
  for (let r = RS - 0.5; r >= 0; r -= 0.5) prof.push([r, Y0]);
  const sg = G.profile(prof, { seg: 96 });
  G.paint(sg, (x, y, z) => {
    const r = Math.hypot(x, z);
    if (y < Y0 - 0.01) return [0.06, 0.2, 0.42];
    return mix(mix([0.1, 0.38, 0.62], [0.16, 0.52, 0.66], smooth(18, 4, r)), [0.4, 0.62, 0.62], 0.25 * (0.5 + nz(x * 0.4, 0, z * 0.4)));
  });
  b.add(sea, sg, b.std('#ffffff', { rough: 0.15, coat: 0.6, name: 'sea' }));

  const storm = b.group('pivot_storm', root, { p: [0, Y0, 0], s: [1, 3, 1] });

  // Puffy cloud: a lumpy, flattened blob, shaded from a grey base to a bright top.
  const rnd = rng('hurricane');
  const puff = (x, y, z, r, sq = 0.55, lo = 0.25) => {
    const g = G.blob(r, { seed: 1 + Math.floor(rnd() * 90), amp: 0.28, freq: 2.2, ws: 8, hs: 6, squash: [1, sq / 3, 1] });
    G.paint(g, (px, py) => { const t = Math.min(1, Math.max(0, (py + r * sq / 3) / (2 * r * sq / 3))); return mix([0.66, 0.7, 0.78], [1, 1, 1], lo + (1 - lo) * t); });
    return G.at(g, { p: [x, y, z] });
  };
  const solid = b.std('#ffffff', { rough: 1, double: true, name: 'cloud_solid' });
  const thin = b.std('#ffffff', { rough: 1, alpha: 0.62, double: true, name: 'cloud_thin' });
  const wisp = b.std('#f3f7ff', { rough: 1, alpha: 0.32, double: true, name: 'cloud_wisp' });

  // Eyewall: stacked rings of tall puffs that lean outwards with height, the highest part of the storm.
  const wall = b.part('eyewall', storm, { label: 'Eyewall', info: 'A ring of tall thunderclouds round the eye, 15 kilometres high, with the strongest winds and heaviest rain of the whole storm, over 250 kilometres an hour in a major hurricane. Air rushes up inside it, and its slope outwards, like a stadium, gives the eye its shape.' });
  const wl = [];
  const wt = [];
  for (let k = 0; k < 7; k++) {
    const n = 14 + k;
    for (let i = 0; i < n; i++) {
      const th = ((i + 0.5 * (k % 2)) / n) * Math.PI * 2 + rnd() * 0.1;
      const r = 2.45 + k * 0.17 + rnd() * 0.15;
      (rnd() < 0.8 ? wl : wt).push(puff(Math.cos(th) * r, 0.12 + k * 0.215, -Math.sin(th) * r, 0.75 - k * 0.025 + rnd() * 0.12, 0.8, 0.4));
    }
  }
  b.add(wall, G.merge(wl), solid);
  b.add(wall, G.merge(wt), thin);

  // Cloud shield: a high, thin veil in a spiral that thins out, so the lower bands show through.
  const canopy = b.part('cloud_canopy', storm, { label: 'Cloud shield', info: 'A thick lid of cloud made of ice crystals spreading out from the top of the eyewall in a spiral. It can be 500 kilometres wide. Air spills out of the top at about 15 kilometres up, which keeps the pressure in the middle low and the winds blowing in.' });
  const cw = [];
  for (let a = 0; a < 4; a++) {
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const r = 3.6 + t * 10.5;
      const th = (a * Math.PI * 2) / 4 + 0.6 + 1.5 * Math.log(r / 3) + (rnd() - 0.5) * 0.12;
      const w = 1.1 + t * 1.3;
      cw.push(puff(Math.cos(th) * r, 1.55 - t * 0.35 + rnd() * 0.05, -Math.sin(th) * r, w, 0.3, 0.9));
    }
  }
  b.add(canopy, G.merge(cw), wisp);

  // Rain bands: curved arms of cumulus that get lower and smaller away from the centre, with clear sea between them.
  const bands = b.part('rain_bands', storm, { label: 'Rain bands', info: 'Curved arms of showers and thunderstorms spiralling in towards the eyewall. They bring squalls and sometimes tornadoes long before the centre arrives, and the storm can be 100 kilometres across before the eyewall nears.' });
  const bs = [];
  const bt = [];
  for (let a = 0; a < 5; a++) {
    for (let i = 0; i < 28; i++) {
      const t = i / 27;
      const r = 4.4 + t * 15.5;
      const th = (a * Math.PI * 2) / 5 + 1.7 * Math.log(r / 3) + 0.25 * Math.sin(i * 0.7);
      const h = 0.5 * (1 - t) ** 1.3 + 0.05;
      const tang = [-Math.sin(th), -Math.cos(th)];
      for (let j = 0; j < 3; j++) {
        const off = (rnd() - 0.5) * (0.5 + t * 1.1);
        const rr = r + off;
        const px = Math.cos(th) * rr + tang[0] * (rnd() - 0.5) * 0.9;
        const pz = -Math.sin(th) * rr + tang[1] * (rnd() - 0.5) * 0.9;
        const sz = (1.25 - t * 0.5) * (0.7 + rnd() * 0.6);
        (j === 0 ? bs : rnd() < 0.5 ? bs : bt).push(puff(px, h * (0.5 + rnd() * 0.6) + sz * 0.08, pz, sz, 0.35 + 0.5 * (1 - t), 0.45));
      }
    }
  }
  b.add(bands, G.merge(bs), solid);
  b.add(bands, G.merge(bt), thin);

  const eye = b.part('eye', storm, { label: 'Eye', info: 'The calm centre, 30 to 60 kilometres wide, with light winds and sometimes blue sky. Air sinks and warms here, which clears the cloud. When the eye passes over, the wind drops for an hour, then returns from the other direction.' });
  b.add(eye, G.cyl(2.18, 2.18, 1.4, 36, true), b.std('#bfe0ff', { alpha: 0.15, rough: 0.2, double: true, name: 'eye_air' }), { p: [0, 0.72, 0] });
  b.add(eye, G.merge([0.5, -0.5, 1.2, -1.2].map((x, i) => G.cyl(0.04, 0.04, 0.5, 6).translate(x, 0.9, (i % 2 ? 1 : -1) * 0.7))), b.std('#ffffff', { rough: 0.6, name: 'sinking_air' }));

  const arrow = (x, y, z, th, len, w = 0.14) => {
    // Pointing along direction th in the xz plane
    const shaft = G.box(len, w * 0.5, w).translate(len / 2 - 0.1, 0, 0);
    const head = G.cone(w * 1.4, w * 3, 8).rotateZ(-Math.PI / 2).translate(len + 0.15, 0, 0);
    return G.merge([shaft, head]).rotateY(th).translate(x, y, z);
  };
  const up = b.part('updraft', storm, { label: 'Rising air', info: 'Inside the eyewall the warm, moist air that spiralled in along the sea surface turns upwards and climbs 15 kilometres in minutes. As the vapour condenses it releases heat, which makes the air rise even faster and drives the storm. Cut the storm open to see it.' });
  const ua = [];
  for (let i = 0; i < 10; i++) {
    const th = (i * Math.PI * 2) / 10;
    const r = 2.55 + 0.25 * (i % 2);
    ua.push(G.at(G.merge([G.box(0.1, 0.5, 0.1).translate(0, 0.25, 0), G.cone(0.2, 0.22, 8).translate(0, 0.6, 0)]), { p: [Math.cos(th) * r, 0.12 + 0.5 * (i % 3) * 0.3, -Math.sin(th) * r], s: [1, 0.55, 1] }));
  }
  b.add(up, G.merge(ua), b.std('#ff7a3a', { emissive: '#ff5a1a', rough: 0.6, name: 'updraft' }));

  const ins = b.part('surface_winds', root, { label: 'Winds blowing in', info: 'Near the sea surface, air spirals in towards the low pressure of the centre, turning anticlockwise in the northern hemisphere and clockwise in the south because of the Earth\'s spin. As it travels over the water it picks up heat and vapour.' });
  const ia = [];
  for (let i = 0; i < 9; i++) {
    const th = (i * Math.PI * 2) / 9;
    const r = 21;
    const dirIn = th + Math.PI + 0.9;
    ia.push(arrow(Math.cos(th) * r, Y0 + 0.2, -Math.sin(th) * r, dirIn, 2.4));
  }
  for (let i = 0; i < 7; i++) {
    const th = (i * Math.PI * 2) / 7 + 0.3;
    const r = 12;
    ia.push(arrow(Math.cos(th) * r, Y0 + 0.2, -Math.sin(th) * r, th + Math.PI + 1.0, 2.0));
  }
  b.add(ins, G.merge(ia), b.std('#ffcf40', { emissive: '#ffb81c', rough: 0.6, name: 'wind_in' }));

  const out = b.part('upper_outflow', root, { label: 'Air flowing out', info: 'At the top, 15 kilometres up, the air that rose in the eyewall spreads out and away. The outflow has to leave freely or the storm chokes, which is why wind shear from a different direction can tear a hurricane apart.' });
  const oa = [];
  for (let i = 0; i < 8; i++) {
    const th = (i * Math.PI * 2) / 8;
    oa.push(arrow(Math.cos(th) * 6.5, Y0 + 5.6, -Math.sin(th) * 6.5, th - 0.7, 2.6));
  }
  b.add(out, G.merge(oa), b.std('#9be2ff', { emissive: '#4fb8e8', rough: 0.6, name: 'wind_out' }));

  const turn = Array.from({ length: 5 }, (_, i) => [i * 5, [0, (Math.PI / 2) * i, 0]]);
  b.clip('spin', [{ node: storm, rotate: turn }]);
}

const shell = ['part_eyewall', 'part_cloud_canopy', 'part_rain_bands'];
export const actions = [
  { id: 'spin', label: 'Storm spins', description: 'The whole storm turns anticlockwise (north of the equator) round the eye, taking about a day for the outer bands to go once round.', parts: ['part_cloud_canopy', 'part_rain_bands', 'part_eyewall'], durationSec: 20, loop: true, reversible: true },
  { id: 'rain', label: 'Heavy rain', description: 'Rain falls in the bands and the eyewall. A hurricane can drop over 30 centimetres of rain on one place in a day.', parts: ['part_rain_bands', 'part_eyewall'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'rain_streaks', part: 'part_rain_bands' }, { id: 'rain_streaks', part: 'part_eyewall' }] },
  { id: 'wind', label: 'Winds circulate', description: 'The yellow arrows at the sea surface and the blue ones at the top turn round the storm to show air going in at the bottom, up the eyewall and out at the top.', parts: ['part_surface_winds', 'part_updraft', 'part_upper_outflow'], durationSec: 4, loop: true, reversible: true, effects: [{ id: 'rotate_orbit', part: 'part_surface_winds' }, { id: 'rotate_orbit', part: 'part_upper_outflow' }] },
  { id: 'cutaway', label: 'Cut the storm open', description: 'A slice through the middle shows the eyewall leaning out, the clear eye, the orange air rising inside the eyewall and the yellow arrows of air flowing in along the sea at the bottom.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
