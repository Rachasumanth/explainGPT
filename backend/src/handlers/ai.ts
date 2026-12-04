import { z } from 'zod';
import { identityFrom } from '../lib/auth';
import type { Deps } from '../lib/deps';
import { generateChat, generateDoubt, generateLesson } from '../lib/generate';
import { HttpError, json, logEvent, readJsonBody, type ApiEvent } from '../lib/http';
import { enforceRate, limitsFrom } from '../lib/rate-limit';
import { ChatRequestSchema, DoubtRequestSchema, LessonRequestSchema } from '../lib/schema';
import { AllProvidersFailedError } from '../providers/cascade';
import { UserKeyFailedError } from '../providers/user-failure';
import { withCascade } from './user-cascade';
import { DoubtDirectionRequestSchema } from '../director/api';
import { defaultCatalog } from '../director/catalog';
import { directDoubt } from '../director/pipeline';

// `scale` widens the budget for routes that legitimately repeat inside one action, like the beats of a lesson.
export async function guarded<T>(deps: Deps, event: ApiEvent, scope: string, work: () => Promise<T>, scale = 1): Promise<T> {
  const who = identityFrom(event, deps.env.ORIGIN_VERIFY_SECRET);
  await enforceRate(deps.counter, scope, who, limitsFrom(deps.env, who.kind, scale), deps.now());
  try {
    return await work();
  } catch (err) {
    if (err instanceof AllProvidersFailedError) {
      logEvent('ai_failed', { scope, attempts: err.fallbackFrom.length, requestId: event.requestContext.requestId });
      // The web app switches to its offline template when it sees this code.
      throw new HttpError(502, 'all_providers_failed', 'No AI provider could answer.', { fallbackFrom: err.fallbackFrom });
    }
    if (err instanceof UserKeyFailedError) {
      logEvent('ai_user_key_failed', { scope, provider: err.provider, cause: err.category, requestId: event.requestContext.requestId });
      // BY-6: the cause is one of a fixed list. The browser offers to fix the key or to use the shared service.
      throw new HttpError(502, 'user_key_failed', err.message, { cause: err.category, provider: err.provider });
    }
    throw err;
  }
}

export async function lesson(deps: Deps, event: ApiEvent) {
  return guarded(deps, event, 'lesson', async () => {
    const body = readJsonBody(event, LessonRequestSchema);
    return withCascade(deps, body.userLlm, async (cascade) => {
      const out = await generateLesson(cascade, body);
      logEvent('lesson_ok', { provider: out.meta.provider, model: out.meta.model, latencyMs: out.meta.latencyMs, fallbacks: out.meta.fallbackFrom.length });
      return json(200, out);
    });
  });
}

// The old body keeps its old answer. A body with `mode: "direction"` gets a short BeatDirection back (DS-9).
// `mode` has to choose the schema. With a plain union, a direction body that broke one of its own rules (an objectId
// over 80 characters, say) failed the first schema, passed the second with `mode` thrown away, and got a 200 in the
// old answer shape that the browser cannot read as a direction.
const LegacyDoubtSchema = DoubtRequestSchema.extend({ mode: z.undefined().optional() });
const AnyDoubtSchema = z.union([DoubtDirectionRequestSchema, LegacyDoubtSchema]);

export async function doubt(deps: Deps, event: ApiEvent) {
  return guarded(deps, event, 'doubt', async () => {
    const body = readJsonBody(event, AnyDoubtSchema);
    return withCascade(deps, body.userLlm, async (cascade) => {
      if (body.mode === 'direction') {
        const out = await directDoubt({ cascade, catalog: deps.catalog ?? defaultCatalog, media: deps.media, now: deps.now }, body);
        logEvent('doubt_direction_ok', { provider: out.meta.provider, model: out.meta.model, latencyMs: out.meta.latencyMs, fallbacks: out.meta.fallbackFrom.length });
        return json(200, out);
      }
      const out = await generateDoubt(cascade, body);
      logEvent('doubt_ok', { provider: out.meta.provider, model: out.meta.model, latencyMs: out.meta.latencyMs, fallbacks: out.meta.fallbackFrom.length });
      return json(200, out);
    });
  });
}

// Same limits as doubt (SEC-204) but its own counter scope, so chatting cannot use up the doubt budget.
export async function chat(deps: Deps, event: ApiEvent) {
  return guarded(deps, event, 'chat', async () => {
    const body = readJsonBody(event, ChatRequestSchema);
    return withCascade(deps, body.userLlm, async (cascade) => {
      const out = await generateChat(cascade, body);
      logEvent('chat_ok', { provider: out.meta.provider, model: out.meta.model, latencyMs: out.meta.latencyMs, fallbacks: out.meta.fallbackFrom.length });
      return json(200, out);
    });
  });
}
