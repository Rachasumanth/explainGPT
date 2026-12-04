import type { Deps } from '../lib/deps';
import { json, logEvent, readJsonBody, type ApiEvent } from '../lib/http';
import { BeatRequestSchema, OutlineRequestSchema } from '../director/api';
import { defaultCatalog } from '../director/catalog';
import { directBeat, planOutline } from '../director/pipeline';
import type { Cascade } from '../providers/cascade';
import { guarded } from './ai';
import { withCascade } from './user-cascade';

// A lesson has at most 8 beats, so the beat route may be called 8 times for each outline the caller was allowed to start.
// Together with the 8 s agent budgets this keeps one lesson at 1 planner + 8 finders + 8 directors + 8 retries (SEC-503).
export const BEATS_PER_LESSON = 8;

function directorDeps(deps: Deps, cascade: Cascade) {
  return { cascade, catalog: deps.catalog ?? defaultCatalog, media: deps.media, now: deps.now };
}

// The outline starts a lesson, so this is the one place a lesson is counted against the 'lesson' budget.
export async function outline(deps: Deps, event: ApiEvent) {
  return guarded(deps, event, 'lesson', async () => {
    const body = readJsonBody(event, OutlineRequestSchema);
    return withCascade(deps, body.userLlm, async (cascade) => {
      const out = await planOutline(directorDeps(deps, cascade), body);
      logEvent('outline_ok', { provider: out.meta.provider, model: out.meta.model, latencyMs: out.meta.latencyMs, beats: out.outline.beats.length, rules: out.meta.usedRules });
      return json(200, out);
    });
  });
}

export async function beat(deps: Deps, event: ApiEvent) {
  return guarded(deps, event, 'beat', async () => {
    const body = readJsonBody(event, BeatRequestSchema);
    return withCascade(deps, body.userLlm, async (cascade) => {
      const out = await directBeat(directorDeps(deps, cascade), body);
      logEvent('beat_ok', { index: out.index, provider: out.meta.provider, model: out.meta.model, latencyMs: out.meta.totalMs, agents: out.meta.agents.length, rules: out.meta.usedRules, image: out.image?.provider ?? 'none' });
      return json(200, out);
    });
  }, BEATS_PER_LESSON);
}
