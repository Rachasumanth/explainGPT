// Test helpers for the director. Not imported by production code.
import type { Cascade, RunOptions } from '../providers/cascade';
import { AllProvidersFailedError } from '../providers/cascade';
import type { ChatRequest } from '../providers/types';
import type { MediaService } from '../lib/media';
import type { BoardImage } from '../lib/direction';
import type { Candidate, CatalogPort } from './catalog';

export const ROCKET: Candidate = {
  id: 'rocket',
  name: 'Rocket',
  description: 'A two stage launch vehicle with an engine bell, fuel tanks and a payload fairing.',
  score: 9,
  parts: [
    { id: 'part_fairing', label: 'Payload fairing' },
    { id: 'part_engine', label: 'Engine bell' },
    { id: 'part_stage_1', label: 'First stage' },
  ],
  actions: [
    { id: 'ignite', label: 'Ignite' },
    { id: 'liftoff', label: 'Lift off' },
    { id: 'separate_stage', label: 'Separate stage' },
  ],
};
export const ROCK: Candidate = { id: 'rock', name: 'Rock', description: 'A grey stone.', score: 3, parts: [{ id: 'part_face', label: 'Face' }], actions: [] };

export function fakeCatalog(items: Candidate[] = [ROCKET, ROCK]): CatalogPort {
  return {
    candidates: (q) => (q.toLowerCase().includes('rock') ? items : []),
    entry: (id) => items.find((i) => i.id === id),
  };
}

export type AgentKind = 'planner' | 'finder' | 'beat' | 'doubt';
export function kindOf(req: ChatRequest): AgentKind {
  const s = req.system;
  if (s.startsWith('You plan one-to-one')) return 'planner';
  if (s.startsWith('You choose which 3D object')) return 'finder';
  if (s.startsWith('You write and direct one beat')) return 'beat';
  return 'doubt';
}

export interface Call {
  kind: AgentKind;
  req: ChatRequest;
  options: RunOptions;
  user: any;
}

export type Responder = (call: Call, n: number) => string | Error;

// A cascade whose "provider" is a function. Text goes through the caller's parser exactly like the real one,
// so a parse error surfaces the same way (as a thrown Error the caller can see).
export function scriptedCascade(respond: Responder, onCall?: (c: Call) => void): { cascade: Cascade; calls: Call[] } {
  const calls: Call[] = [];
  const cascade: Cascade = {
    providers: () => [],
    async run(req, parse, options = {}) {
      const call: Call = { kind: kindOf(req), req, options, user: JSON.parse(req.messages[0]!.content) };
      calls.push(call);
      onCall?.(call);
      const out = respond(call, calls.length);
      if (out instanceof Error) throw out;
      const value = parse(out) as any;
      return { value, meta: { provider: 'groq', model: `m-${options.tier ?? 'default'}`, latencyMs: 5, totalMs: 5, usage: { totalTokens: 100 }, fallbackFrom: [] } };
    },
  };
  return { cascade, calls };
}

export const failing = () => new AllProvidersFailedError([{ provider: 'groq', reason: 'timeout' }]);

export function fakeMedia(image: BoardImage | null = null): { media: MediaService; queries: string[] } {
  const queries: string[] = [];
  return { queries, media: { findBoardImage: async (q) => { queries.push(q); return image; } } };
}

export const PHOTO: BoardImage = {
  url: 'https://images.unsplash.com/photo-1?w=1080', width: 3000, height: 2000, alt: 'a rocket', author: 'Ada',
  authorUrl: 'https://unsplash.com/@ada?utm_source=explaingpt&utm_medium=referral',
  sourceUrl: 'https://unsplash.com/photos/p1?utm_source=explaingpt&utm_medium=referral', provider: 'unsplash',
};

export function outlineJson(beats: unknown[]): string {
  return JSON.stringify({ title: 'How rockets fly', summary: 'Thrust and gravity.', beats });
}

export const OUTLINE_BEATS = [
  { title: 'Why up is hard', goal: 'Feel gravity.', keyPoints: ['Gravity pulls', 'Thrust pushes'], visual: 'none' },
  { title: 'The rocket', goal: 'Meet the parts.', keyPoints: ['Engine', 'Fairing', 'Stages'], visual: 'object', objectQuery: 'rocket' },
  { title: 'Action and reaction', goal: 'Newton three.', keyPoints: ['Push gas down', 'Rocket goes up'], visual: 'diagram' },
  { title: 'A real launch', goal: 'See one.', keyPoints: ['Countdown', 'Liftoff'], visual: 'image', imageQuery: 'rocket launch' },
  { title: 'Recap', goal: 'Wrap up.', keyPoints: ['Thrust beats gravity'], visual: 'none' },
];

export function directionJson(over: Record<string, unknown> = {}, lineOver: Record<string, unknown>[] = []): string {
  return JSON.stringify({
    title: 'The rocket',
    lighting: 'lab_cool',
    slide: { layout: 'bullets', title: 'Rocket parts', bullets: ['Engine', 'Fairing', 'Stages'] },
    objectId: 'rocket',
    lines: [
      { text: 'Okay, look at this. What do you think pushes it up?', emotion: 'curious', gesture: 'point_equipment', look: 'equipment', shot: 'object_closeup', equipment: [{ action: 'rotate' }], ...lineOver[0] },
      { text: 'The engine bell. Hot gas shoots out the bottom, and the rocket goes the other way.', emotion: 'amazed', gesture: 'demonstrate', equipment: [{ action: 'ignite', part: 'engine' }], highlight: 0, ...lineOver[1] },
      { text: 'Pretty neat, right?', emotion: 'happy', gesture: 'explain', look: 'student', ...lineOver[2] },
    ],
    ...over,
  });
}
