import { z } from 'zod';
import { buildCatalogIndex, type Candidate, type CatalogSearchIndex } from '../../../../backend/src/lib/catalog-search';
import { EFFECT_IDS } from '../../lib/schema';
import type { CatalogEntry, EffectId, ObjectAction, ObjectPart } from '../api';

// Loose on purpose: a damaged entry should be skipped, not stop the whole catalog from loading.
const effectId = z.enum(EFFECT_IDS);
const part = z.object({ id: z.string(), label: z.string(), description: z.string().default('') });
const action = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string().default(''),
  parts: z.array(z.string()).default([]),
  params: z.record(z.string(), z.unknown()).default({}),
  durationSec: z.number().default(1),
  loop: z.boolean().default(false),
  reversible: z.boolean().default(false),
  effects: z.array(z.object({ id: effectId, part: z.string().optional(), params: z.record(z.string(), z.unknown()).optional() })).default([]),
});

const v2 = z.object({
  id: z.string().min(1),
  name: z.string(),
  aliases: z.array(z.string()).default([]),
  description: z.string().default(''),
  category: z.string().default(''),
  subjects: z.array(z.string()).default([]),
  gradeBand: z.string().default(''),
  tier: z.union([z.literal(1), z.literal(2)]).default(2),
  displayScale: z.number().positive().optional(),
  parts: z.array(part),
  actions: z.array(action).default([]),
  file: z.string().optional(),
  bytes: z.number().optional(),
});

const v1 = z.object({
  id: z.string().min(1),
  name: z.string(),
  family: z.string(),
  tags: z.array(z.string()),
  subjects: z.array(z.string()),
  gradeBand: z.string(),
  nodes: z.array(z.string()),
  effects: z.array(effectId.or(z.string()) as z.ZodType<EffectId>),
});

const humanize = (node: string) => node.replace(/^part_/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Turns a raw catalog row (v2, or a v1 row from the old variant catalog) into one shape. Returns null for a row that is neither. */
export function normalizeEntry(raw: unknown): CatalogEntry | null {
  const a = v2.safeParse(raw);
  if (a.success) {
    const e = a.data;
    const effects = new Set<EffectId>(['highlight_outline', 'label_pop']);
    if (e.parts.length >= 3) effects.add('explode_parts');
    for (const act of e.actions) for (const f of act.effects) effects.add(f.id);
    return {
      id: e.id, name: e.name, aliases: e.aliases, description: e.description, category: e.category, tier: e.tier,
      displayScale: e.displayScale, parts: e.parts as ObjectPart[], actions: e.actions as ObjectAction[], file: e.file, bytes: e.bytes,
      // Derived for readers written against v1.
      family: e.id, tags: e.aliases, subjects: e.subjects, gradeBand: e.gradeBand, nodes: e.parts.map((p) => p.id), effects: [...effects],
    };
  }
  const b = v1.safeParse(raw);
  if (!b.success) return null;
  const e = b.data;
  return {
    ...e, aliases: e.tags, description: '', parts: e.nodes.map((n) => ({ id: n, label: humanize(n), description: '' })), actions: [],
  };
}

export function normalizeCatalog(rows: unknown): CatalogEntry[] {
  if (!Array.isArray(rows)) return [];
  const out: CatalogEntry[] = [];
  for (const r of rows) {
    const e = normalizeEntry(r);
    if (e) out.push(e);
  }
  return out;
}

/** The shared head noun search (EC2-13) over normalized entries. The old fuzzy index is only kept for the viewer's filter box. */
export function createCatalogSearch(entries: readonly CatalogEntry[]): CatalogSearchIndex<CatalogEntry> {
  return buildCatalogIndex(entries);
}

export type { Candidate };
