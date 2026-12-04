// Wire shapes for threads and prefs. Zod only, because web/ parses the same schemas (see schema.ts).
import { z } from 'zod';

export const THREAD_TITLE_MAX = 100;
export const THREAD_LIST_MAX = 50;
// Per user, guests included (AC-13). Past this a new thread is refused until the user deletes an old one.
export const MAX_THREADS = 200;

export const ThreadSummarySchema = z.object({
  sessionId: z.string(),
  title: z.string().max(THREAD_TITLE_MAX),
  messageCount: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

export const ThreadListSchema = z.object({
  threads: z.array(ThreadSummarySchema).max(THREAD_LIST_MAX),
  // Opaque. Present when there may be more.
  next: z.string().max(300).optional(),
});

export const ListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(THREAD_LIST_MAX).default(THREAD_LIST_MAX),
  cursor: z.string().min(1).max(300).optional(),
});

// The settings that follow a signed-in user to another device (AC-11). Ranges match web/src/ui/prefs.ts, and a test
// there checks that every value the app can produce passes. Unknown keys are dropped, not stored.
export const PrefsBodySchema = z.object({
  captions: z.boolean(),
  rate: z.number().min(0.7).max(1.3),
  voice: z.enum(['local', 'browser']),
  policy: z.enum(['auto', 'fast', 'best']),
  layout: z.object({
    side: z.enum(['right', 'left']),
    stageHidden: z.boolean(),
    chatPct: z.number().min(0.28).max(0.6),
  }),
});

export const PrefsResponseSchema = z.object({ prefs: PrefsBodySchema, updatedAt: z.number().int().nonnegative() });

export const PurgeResponseSchema = z.object({ deleted: z.number().int().nonnegative(), done: z.boolean() });

export type ThreadSummary = z.output<typeof ThreadSummarySchema>;
export type ThreadList = z.output<typeof ThreadListSchema>;
export type PrefsBody = z.output<typeof PrefsBodySchema>;
