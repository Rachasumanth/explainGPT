import type { Cascade } from '../providers/cascade';
import { describeIssues } from '../lib/generate';
import { OutlineSchema, type Outline } from '../lib/direction';
import { parseModelJsonTail } from '../lib/json-repair';
import { failureList, rethrowKeyProblem, rulesMeta, runAgent, type AgentResult } from './agent';
import { buildPlannerRequest } from './prompts';
import { templateOutline } from './rules';

function parseOutline(text: string): Outline {
  const parsed = OutlineSchema.safeParse(parseModelJsonTail(text, { lists: ['beats'] }));
  if (!parsed.success) throw new Error(describeIssues(parsed.error));
  return parsed.data;
}

/** DS-1. Falls back to a template outline when the cascade fails (DS-8). */
export async function runPlanner(cascade: Cascade, body: { topic: string; level?: string }, now: () => number, budgetMs: number): Promise<AgentResult<Outline>> {
  const started = now();
  try {
    return await runAgent(cascade, 'planner', buildPlannerRequest(body), parseOutline, budgetMs);
  } catch (err) {
    rethrowKeyProblem(err);
    return { value: templateOutline(body.topic), meta: rulesMeta('planner', failureList(err), now() - started) };
  }
}
