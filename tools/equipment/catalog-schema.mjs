import { z } from 'zod';
import { CATEGORIES, EFFECTS, GRADE_BANDS } from './effects.mjs';

export const catalogEntry = z.object({
  id: z.string().regex(/^[a-z0-9_]+-[a-z0-9_-]+$|^[a-z0-9_]+$/),
  name: z.string().min(3),
  family: z.string().min(2),
  tags: z.array(z.string().min(1)).min(3),
  subjects: z.array(z.string()).min(1),
  gradeBand: z.enum(GRADE_BANDS),
  nodes: z.array(z.string().startsWith('part_')).min(1),
  effects: z.array(z.enum(EFFECTS)).min(1),
}).strict();

export const catalogSchema = z.array(catalogEntry);
export { CATEGORIES };

// ---- Catalog v2 (EC2-12). One entry per concept. The v1 exports above go away with the old catalog. ----
export const CATEGORIES_V2 = ['physics', 'chemistry', 'biology', 'animals', 'human_body', 'earth_space', 'geography', 'engineering', 'electronics', 'food', 'everyday', 'math'];
export const COMMON_ACTIONS = ['highlight', 'isolate', 'explode', 'assemble', 'rotate', 'reset', 'label'];
const partId = z.string().regex(/^part_[a-z0-9_]+$/);

export const conceptSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  name: z.string().min(2),
  aliases: z.array(z.string().min(2)),
  category: z.enum(CATEGORIES_V2),
  subjects: z.array(z.string()).min(1),
  tier: z.union([z.literal(1), z.literal(2)]),
}).strict();

export const actionEntry = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/).refine((id) => !COMMON_ACTIONS.includes(id), 'common actions are not listed per object'),
  label: z.string().min(2),
  description: z.string().min(10),
  parts: z.array(partId),
  params: z.record(z.string(), z.unknown()),
  durationSec: z.number().min(0).max(30),
  loop: z.boolean(),
  reversible: z.boolean(),
  // Parametric runtime effects from the effect registry, started with the action.
  effects: z.array(z.object({ id: z.enum(EFFECTS), part: partId.optional(), params: z.record(z.string(), z.unknown()).optional() }).strict()),
}).strict();

export const entryV2 = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  name: z.string().min(2),
  aliases: z.array(z.string().min(2)),
  description: z.string().min(30).max(320),
  category: z.enum(CATEGORIES_V2),
  subjects: z.array(z.string()).min(1),
  gradeBand: z.enum(GRADE_BANDS),
  tier: z.union([z.literal(1), z.literal(2)]),
  displayScale: z.number().positive(),
  parts: z.array(z.object({ id: partId, label: z.string().min(2), description: z.string().min(8) }).strict()).min(1),
  actions: z.array(actionEntry),
  file: z.string().regex(/^[a-z][a-z0-9_]*\.glb$/),
  bytes: z.number().int().positive(),
}).strict();

export const catalogSchemaV2 = z.array(entryV2);
export const conceptsSchema = z.array(conceptSchema);
