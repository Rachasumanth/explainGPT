import { z } from 'zod';

const narration = z.object({
  text: z.string().min(3),
  // A scene recording sets marks ("ignite", "ask"). The line starts at the mark plus the offset.
  mark: z.string().optional(),
  offset: z.number().default(0),
}).strict();

const step = z.object({ do: z.string() }).passthrough();

const scene = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  kind: z.enum(['card', 'app', 'viewer']),
  card: z.string().optional(),
  minSec: z.number().positive().optional(),
  tailSec: z.number().min(0).optional(),
  query: z.string().default(''),
  path: z.string().default('/'),
  app: z.enum(['classroom', 'viewer']).default('classroom'),
  narration: z.array(narration).default([]),
  steps: z.array(step).default([]),
}).strict().superRefine((s, ctx) => {
  if (s.kind === 'card' && !s.card) ctx.addIssue({ code: 'custom', message: 'a card scene needs "card"' });
  if (s.kind !== 'card' && s.steps.length === 0) ctx.addIssue({ code: 'custom', message: 'a recorded scene needs steps' });
});

export const scriptSchema = z.object({
  fps: z.literal(30),
  width: z.literal(1920),
  height: z.literal(1080),
  crossfadeSec: z.number().min(0).max(1.5),
  // The poster is a frame of a scene, found by the mark the recording set, so it follows the footage when the timing changes.
  poster: z.object({ scene: z.string(), mark: z.string().optional(), offset: z.number().default(0) }),
  scenes: z.array(scene).min(1),
}).strict().superRefine((s, ctx) => {
  const ids = s.scenes.map((x) => x.id);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: 'scene ids must be unique' });
});

export function wordCount(script) {
  return script.scenes.flatMap((s) => s.narration).reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0);
}
