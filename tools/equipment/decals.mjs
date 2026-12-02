// Small baked decals (EC2-5). Art is SVG on a 100x100 canvas, rendered once with sharp into a palette PNG that is
// embedded in the glb. No fonts are used: text is geometry (font.mjs), decals carry stripes, panels, marks and wear.
import sharp from 'sharp';

const wrap = (body, bg = 'none') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><rect width="100" height="100" fill="${bg}"/>${body}</svg>`;

export const DECALS = {
  hazard: ({ a = '#f2cf2e', b = '#1b1c1f' } = {}) => wrap(`<rect width="100" height="100" fill="${a}"/>` + Array.from({ length: 8 }, (_, i) => `<polygon points="${i * 25 - 50},100 ${i * 25 - 37.5},100 ${i * 25 + 12.5},0 ${i * 25},0" fill="${b}"/>`).join('')),
  stripes: ({ a = '#d6453d', b = '#f2f2f0', n = 5 } = {}) => wrap(Array.from({ length: n }, (_, i) => `<rect y="${(i * 100) / n}" width="100" height="${100 / n}" fill="${i % 2 ? b : a}"/>`).join('')),
  vstripes: ({ a = '#d6453d', b = '#f2f2f0', n = 5 } = {}) => wrap(Array.from({ length: n }, (_, i) => `<rect x="${(i * 100) / n}" width="${100 / n}" height="100" fill="${i % 2 ? b : a}"/>`).join('')),
  checker: ({ a = '#f2f2f0', b = '#1b1c1f', n = 4, cols = n } = {}) => wrap(Array.from({ length: n * cols }, (_, i) => `<rect x="${(i % cols) * (100 / cols)}" y="${Math.floor(i / cols) * (100 / n)}" width="${100 / cols}" height="${100 / n}" fill="${(i + Math.floor(i / cols)) % 2 ? b : a}"/>`).join('')),
  grid: ({ line = '#3a86d6', bg = 'none', n = 5, w = 1.2 } = {}) => wrap(Array.from({ length: n + 1 }, (_, i) => `<path d="M${(i * 100) / n} 0V100M0 ${(i * 100) / n}H100" stroke="${line}" stroke-width="${w}"/>`).join(''), bg),
  panel: ({ fill = '#8c9097', line = '#5a5e64', rivet = '#c9ccd0' } = {}) => wrap(`<rect width="100" height="100" fill="${fill}"/><rect x="3" y="3" width="94" height="94" fill="none" stroke="${line}" stroke-width="2"/>` + [[8, 8], [92, 8], [8, 92], [92, 92]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${rivet}"/>`).join('')),
  rust: ({ base = '#8a4a2a', spot = '#5a2e1a', n = 26 } = {}) => {
    let s = 7;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    return wrap(`<rect width="100" height="100" fill="${base}" opacity="0.5"/>` + Array.from({ length: n }, () => `<circle cx="${r() * 100}" cy="${r() * 100}" r="${3 + r() * 9}" fill="${r() > 0.5 ? spot : base}" opacity="${0.25 + r() * 0.4}"/>`).join(''));
  },
  dial: ({ face = '#f2f2f0', tick = '#1b1c1f', needle = '#d6453d', angle = -40 } = {}) => wrap(`<circle cx="50" cy="50" r="48" fill="${face}"/>` + Array.from({ length: 13 }, (_, i) => { const a = ((-120 + i * 20) * Math.PI) / 180; return `<line x1="${50 + Math.sin(a) * 38}" y1="${50 - Math.cos(a) * 38}" x2="${50 + Math.sin(a) * 45}" y2="${50 - Math.cos(a) * 45}" stroke="${tick}" stroke-width="2"/>`; }).join('') + `<line x1="50" y1="50" x2="${50 + Math.sin((angle * Math.PI) / 180) * 36}" y2="${50 - Math.cos((angle * Math.PI) / 180) * 36}" stroke="${needle}" stroke-width="3"/><circle cx="50" cy="50" r="4" fill="${tick}"/>`),
  plus_minus: ({ bg = '#f2f2f0', fg = '#1b1c1f' } = {}) => wrap(`<rect width="100" height="100" fill="${bg}"/><path d="M15 25h30M30 10v30" stroke="${fg}" stroke-width="7"/><path d="M60 75h30" stroke="${fg}" stroke-width="7"/>`),
  flag_bands: ({ cols = ['#d6453d', '#f2f2f0', '#3b73d1'] } = {}) => wrap(cols.map((c, i) => `<rect x="${(i * 100) / cols.length}" width="${100 / cols.length}" height="100" fill="${c}"/>`).join('')),
  window_grid: ({ glass = '#9ec9ee', frame = '#3a3d42', cols = 4, rows = 6, lit = '#f2cf2e' } = {}) => {
    let s = 3;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    return wrap(`<rect width="100" height="100" fill="${frame}"/>` + Array.from({ length: cols * rows }, (_, i) => `<rect x="${(i % cols) * (100 / cols) + 2}" y="${Math.floor(i / cols) * (100 / rows) + 2}" width="${100 / cols - 4}" height="${100 / rows - 4}" fill="${r() > 0.75 ? lit : glass}"/>`).join(''));
  },
  gradient: ({ a = '#ffffff', b = '#000000', vertical = true } = {}) => wrap(`<defs><linearGradient id="g" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/>`),
};

/** `art` is a preset name with options, `{ preset, ...opts }`, or a raw SVG string. Returns PNG bytes. */
export async function renderDecal(art, res = 128) {
  let svg;
  if (typeof art === 'string' && art.trim().startsWith('<')) svg = art;
  else {
    const { preset, ...opts } = typeof art === 'string' ? { preset: art } : art;
    if (!DECALS[preset]) throw new Error(`unknown decal ${preset}`);
    svg = DECALS[preset](opts);
  }
  return sharp(Buffer.from(svg), { density: 72 }).resize(res, res).png({ palette: true, compressionLevel: 9, colours: 64 }).toBuffer();
}
