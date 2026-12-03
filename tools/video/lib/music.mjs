// The music bed: "Calm Ambient 3 (Lifewave 2k)" by The Cynic Project, CC0, from OpenGameArt. Downloaded once into assets-src.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cacheDir } from './paths.mjs';

export const MUSIC = {
  title: 'Calm Ambient 3 (Lifewave 2k)',
  author: 'The Cynic Project',
  page: 'https://opengameart.org/content/calm-ambient-3-lifewave-2k',
  url: 'https://opengameart.org/sites/default/files/006_lifeWave2k_0.mp3',
  sha256: 'f6a796483aee743d72fd9abd44002694246bb3a7977239abbace2a56a0d344ce',
  license: 'CC0 1.0',
};

export async function ensureMusic(dir = join(cacheDir, 'music')) {
  const file = join(dir, 'lifewave.mp3');
  if (!existsSync(file)) {
    const res = await fetch(MUSIC.url);
    if (!res.ok) throw new Error(`music download failed: HTTP ${res.status}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  const sum = createHash('sha256').update(readFileSync(file)).digest('hex');
  if (sum !== MUSIC.sha256) throw new Error('the music file does not match the recorded checksum');
  return file;
}
