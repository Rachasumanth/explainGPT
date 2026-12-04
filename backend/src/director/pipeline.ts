// The three director routes as plain functions. Calls per request are bounded by construction (SEC-503):
// outline = 1 planner call, beat = at most 1 finder + 1 director + 1 retry, doubt = 1 call. Each agent gets
// at most 8 s, and nothing starts when less than a second and a half of the 26 s budget is left.
import type { Cascade } from '../providers/cascade';
import type { BoardImage, BeatDirection } from '../lib/direction';
import { logEvent } from '../lib/http';
import { parseModelJsonTail } from '../lib/json-repair';
import type { MediaService } from '../lib/media';
import { buildMeta, failureList, rethrowKeyProblem, rulesMeta, runAgent, skippedMeta } from './agent';
import type { AgentMeta, BeatRequest, BeatResponse, DoubtDirectionRequest, DirectorMeta, OutlineRequest, DoubtDirection } from './api';
import { runBeatDirector, type BeatAttempt } from './beat-director';
import { MAX_CANDIDATES, type CatalogObject, type CatalogPort } from './catalog';
import type { Outline } from '../lib/direction';
import { runFinder } from './object-finder';
import { runPlanner } from './planner';
import { buildDoubtDirectionRequest } from './prompts';
import { rulesDirection } from './rules';
import { needsRetry, validateDirection, validateDoubtDirection } from './validate';

export const TOTAL_BUDGET_MS = 26_000;
// Below this there is no point starting another model call.
const MIN_CALL_MS = 1500;
// A photo is a nice extra. The beat does not wait long for one that the first beat or a slow search cannot deliver.
const IMAGE_BUDGET_MS = 3500;

export interface DirectorDeps {
  cascade: Cascade;
  catalog: CatalogPort;
  media: MediaService;
  now: () => number;
}

export async function planOutline(deps: DirectorDeps, body: OutlineRequest): Promise<{ outline: Outline; meta: DirectorMeta }> {
  const started = deps.now();
  const { value, meta } = await runPlanner(deps.cascade, body, deps.now, TOTAL_BUDGET_MS - 500);
  return { outline: value, meta: buildMeta([meta], meta, deps.now() - started) };
}

function withTimeout<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), Math.max(1, ms));
    work.then(resolve, () => resolve(fallback)).finally(() => clearTimeout(timer));
  });
}

const ratio = (a: BeatAttempt) => (a.stats.cues ? a.stats.dropped / a.stats.cues : 0);

