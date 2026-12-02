import { z } from 'zod';

export const INTENTS = ['idle', 'open', 'emphasize', 'trace', 'contrast', 'question', 'expand', 'reassure', 'affirm', 'walk', 'think'];
export const FITS = ['good', 'approx', 'weak'];

// One entry per clip. `file` is the pack the clip lives in and `name` is the animation name inside it.
export const clipEntry = z.object({
  name: z.string().regex(/^[a-z0-9_]+$/),
  intent: z.enum(INTENTS),
  duration: z.number().positive(),
  strokeTime: z.number().min(0),
  loop: z.boolean(),
  source: z.string().min(5),
  license: z.string().min(3),
  file: z.string().regex(/^pack_[a-z0-9_]+\.glb$/),
  pack: z.string().regex(/^[a-z0-9_]+$/),
  category: z.string().min(2),
  description: z.string().min(2),
  keywords: z.string().min(2),
  // How close the source motion is to the description, see tools/anim/library-map.mjs.
  fit: z.enum(FITS),
  // May be picked for a lesson gesture or idle (stays on its feet, matches its description, is not locomotion).
  lesson: z.boolean(),
  upright: z.boolean(),
  armsDown: z.boolean(),
  speed: z.number().positive().optional(),
}).strict().refine((c) => c.strokeTime <= c.duration, { message: 'strokeTime is after the end of the clip' });

export const manifestSchema = z.array(clipEntry);
