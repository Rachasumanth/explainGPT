import type { CatalogEntry } from '../scene/api';
import { normalizeCatalog } from '../scene/equipment/entries';

// Looser than the generator's strict schema on purpose: the viewer has to show a broken entry, not refuse to start.
// The v2 file sits next to the old variant catalog until that is removed. The first file wins on a repeated id.
const FILES = ['catalog.v2.json', 'catalog.json'];

export async function loadCatalog(modelsUrl: string): Promise<CatalogEntry[]> {
  const lists = await Promise.all(FILES.map(async (file) => {
    const res = await fetch(`${modelsUrl}/equipment/${file}`);
    if (!res.ok) return { file, rows: [] as CatalogEntry[], status: res.status };
    try { return { file, rows: normalizeCatalog(await res.json()), status: 200 }; } catch { return { file, rows: [] as CatalogEntry[], status: 0 }; }
  }));
  if (lists.every((l) => !l.rows.length)) throw new Error(`no catalog found (${lists.map((l) => `${l.file}: ${l.status}`).join(', ')})`);
  const seen = new Set<string>();
  return lists.flatMap((l) => l.rows).filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
}
