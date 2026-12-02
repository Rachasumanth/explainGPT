import { G } from './kit.mjs';

/**
 * One side of a crawler undercarriage (a bulldozer or an excavator). A belt of steel plates round a frame, with cleats, and the wheels
 * that carry it: a sprocket at the back, an idler at the front and road wheels between. Each wheel is on its own spin pivot.
 * Returns the pivots to turn when it drives.
 */
export function crawlerSide(b, parent, s, { L = 3.2, H = 1.1, T = 0.6, zc = 1.1, label = 'Track' }) {
  const side = s > 0 ? 'left' : 'right';
  const x0 = -L / 2;
  const x1 = L / 2;
  const out = [[x0 + 0.15, 0], [x1 - 0.2, 0], [x1 + 0.1, H * 0.5], [x1 - 0.2, H], [x0 + 0.5, H * 1.02], [x0 - 0.1, H * 0.75], [x0 - 0.1, H * 0.25]];
  const tr = b.part(`track_${side}`, parent, { label: `${label} (${side})`, info: 'A loop of steel plates, called shoes, joined by pins like the links of a chain. The track lays a flat road under the machine, which spreads its weight over a large area so it does not sink in soft ground, and the cleats on each shoe bite into the earth.' });
  b.add(tr, G.extrudeB(out, T, { bevel: 0.05 }), b.std('#2a2d31', { rough: 0.7, name: 'track_belt' }), { p: [0, 0, s * zc] });
  const cleats = [];
  for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.22) cleats.push(G.box(0.1, 0.1, T + 0.08).translate(x, 0.05, 0));
  b.add(tr, G.at(G.merge(cleats), { p: [0, 0, s * zc] }), b.std('#3a3f46', { rough: 0.8, name: 'track_cleat' }));
  const wh = b.part(`wheels_${side}`, parent, { label: `Wheels (${side})`, info: 'The wheels inside the track loop. The sprocket at the back has teeth that drive the track, the idler at the front keeps it taut, and the small road wheels carry the weight of the machine along the flat part of the track.' });
  const pivots = [];
  const mk = (id, x, y, r) => {
    const p = b.group(`pivot_${side}_${id}`, wh, { p: [x, y, s * (zc + T / 2 + 0.03)] });
    b.add(p, G.cyl(r, r, 0.12, 20).rotateX(Math.PI / 2), b.std('#cfa40a', { rough: 0.6, name: 'wheel_paint' }));
    b.add(p, G.merge(Array.from({ length: 6 }, (_, i) => G.box(r * 1.5, 0.05, 0.08).rotateZ((i / 6) * Math.PI).translate(0, 0, 0.07))), b.std('#2a2d31', { rough: 0.7, name: 'wheel_spoke' }));
    pivots.push(p);
  };
  mk('sprocket', x0 + 0.1, H * 0.55, H * 0.38);
  mk('idler', x1 - 0.1, H * 0.5, H * 0.36);
  const n = Math.max(3, Math.round(L / 0.62));
  for (let i = 0; i < n; i++) mk(`road_${i + 1}`, x0 + 0.65 + (i * (L - 1.3)) / (n - 1), H * 0.26, H * 0.2);
  return { pivots, parts: [`part_track_${side}`, `part_wheels_${side}`] };
}
