import { z } from 'zod';

export const INTENTS = ['idle', 'open', 'emphasize', 'trace', 'contrast', 'question', 'expand', 'reassure', 'affirm', 'walk', 'think'];

export const clipEntry = z.object({
  name: z.string().regex(/^[a-z0-9_]+$/),
  intent: z.enum(INTENTS),
  duration: z.number().positive(),
  strokeTime: z.number().min(0),
  loop: z.boolean(),
  source: z.string().min(5),
  license: z.string().min(3),
  file: z.string().regex(/^body_[a-z0-9_]+\.glb$/),
  speed: z.number().positive().optional(),
}).strict().refine((c) => c.strokeTime <= c.duration, { message: 'strokeTime is after the end of the clip' });

export const manifestSchema = z.array(clipEntry);
