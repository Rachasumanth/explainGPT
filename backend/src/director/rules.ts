// What plays when an agent fails (DS-8). It is plain and a little dry on purpose: it must always work, and the
// status strip says "rules" so nobody mistakes it for the model.
import type { BeatDirection, Line, Outline, OutlineBeat } from '../lib/direction';
import { stripHtml } from '../lib/schema';
import type { CatalogObject } from './catalog';

const EMOTION_CYCLE = ['curious', 'happy', 'focused', 'amazed'] as const;
const clip = (s: string, n: number) => stripHtml(s).slice(0, n);

/** Topic text is student input. It is only ever used as a short quoted phrase. */
function phrase(topic: string): string {
  return clip(topic, 60) || 'this topic';
}

export function templateOutline(topic: string): Outline {
  const t = phrase(topic);
  return {
    title: t.charAt(0).toUpperCase() + t.slice(1),
    summary: `A short walk through ${t}.`,
    beats: [
      { title: `Meet ${t}`, goal: `Get curious about ${t}.`, keyPoints: [`What ${t} is`, 'Why it is worth knowing'], visual: 'none' },
      { title: 'What it looks like', goal: `See ${t} up close.`, keyPoints: ['The main parts', 'What each part does'], visual: 'object', objectQuery: t },
      { title: 'How it works', goal: `Follow the steps of ${t}.`, keyPoints: ['The starting point', 'What changes along the way', 'The result'], visual: 'diagram' },
      { title: 'In the real world', goal: `Spot ${t} outside the classroom.`, keyPoints: ['Where you meet it', 'Why it matters'], visual: 'image', imageQuery: t },
      { title: 'Recap', goal: `Remember the big ideas of ${t}.`, keyPoints: ['What it is', 'How it works', 'Where you see it'], visual: 'none' },
    ],
  };
}

export interface RulesContext {
  index: number;
  total: number;
  lessonTitle: string;
  object?: CatalogObject;
}

function slideFor(beat: OutlineBeat): BeatDirection['slide'] {
  const points = beat.keyPoints.slice(0, 5);
  const base = { title: beat.title, bullets: points, diagramNodes: [], diagramEdges: [], tableHeaders: [], tableRows: [], chartData: [] };
  if (beat.visual === 'diagram' && points.length >= 2) {
    const nodes = points.map((p, i) => ({ id: `n${i + 1}`, label: clip(p, 40) }));
    const edges = nodes.slice(1).map((n, i) => ({ from: nodes[i]!.id, to: n.id }));
    return { ...base, layout: 'diagram', bullets: [], diagramNodes: nodes, diagramEdges: edges };
  }
  return { ...base, layout: 'bullets' };
}

export function rulesDirection(beat: OutlineBeat, ctx: RulesContext): BeatDirection {
  const first = ctx.index === 0;
  const last = ctx.index === ctx.total - 1;
  const lines: Line[] = [];
  const add = (l: Partial<Line> & { text: string }) =>
    lines.push({ emotion: 'neutral', gesture: 'explain', equipment: [], ...l });

  if (first) add({ text: `Hi there, I'm glad you're here. Let's explore ${phrase(ctx.lessonTitle)} together.`, emotion: 'warm_welcome', gesture: 'wave_greet', look: 'student', shot: 'two_shot' });
  else add({ text: `Next up: ${clip(beat.title, 80)}.`, emotion: 'curious', gesture: 'explain', look: 'student' });
  if (beat.goal) add({ text: clip(beat.goal, 200), emotion: 'focused', gesture: 'point_board', look: 'board' });

  const parts = ctx.object?.parts ?? [];
  beat.keyPoints.slice(0, 5).forEach((point, i) => {
    const text = /[.!?]$/.test(point) ? clip(point, 160) : `${clip(point, 160)}.`;
    const line: Partial<Line> & { text: string } = {
      text,
      emotion: EMOTION_CYCLE[i % EMOTION_CYCLE.length],
      gesture: ctx.object ? 'demonstrate' : 'point_board',
      look: ctx.object ? 'equipment' : 'board',
      highlight: i,
    };
    if (ctx.object && i === 0) line.equipment = [{ action: 'rotate' }];
    if (ctx.object && i === 1 && parts[0]) line.equipment = [{ action: 'highlight', part: parts[0].id }];
    add(line);
  });

  if (last) add({ text: 'That is the big picture. What would you like to look at next?', emotion: 'reassuring', gesture: 'reassure', look: 'student' });

  const imageQuery = beat.visual === 'image' ? (beat.imageQuery ?? beat.title) : beat.imageQuery;
  return {
    title: beat.title,
    lighting: first ? 'warm_welcome' : last ? 'cozy_evening' : ctx.object ? 'lab_cool' : 'presentation',
    slide: slideFor(beat),
    objectId: ctx.object?.id ?? null,
    image: imageQuery ? { query: clip(imageQuery, 60), caption: '' } : undefined,
    lines: lines.slice(0, 8),
  };
}
