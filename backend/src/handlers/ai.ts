import { identityFrom } from '../lib/auth';
import type { Deps } from '../lib/deps';
import { generateDoubt, generateLesson } from '../lib/generate';
import { HttpError, json, logEvent, readJsonBody, type ApiEvent } from '../lib/http';
import { enforceRate, limitsFrom } from '../lib/rate-limit';
import { DoubtRequestSchema, LessonRequestSchema } from '../lib/schema';
import { AllProvidersFailedError } from '../providers/cascade';

async function guarded<T>(deps: Deps, event: ApiEvent, scope: string, work: () => Promise<T>): Promise<T> {
  const who = identityFrom(event);
  await enforceRate(deps.counter, scope, who, limitsFrom(deps.env, who.kind), deps.now());
  try {
    return await work();
  } catch (err) {
    if (err instanceof AllProvidersFailedError) {
      logEvent('ai_failed', { scope, attempts: err.fallbackFrom.length });
      // The web app switches to its offline template when it sees this code.
      throw new HttpError(502, 'all_providers_failed', 'No AI provider could answer.', { fallbackFrom: err.fallbackFrom });
    }
    throw err;
  }
}

export async function lesson(deps: Deps, event: ApiEvent) {
  return guarded(deps, event, 'lesson', async () => {
    const body = readJsonBody(event, LessonRequestSchema);
    const out = await generateLesson(await deps.cascade(), body);
    logEvent('lesson_ok', { provider: out.meta.provider, model: out.meta.model, latencyMs: out.meta.latencyMs, fallbacks: out.meta.fallbackFrom.length });
    return json(200, out);
  });
}

export async function doubt(deps: Deps, event: ApiEvent) {
  return guarded(deps, event, 'doubt', async () => {
    const body = readJsonBody(event, DoubtRequestSchema);
    const out = await generateDoubt(await deps.cascade(), body);
    logEvent('doubt_ok', { provider: out.meta.provider, model: out.meta.model, latencyMs: out.meta.latencyMs, fallbacks: out.meta.fallbackFrom.length });
    return json(200, out);
  });
}
