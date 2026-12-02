import { G } from './kit.mjs';

// Convex hull (monotone chain) of 2D points, counter-clockwise.
function hull(pts) {
  const p = [...pts].sort((a, c) => a[0] - c[0] || a[1] - c[1]);
  const cr = (o, a, c) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  const lo = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  const up = [];
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}

const ring = (circles, grow) => hull(circles.flatMap(([cx, cy, r]) => Array.from({ length: 28 }, (_, i) => [cx + Math.cos((i / 28) * Math.PI * 2) * (r + grow), cy + Math.sin((i / 28) * Math.PI * 2) * (r + grow)])));

// Points spaced `ds` apart along a closed polyline, each with the heading of the path there.
function resample(loop, ds) {
  const segs = loop.map((p, i) => { const q = loop[(i + 1) % loop.length]; return { p, q, len: Math.hypot(q[0] - p[0], q[1] - p[1]) }; });
  const total = segs.reduce((s, e) => s + e.len, 0);
  const n = Math.round(total / ds);
  const out = [];
  let k = 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const d = (i / n) * total;
    while (acc + segs[k].len < d) { acc += segs[k].len; k++; }
    const s = segs[k];
    const t = (d - acc) / s.len;
    out.push({ x: s.p[0] + (s.q[0] - s.p[0]) * t, y: s.p[1] + (s.q[1] - s.p[1]) * t, a: Math.atan2(s.q[1] - s.p[1], s.q[0] - s.p[0]) });
  }
  return { pts: out, ds: total / n };
}

/**
 * One side of a crawler undercarriage (a bulldozer or an excavator). A loop of separate track shoes, each with a grouser, runs over a
 * raised drive sprocket at the back, a front idler and the road wheels along the bottom. Each wheel is on its own spin pivot, returned
 * so the drive clip can turn them. The shoes are one static mesh, they do not circulate.
 */
export function crawlerSide(b, parent, s, { L = 3.2, H = 1.1, T = 0.6, zc = 1.1, label = 'Track' }) {
  const side = s > 0 ? 'left' : 'right';
  const x0 = -L / 2;
  const x1 = L / 2;
  const sh = 0.07;
  const rs = H * 0.27;
  const ri = H * 0.34;
  const rr = H * 0.19;
  const sprocket = [x0 + 0.25, H - sh - rs - 0.02, rs];
  const idler = [x1 - 0.25, sh / 2 + ri, ri];
  const roadY = sh / 2 + rr;
  const rearRoad = [x0 + 0.85, roadY, rr];
  const circles = [sprocket, idler, rearRoad, [x1 - 0.95, roadY, rr]];
  const tr = b.part(`track_${side}`, parent, { label: `${label} (${side})`, info: 'A loop of steel plates, called shoes, joined by pins like the links of a chain. The track lays a flat road under the machine, which spreads its weight over a large area so it does not sink in soft ground, and the ridge on each shoe, the grouser, bites into the earth.' });
  const z = s * zc;
  // Frame the shoes run over, so the loop is not hollow.
  const inner = ring(circles, -0.01).map(([x, y]) => [x, y]);
  b.add(tr, G.extrudeB(inner, T * 0.62, { bevel: 0.04 }), b.std('#2a2d31', { rough: 0.75, name: 'track_frame' }), { p: [0, 0, z] });
  const { pts, ds } = resample(ring(circles, sh / 2), 0.15);
  const shoes = [];
  const pins = [];
  for (const q of pts) {
    shoes.push(G.at(G.rbox(ds * 0.86, sh * 0.6, T, 0.012, 1), { p: [q.x, q.y, 0], r: [0, 0, q.a] }));
    // Grouser on the outer face (to the right of the heading, since the loop runs counter-clockwise).
    const nx = Math.sin(q.a);
    const ny = -Math.cos(q.a);
    shoes.push(G.at(G.box(ds * 0.2, sh * 0.9, T * 0.94), { p: [q.x + nx * sh * 0.55, q.y + ny * sh * 0.55, 0], r: [0, 0, q.a] }));
    pins.push(G.at(G.cyl(0.018, 0.018, T * 1.02, 6).rotateX(Math.PI / 2), { p: [q.x + Math.cos(q.a) * ds * 0.46, q.y + Math.sin(q.a) * ds * 0.46, 0] }));
  }
  b.add(tr, G.at(G.merge(shoes), { p: [0, 0, z] }), b.std('#3d4147', { rough: 0.7, metal: 0.25, name: 'track_shoe' }));
  b.add(tr, G.at(G.merge(pins), { p: [0, 0, z] }), b.std('#1c1e21', { rough: 0.6, name: 'track_pin' }));

  const wh = b.part(`wheels_${side}`, parent, { label: `Wheels (${side})`, info: 'The wheels inside the track loop. The sprocket at the back is raised and has teeth that push the track round, the idler at the front keeps it taut, and the small road wheels carry the weight of the machine along the flat part of the track.' });
  const pivots = [];
  const zw = s * (zc + T / 2 + 0.035);
  const paint = b.std('#cfa40a', { rough: 0.6, name: 'wheel_paint' });
  const dark = b.std('#2a2d31', { rough: 0.7, name: 'wheel_dark' });
  const mk = (id, [x, y, r], teeth = 0) => {
    const p = b.group(`pivot_${side}_${id}`, wh, { p: [x, y, zw] });
    b.add(p, G.cyl(r * 0.86, r * 0.86, 0.1, 22).rotateX(Math.PI / 2), paint);
    b.add(p, G.cyl(r * 0.35, r * 0.35, 0.16, 12).rotateX(Math.PI / 2), dark);
    if (teeth) b.add(p, G.merge(Array.from({ length: teeth }, (_, i) => G.box(r * 0.3, r * 0.2, 0.12).translate(r * 0.92, 0, 0).rotateZ((i / teeth) * Math.PI * 2))), dark);
    pivots.push(p);
  };
  mk('sprocket', sprocket, 12);
  mk('idler', idler);
  const roadX0 = rearRoad[0];
  const roadX1 = circles[3][0];
  const n = Math.max(3, Math.round((roadX1 - roadX0) / 0.5) + 1);
  for (let i = 0; i < n; i++) mk(`road_${i + 1}`, [roadX0 + (i * (roadX1 - roadX0)) / (n - 1), roadY, rr]);
  return { pivots, parts: [`part_track_${side}`, `part_wheels_${side}`] };
}