export async function directBeat(deps: DirectorDeps, req: BeatRequest): Promise<BeatResponse> {
  const started = deps.now();
  const deadline = started + TOTAL_BUDGET_MS;
  const left = () => deadline - deps.now();
  const callBudget = () => left() - 1000;
  const beat = req.outline.beats[req.index]!;
  const agents: AgentMeta[] = [];

  // An image beat asks for its photo right away, so the search runs while the agents think.
  const outlineImageQuery = beat.visual === 'image' ? (beat.imageQuery ?? beat.title) : undefined;
  const earlyImage = outlineImageQuery ? withTimeout(deps.media.findBoardImage(outlineImageQuery), IMAGE_BUDGET_MS, null) : undefined;

  // DS-3, DS-4: a beat shows an object only when the finder picked one from real candidates.
  let object: CatalogObject | undefined;
  let objectMissing = false;
  if (beat.visual === 'object') {
    const candidates = deps.catalog.candidates(beat.objectQuery ?? beat.title).slice(0, MAX_CANDIDATES);
    if (!candidates.length) {
      agents.push(skippedMeta('finder'));
      objectMissing = true;
    } else if (candidates[0]!.exact) {
      // The query names this object (name, alias or a typo of one), so the model does not get to swap it for a look-alike.
      agents.push({ agent: 'finder', source: 'rules', provider: 'rules', model: 'name match', latencyMs: 0, fallbackFrom: [] });
      object = candidates[0];
    } else if (callBudget() < MIN_CALL_MS) {
      agents.push(rulesMeta('finder', [{ provider: 'agent', reason: 'out of time' }], 0));
      objectMissing = true;
    } else {
      const found = await runFinder(deps.cascade, beat, candidates, deps.now, callBudget());
      agents.push(found.meta);
      object = found.object;
      objectMissing = !object;
    }
  }

  // DS-5, DS-6: one director call, and one retry when validation removed more than half of the cues.
  const input = { topic: req.topic, level: req.level, outline: req.outline, index: req.index, object, objectMissing };
  const ctx = { object, outlineBeat: beat, position: { index: req.index, total: req.outline.beats.length } };
  let chosen: BeatAttempt | undefined;
  const directorStart = deps.now();
  if (callBudget() >= MIN_CALL_MS) {
    try {
      const first = await runBeatDirector(deps.cascade, input, callBudget());
      agents.push(first.meta);
      chosen = first;
      if (needsRetry(first.stats) && callBudget() >= 3000) {
        logEvent('beat_retry', { dropped: first.stats.dropped, cues: first.stats.cues });
        const retryStart = deps.now();
        try {
          const second = await runBeatDirector(deps.cascade, { ...input, problems: first.stats.problems }, callBudget());
          agents.push(second.meta);
          if (ratio(second) < ratio(first)) chosen = second;
        } catch (err) {
          // The first answer is still usable, with its bad cues already dropped. The failed call stays visible in the meta.
          agents.push({ agent: 'beat', source: 'skipped', provider: 'none', model: 'retry failed', latencyMs: deps.now() - retryStart, fallbackFrom: failureList(err) });
        }
      }
    } catch (err) {
      rethrowKeyProblem(err);
      agents.push(rulesMeta('beat', failureList(err), deps.now() - directorStart));
    }
  } else {
    agents.push(rulesMeta('beat', [{ provider: 'agent', reason: 'out of time' }], 0));
  }

  let direction: BeatDirection;
  let main: AgentMeta;
  if (chosen) {
    direction = chosen.direction;
    main = chosen.meta;
  } else {
    // DS-8: the rule based direction goes through the same validator as a model's.
    direction = validateDirection(rulesDirection(beat, { index: req.index, total: req.outline.beats.length, lessonTitle: req.outline.title, object }), ctx).value;
    main = agents[agents.length - 1]!;
  }

  // DS-7: the photo is resolved here, so the browser only ever sees a validated BoardImage.
  const imageQuery = direction.image?.query ?? outlineImageQuery;
  let image: BoardImage | null = null;
  if (imageQuery) {
    const pending = imageQuery === outlineImageQuery && earlyImage ? earlyImage : withTimeout(deps.media.findBoardImage(imageQuery), Math.min(IMAGE_BUDGET_MS, left() - 500), null);
    image = await pending;
  }
  if (image && direction.slide.layout === 'bullets') direction = { ...direction, slide: { ...direction.slide, layout: 'image' } };
  // The board cannot draw an image slide without an image.
  if (!image && direction.slide.layout === 'image') direction = { ...direction, slide: { ...direction.slide, layout: 'bullets' } };
  if (!image && direction.image) direction = { ...direction, image: undefined };

  return { index: req.index, direction, image, meta: buildMeta(agents, main, deps.now() - started) };
}

export async function directDoubt(deps: DirectorDeps, req: DoubtDirectionRequest): Promise<{ direction: DoubtDirection; meta: DirectorMeta }> {
  const started = deps.now();
  // The browser names the object, the catalog says what it is (SEC-502, SEM-102).
  const object = req.objectId ? deps.catalog.entry(req.objectId) : undefined;
  const { value, meta } = await runAgent(
    deps.cascade,
    'doubt',
    buildDoubtDirectionRequest(req, object),
    (text) => validateDoubtDirection(parseModelJsonTail(text, { lists: ['lines'] }), { object }),
    TOTAL_BUDGET_MS - 500,
  );
  return { direction: value.value, meta: buildMeta([meta], meta, deps.now() - started) };
}
