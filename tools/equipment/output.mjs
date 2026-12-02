import { join } from 'node:path';
import { readdirSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname } from 'node:path';
import { modelsOut } from '../lib/paths.mjs';

export const outDir = join(modelsOut, 'equipment');
// The v2 catalog lives next to the old one until the old variant files are removed.
export const CATALOG_FILE = 'catalog.v2.json';
export const TIER_MAX_BYTES = { 1: 400 * 1024, 2: 200 * 1024 };

const here = dirname(fileURLToPath(import.meta.url));
export const objectsDir = join(here, 'objects');

/** Object modules that exist, keyed by concept id. A module sits at objects/<category>/<id>.mjs. */
export function findObjectFiles(concepts) {
  const found = new Map();
  for (const c of concepts) {
    const file = join(objectsDir, c.category, `${c.id}.mjs`);
    if (existsSync(file)) found.set(c.id, file);
  }
  // A file for an id that is not in concepts.json is a mistake worth failing on.
  if (existsSync(objectsDir)) {
    for (const cat of readdirSync(objectsDir, { withFileTypes: true })) {
      if (!cat.isDirectory()) continue;
      for (const f of readdirSync(join(objectsDir, cat.name))) {
        if (!f.endsWith('.mjs')) continue;
        const id = f.slice(0, -4);
        const c = concepts.find((x) => x.id === id);
        if (!c || c.category !== cat.name) throw new Error(`objects/${cat.name}/${f} has no matching concept in concepts.json`);
      }
    }
  }
  return found;
}

export const importObject = (file) => import(pathToFileURL(file).href);
