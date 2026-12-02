// Small shared recipes for objects built from the same pieces: a base plate, a glass vessel with liquid, a stand,
// a row of scale marks. They only call the kit, an object file stays readable without them.

/** Rounded plate lying on y=0, `h` thick. Returns the part. */
export function plate(b, parent, name, w, d, h = 0.012, mat = 'wood', o = {}) {
  const part = b.part(name, parent, { label: o.label ?? 'Base', info: o.info ?? 'The base that holds the apparatus steady.', fixed: true });
  b.add(part, b.G.rbox(w, h, d, Math.min(h * 0.45, 0.006)), mat, { p: [0, h / 2, 0] });
  return part;
}

/** Double-sided lathe for the wall of a glass vessel. `profile` is [radius, y] points of the outside, bottom up. */
export function glassWall(b, parent, { profile, at = [0, 0, 0], seg = 36, glass = 'glass' }) {
  return b.add(parent, b.G.profile(profile, { seg }), b.mat(`${glass}!`), { p: at });
}

/** Liquid that fills a vessel with that profile up to `level` (0..1) of `h`. */
export function liquidIn(b, parent, { profile, h, color, level = 0.6, wall = 0.0015, at = [0, 0, 0], seg = 36 }) {
  const top = h * level;
  const radiusAt = (y) => {
    for (let i = 1; i < profile.length; i++) {
      const [r0, y0] = profile[i - 1];
      const [r1, y1] = profile[i];
      if (y1 !== y0 && y >= Math.min(y0, y1) && y <= Math.max(y0, y1)) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
    return profile.at(-1)[0];
  };
  const pts = [[0, wall * 1.2]];
  for (const [r, y] of profile) if (y > wall && y < top) pts.push([Math.max(0.0005, r - wall), y]);
  pts.push([Math.max(0.0005, radiusAt(top) - wall), top], [0, top]);
  return b.add(parent, b.G.profile(pts, { seg }), b.mat(`liquid:${color}`), { p: at });
}

/** A row of short marks up the side of a cylinder facing +Z, with a number every `every` marks. */
export function scaleMarks(b, parent, { r, y0, y1, n, every = 5, depth = 0.0006, long = 0.012, short = 0.006, numbers = [], size = 0.006 }) {
  const { G } = b;
  const marks = [];
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    const l = i % every === 0 ? long : short;
    marks.push(G.at(G.box(l, 0.0005, depth), { p: [-l / 2 + 0.0, y, r + depth / 2] }));
  }
  b.add(parent, G.merge(marks), 'black');
  numbers.forEach((txt, i) => b.add(parent, G.text(String(txt), { size, depth, weight: size * 0.14, align: 'right' }), 'black', { p: [-long - 0.002, y0 + ((y1 - y0) * i * every) / n - size * 0.5, r + depth / 2] }));
}

/** Retort stand: heavy base, a rod and an optional arm. */
export function retort(b, parent, { height = 0.4, x = -0.07 } = {}) {
  const part = b.part('stand', parent, { label: 'Stand', info: 'A heavy base and a steel rod that hold the apparatus.', fixed: true });
  b.add(part, b.G.rbox(0.2, 0.016, 0.12, 0.004), 'iron', { p: [0, 0.008, 0] });
  b.add(part, b.G.cyl(0.006, 0.006, height, 12), 'steel', { p: [x, height / 2 + 0.016, -0.02] });
  return part;
}
