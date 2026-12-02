import { BeatSchema, LessonSchema, stripHtml, type Beat, type Lesson } from '../lib/schema';
import { TEMPLATE_TOPICS, type TemplateBeat, type TemplateTopic } from './template-data';

export const OFFLINE_LABEL = 'offline template';

function toBeat(b: TemplateBeat): unknown {
  const s = b.slide;
  const facing = b.obj && b.zone.startsWith('table') ? 'equipment' : b.zone.startsWith('board') ? 'board' : 'student';
  return {
    title: b.title,
    narration: b.say,
    slide: {
      layout: s.layout ?? 'bullets',
      title: s.title,
      subtitle: s.subtitle,
      bullets: s.bullets ?? [],
      formula: s.formula,
      diagramNodes: (s.nodes ?? []).map((n) => ({ id: n, label: n })),
      diagramEdges: (s.edges ?? []).map(([from, to, label]) => ({ from, to, label })),
      leftColumn: s.left && { heading: s.left.heading, items: s.left.items },
      rightColumn: s.right && { heading: s.right.heading, items: s.right.items },
      tableHeaders: s.headers ?? [],
      tableRows: s.rows ?? [],
      chartType: s.chart ? 'bar' : undefined,
      chartData: (s.chart ?? []).map(([label, value]) => ({ label, value })),
      highlightIndex: s.highlight,
    },
    teacher: { emotion: b.emotion, gesture: b.gesture, zone: b.zone, facing, pointTarget: b.point, intensity: 0.6 },
    // The lesson schema has no field for a catalog id or a v2 action, so `query` carries the id and an `effect` action carries
    // the action id in `params.id`. `planFromBeat` reads them back.
    equipment: b.obj
      ? { query: b.obj, actions: [{ action: 'show' }, ...(b.act ? [{ action: 'effect', params: { id: b.act } }] : [])] }
      : undefined,
  };
}

function build(topic: TemplateTopic): Lesson {
  return LessonSchema.parse({ title: topic.title, summary: topic.summary, beats: topic.beats.map(toBeat) });
}

const cache = new Map<string, Lesson>();

export function templateById(id: string): Lesson | undefined {
  const topic = TEMPLATE_TOPICS.find((t) => t.id === id);
  if (!topic) return undefined;
  let lesson = cache.get(id);
  if (!lesson) {
    lesson = build(topic);
    cache.set(id, lesson);
  }
  return lesson;
}

export const TEMPLATE_TITLES: readonly string[] = TEMPLATE_TOPICS.map((t) => t.title);

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9= ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    // "forces" and "force" should match, "gas" must not become "ga".
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

export function scoreTopic(topic: TemplateTopic, text: string): number {
  const words = tokens(text);
  const joined = ` ${words.join(' ')} `;
  let score = 0;
  for (const kw of topic.keywords) {
    const k = tokens(kw);
    if (k.length === 0) continue;
    if (k.length > 1) {
      // A phrase hit says much more than one common word.
      if (joined.includes(` ${k.join(' ')} `)) score += 3 * k.length;
    } else if (words.includes(k[0]!)) {
      score += 2;
    }
  }
  return score;
}

export interface TemplateMatch {
  lesson: Lesson;
  /** False when nothing matched and the generic "I am offline" lesson is returned. */
  matched: boolean;
}

export function matchTemplate(topic: string): TemplateMatch {
  let best: TemplateTopic | undefined;
  let bestScore = 0;
  for (const t of TEMPLATE_TOPICS) {
    const s = scoreTopic(t, topic);
    if (s > bestScore) {
      best = t;
      bestScore = s;
    }
  }
  if (best) return { lesson: templateById(best.id)!, matched: true };
  return { lesson: genericLesson(topic), matched: false };
}

function listToSpeech(items: readonly string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function shortTopic(topic: string): string {
  const t = stripHtml(topic).replace(/[*_`#>~]+/g, '').slice(0, 60).trim();
  return t || 'that';
}

/** For a topic with no template. Says so honestly instead of pretending to teach it. */
export function genericLesson(topic: string): Lesson {
  const t = shortTopic(topic);
  const names = TEMPLATE_TITLES.map((n) => n.toLowerCase());
  return LessonSchema.parse({
    title: `${t} (offline)`,
    summary: 'The AI service is not reachable and there is no built-in lesson for this topic.',
    beats: [
      {
        title: 'I cannot reach the AI service',
        narration: `You asked about ${t}. Right now I cannot reach my AI helpers, so I cannot build a full lesson on it. I do have a few built-in lessons that work offline.`,
        slide: { layout: 'bullets', title: 'Offline', subtitle: 'No AI answer available', bullets: ['The AI service did not respond', `No built-in lesson for "${t}"`] },
        teacher: { emotion: 'empathetic', gesture: 'reassure', zone: 'home', facing: 'student', intensity: 0.5 },
      },
      {
        title: 'What I can teach offline',
        narration: `Here is what I can teach without the AI service: ${listToSpeech(names.slice(0, 6))}, and more. Type one of those and I will start straight away.`,
        slide: { layout: 'bullets', title: 'Built-in lessons', bullets: TEMPLATE_TITLES.slice(0, 8) },
        teacher: { emotion: 'happy', gesture: 'point_board', zone: 'board_center', facing: 'board', intensity: 0.5 },
      },
      {
        title: 'More topics',
        narration: `The rest are ${listToSpeech(names.slice(6))}. Each one takes a few minutes, and you can interrupt me with a question at any point.`,
        slide: { layout: 'bullets', title: 'Built-in lessons', bullets: TEMPLATE_TITLES.slice(8) },
        teacher: { emotion: 'enthusiastic', gesture: 'explain', zone: 'board_center', facing: 'board', intensity: 0.5 },
      },
      {
        title: 'Try again later',
        narration: `If you would rather learn about ${t}, wait a moment and ask again. The AI service may be busy, and it often recovers quickly.`,
        slide: { layout: 'bullets', title: 'Try again', bullets: ['Wait a moment', 'Ask again', 'Or pick a built-in lesson'] },
        teacher: { emotion: 'reassuring', gesture: 'reassure', zone: 'home', facing: 'student', intensity: 0.5 },
      },
    ],
  });
}

/** Spoken and shown at once while the real plan loads, so the first beat is on screen well within 3 seconds. */
export function openerBeat(topic: string): Beat {
  const t = shortTopic(topic);
  // A full question dropped into "look at ..." reads badly aloud, so only short topic names are spoken back.
  const named = t.split(/\s+/).length <= 4 && !t.includes('?');
  return BeatSchema.parse({
    id: 'opener',
    title: 'Getting ready',
    narration: named
      ? `Good choice. Let us look at ${t} together. Give me a moment while I set up the board.`
      : 'Good question. Give me a moment while I set up the board for it.',
    slide: { layout: 'bullets', title: t, subtitle: 'Setting up your lesson', bullets: [] },
    teacher: { emotion: 'warm_welcome', gesture: 'open_welcome', zone: 'home', facing: 'student', intensity: 0.6 },
  });
}
