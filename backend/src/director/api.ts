// Request and response shapes of the director routes. Like lib/schema.ts this imports only zod and the
// shared contract, so web/ can parse the same responses.
import { z } from 'zod';
import { BeatDirectionSchema, BoardImageSchema, LineSchema, OutlineSchema } from '../lib/direction';
import { LESSON_MAX_BEATS, LessonRequestSchema, DoubtRequestSchema, ResponseMetaSchema, SlideSchema } from '../lib/schema';

export const AGENT_NAMES = ['planner', 'finder', 'beat', 'doubt'] as const;
export type AgentName = (typeof AGENT_NAMES)[number];

export const AgentMetaSchema = z.object({
  agent: z.enum(AGENT_NAMES),
  // `rules` means the agent failed and the rule based fallback answered. `skipped` means there was nothing to decide.
  source: z.enum(['model', 'rules', 'skipped']),
  provider: z.string(),
  model: z.string(),
  latencyMs: z.number().int().nonnegative(),
  tokens: z.number().int().nonnegative().optional(),
  fallbackFrom: z.array(z.object({ provider: z.string(), reason: z.string() })),
  byok: z.boolean().optional(),
});
export type AgentMeta = z.output<typeof AgentMetaSchema>;

// The same fields the old routes return, so the status strip keeps working, plus the per-agent breakdown (DS-10).
// provider, model and latencyMs describe the agent that wrote the words, usage adds up all agents.
export const DirectorMetaSchema = ResponseMetaSchema.extend({
  agents: z.array(AgentMetaSchema),
  usedRules: z.boolean(),
});
export type DirectorMeta = z.output<typeof DirectorMetaSchema>;

export const OutlineRequestSchema = LessonRequestSchema;
export const OutlineResponseSchema = z.object({ outline: OutlineSchema, meta: DirectorMetaSchema });

export const BeatRequestSchema = z
  .object({
    topic: LessonRequestSchema.shape.topic,
    level: LessonRequestSchema.shape.level,
    outline: OutlineSchema,
    index: z.number().int().min(0).max(LESSON_MAX_BEATS - 1),
    userLlm: LessonRequestSchema.shape.userLlm,
  })
  .refine((r) => r.index < r.outline.beats.length, { message: 'index is outside the outline', path: ['index'] });

export const BeatResponseSchema = z.object({
  index: z.number().int().min(0),
  direction: BeatDirectionSchema,
  // Resolved from direction.image.query, or from the outline's image query for an image beat (DS-7).
  image: BoardImageSchema.nullable(),
  meta: DirectorMetaSchema,
});

// A doubt answer plays inside the beat that is already on screen, so it carries no lighting and the slide is optional.
export const DoubtDirectionSchema = z.object({
  slide: z.preprocess((v) => (v === null ? undefined : v), SlideSchema.optional().catch(undefined)),
  objectId: BeatDirectionSchema.shape.objectId,
  lines: z.preprocess((v) => (Array.isArray(v) ? v.slice(0, 3) : v), z.array(LineSchema).min(1).max(3)),
});
export type DoubtDirection = z.output<typeof DoubtDirectionSchema>;

// Added to the existing /api/doubt body. Without `mode` the route answers as before.
export const DoubtDirectionRequestSchema = DoubtRequestSchema.extend({
  mode: z.literal('direction'),
  // The object on the table, if any. Its parts and actions come from the catalog, not from the browser.
  objectId: z.string().trim().max(80).optional(),
});
export const DoubtDirectionResponseSchema = z.object({ direction: DoubtDirectionSchema, meta: DirectorMetaSchema });

export type OutlineRequest = z.output<typeof OutlineRequestSchema>;
export type BeatRequest = z.output<typeof BeatRequestSchema>;
export type BeatResponse = z.output<typeof BeatResponseSchema>;
export type DoubtDirectionRequest = z.output<typeof DoubtDirectionRequestSchema>;
