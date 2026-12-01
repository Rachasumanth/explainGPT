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
