// Draws the PWA icons (RS-13) from the brand sparkle: a dark rounded tile with the gradient mark.
// Writes web/public/icons/icon-192.png, icon-512.png, icon-maskable-512.png and apple-touch-icon.png.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { publicDir } from './lib/paths.mjs';

const SPARKLE = 'M12 2.5c.7 5.6 3.9 8.8 9.5 9.5-5.6.7-8.8 3.9-9.5 9.5-.7-5.6-3.9-8.8-9.5-9.5 5.6-.7 8.8-3.9 9.5-9.5z';

// `scale` is the sparkle's share of the tile. A maskable icon keeps it inside the central 80% safe zone.
export function iconSvg({ size, scale, rounded }) {
  const mark = size * scale;
  const offset = (size - mark) / 2;
  const k = mark / 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4285f4"/><stop offset=".55" stop-color="#9b72cb"/><stop offset="1" stop-color="#d96570"/></linearGradient></defs>
  <rect width="${size}" height="${size}" rx="${rounded ? size * 0.22 : 0}" fill="#131314"/>
  <path transform="translate(${offset} ${offset}) scale(${k})" fill="url(#g)" d="${SPARKLE}"/>
</svg>`;
}

const TARGETS = [
  { file: 'icon-192.png', size: 192, scale: 0.62, rounded: true },
  { file: 'icon-512.png', size: 512, scale: 0.62, rounded: true },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.5, rounded: false },
  { file: 'apple-touch-icon.png', size: 180, scale: 0.62, rounded: false },
];

async function main() {
  const dir = join(publicDir, 'icons');
  mkdirSync(dir, { recursive: true });
  for (const t of TARGETS) {
    await sharp(Buffer.from(iconSvg(t))).png({ compressionLevel: 9 }).toFile(join(dir, t.file));
    console.log('wrote', join('web/public/icons', t.file));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
