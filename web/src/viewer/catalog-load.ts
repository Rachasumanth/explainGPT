import { z } from 'zod';
import type { CatalogEntry } from '../scene/api';

// Looser than the generator's strict schema on purpose: the viewer has to show a broken entry, not refuse to start.
const entry = z.object({
  id: z.string().min(1),
  name: z.string(),
  family: z.string(),
  tags: z.array(z.string()),
  subjects: z.array(z.string()),
  gradeBand: z.string(),
  nodes: z.array(z.string()),
  effects: z.array(z.string()),
});

export async function loadCatalog(modelsUrl: string): Promise<CatalogEntry[]> {
  const res = await fetch(`${modelsUrl}/equipment/catalog.json`);
  if (!res.ok) throw new Error(`catalog.json: HTTP ${res.status}`);
  return z.array(entry).parse(await res.json()) as CatalogEntry[];
}
