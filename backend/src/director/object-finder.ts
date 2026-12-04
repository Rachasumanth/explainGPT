import type { Cascade } from '../providers/cascade';
import { describeIssues } from '../lib/generate';
import { ObjectChoiceSchema, type OutlineBeat } from '../lib/direction';
import { parseModelJson } from '../lib/json-repair';
import { failureList, rethrowKeyProblem, rulesMeta, runAgent } from './agent';
import type { AgentMeta } from './api';
import type { Candidate } from './catalog';
import { buildFinderRequest } from './prompts';

export interface FinderResult {
  object?: Candidate;
  meta: AgentMeta;
}

/** DS-3, DS-4. Returns no object when the agent says none, names an id it was not shown, or fails. */
export async function runFinder(cascade: Cascade, beat: OutlineBeat, candidates: Candidate[], now: () => number, budgetMs: number): Promise<FinderResult> {
  const started = now();
  const byId = new Map(candidates.map((c) => [c.id, c]));
  try {
    const { value, meta } = await runAgent(
      cascade,
      'finder',
      buildFinderRequest(beat, candidates),
      (text) => {
        const parsed = ObjectChoiceSchema.safeParse(parseModelJson(text));
        if (!parsed.success) throw new Error(describeIssues(parsed.error));
        return parsed.data;
      },
      budgetMs,
    );
    // SEC-502: an id that was not in the candidate list is not an answer.
    return { object: value.objectId ? byId.get(value.objectId) : undefined, meta };
  } catch (err) {
    rethrowKeyProblem(err);
    return { meta: rulesMeta('finder', failureList(err), now() - started) };
  }
}
