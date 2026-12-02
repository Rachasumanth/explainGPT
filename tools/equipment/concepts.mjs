import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { conceptsSchema } from './catalog-schema.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const conceptsFile = join(here, 'concepts.json');

export function loadConcepts() {
  const parsed = conceptsSchema.parse(JSON.parse(readFileSync(conceptsFile, 'utf8')));
  const ids = new Set();
  for (const c of parsed) {
    if (ids.has(c.id)) throw new Error(`duplicate concept ${c.id}`);
    ids.add(c.id);
  }
  return parsed;
}
