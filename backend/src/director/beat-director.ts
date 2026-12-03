import type { Cascade } from '../providers/cascade';
import { parseModelJsonTail } from '../lib/json-repair';
import type { BeatDirection } from '../lib/direction';
import { runAgent } from './agent';
import type { AgentMeta } from './api';
import { buildBeatRequest, type BeatPromptInput } from './prompts';
import { validateDirection, type ValidationStats } from './validate';

export interface BeatAttempt {
  direction: BeatDirection;
  stats: ValidationStats;
  meta: AgentMeta;
}

/**
 * One model call for one beat. A direction that cannot be validated at all throws, which makes the cascade
 * send the error back to the same provider once (REQ-10). Dropped cues do not throw, the caller counts them (DS-6).
 */
export async function runBeatDirector(cascade: Cascade, input: BeatPromptInput, budgetMs: number): Promise<BeatAttempt> {
  const ctx = { object: input.object, outlineBeat: input.outline.beats[input.index], position: { index: input.index, total: input.outline.beats.length } };
  const { value, meta } = await runAgent(cascade, 'beat', buildBeatRequest(input), (text) => validateDirection(parseModelJsonTail(text, { lists: ['lines'] }), ctx), budgetMs);
  return { direction: value.value, stats: value.stats, meta };
}
