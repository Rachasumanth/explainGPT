// What the lesson director plays. A directed beat comes from the backend as a BeatDirection. Built-in lessons
// (showcase and offline templates) and failed agent calls are turned into the same shape here, so one
// performer plays everything.
import type { Beat, DoubtAnswer, Slide } from '../lib/schema';
import type { BeatDirection, BoardImage, EquipmentCue, Line, OutlineBeat } from '../lib/direction';
import type { DoubtDirection } from '../ai/direction-api';

export interface PlannedBeat {
  direction: BeatDirection;
  /** Photo the backend found for `direction.image`. Already host checked. */
  image?: BoardImage;
  /** Speaking rate of a built-in beat. Directed beats leave it out and the student's setting applies. */
  speakingRate?: number;
  /** An answer to a doubt: the table, the lighting and (when `keepSlide`) the board stay as the beat left them. */
  answer?: { keepSlide: boolean };
}

/** Spoken once if the first beat is still being directed when the opener ends (DS-16). */
export const FILLER_LINES: readonly string[] = [
  'One moment, I am putting the pictures together.',
  'Almost there. Give me a second to get this ready.',
];

/**
 * The canned opener as a plan, one line per sentence. The director drops the closing "give me a moment" sentence when the
 * first beat is already in, so a quick backend does not wait behind a sentence that no longer fits.
 */
export function openerPlan(beat: Beat): PlannedBeat {
  const plan = planFromBeat(beat);
  const first = plan.direction.lines[0]!;
  const sentences = beat.narration.match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()) ?? [beat.narration];
  const lines = sentences.map((text) => ({ ...first, text, zone: 'home' as const, look: 'student' as const }));
  return { direction: { ...plan.direction, lighting: 'warm_welcome', lines } };
}

/** Sentences of the opener that are always spoken. The ones after them only fill the wait for beat 1, so a quick backend starts the lesson sooner. */
export const OPENER_CORE_LINES = 1;

const MAX_NARRATION = 1200;

const TEACHER_INTENSITY = 0.6;

/** The beat record the lesson state machine, the chat transcript and saved sessions work with. */
export function beatFromDirection(d: BeatDirection, id: string): Beat {
  const first = d.lines[0]!;
  const narration = d.lines.map((l) => l.text).join(' ').slice(0, MAX_NARRATION);
  return {
    id,
    title: d.title,
    narration,
    slide: d.slide,
    teacher: {
      emotion: first.emotion,
      gesture: first.gesture,
      zone: first.zone ?? 'home',
      facing: first.look ?? 'student',
      intensity: TEACHER_INTENSITY,
    },
  };
}

const sentence = (s: string) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
};

/** Stands in for a beat whose direction has not arrived. It is shown on the beat list but never spoken. */
export function placeholderBeat(ob: OutlineBeat, id: string): Beat {
  const text = [ob.title, ob.goal].filter(Boolean).map(sentence).join(' ');
  return {
    id,
    title: ob.title,
    narration: text.length >= 20 ? text : `${text} Coming up next.`,
    slide: { layout: 'bullets', title: ob.title, bullets: [...ob.keyPoints], diagramNodes: [], diagramEdges: [], tableHeaders: [], tableRows: [], chartData: [] },
    teacher: { emotion: 'neutral', gesture: 'explain', zone: 'home', facing: 'student', intensity: TEACHER_INTENSITY },
  };
}

/** The catalog id a built-in beat names. Lessons saved before catalog v2 wrote a name ("water cycle"), which becomes `water_cycle`. */
export function objectIdOf(beat: Beat): string | undefined {
  const id = beat.equipment?.query
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return id || undefined;
}

const COMMON_ONLY = new Set(['highlight', 'rotate', 'explode', 'reset']);

/** What the built-in beat asks the object to do while it is spoken: its own action, then the part she points at. */
function cuesOf(beat: Beat): EquipmentCue[] {
  const cues: EquipmentCue[] = [];
  for (const a of beat.equipment?.actions ?? []) {
    const id = typeof a.params?.id === 'string' ? a.params.id : undefined;
    if (a.action === 'effect' && id) cues.push({ action: id });
    else if (COMMON_ONLY.has(a.action)) cues.push({ action: a.action, ...(typeof a.params?.node === 'string' ? { part: a.params.node.slice(0, 40) } : {}) });
  }
  const point = beat.teacher.pointTarget;
  if (point && objectIdOf(beat)) cues.push({ action: 'highlight', part: point.slice(0, 40) });
  return cues.slice(0, 3);
}

/**
 * A built-in beat as one line. The whole narration stays one speech call, as it was before the director system.
 * The object is shown by its catalog id. When the id is not in the catalog the performer shows the board only.
 */
export function planFromBeat(beat: Beat): PlannedBeat {
  const t = beat.teacher;
  const line: Line = {
    text: beat.narration,
    emotion: t.emotion,
    gesture: t.gesture,
    zone: t.zone,
    look: t.facing,
    equipment: cuesOf(beat),
    highlight: beat.slide.highlightIndex,
  };
  const direction: BeatDirection = {
    title: beat.title,
    lighting: 'presentation',
    slide: beat.slide,
    objectId: objectIdOf(beat),
    lines: [line],
  };
  return { direction, speakingRate: beat.audio?.speakingRate };
}

const FALLBACK_EMOTIONS: Line['emotion'][] = ['curious', 'focused', 'enthusiastic', 'happy'];
const FALLBACK_GESTURES: Line['gesture'][] = ['explain', 'point_board', 'count_steps', 'explain'];

/**
 * Rule-made direction for an outline beat, used when the beat call fails (DS-8). It says the goal and the key points,
 * two to a line, with the emotion and gesture rotating so the teacher does not freeze on one pose.
 */
export function directionFromOutline(ob: OutlineBeat, index: number, total: number): BeatDirection {
  const points = ob.keyPoints.map(sentence);
  const texts: string[] = [];
  const intro = [ob.title, ob.goal].filter(Boolean).map(sentence).join(' ');
  texts.push(intro || sentence(ob.title));
  for (let i = 0; i < points.length && texts.length < 4; i += 2) texts.push(points.slice(i, i + 2).join(' '));
  const lines: Line[] = texts.map((text, i) => ({
    text,
    emotion: i === 0 ? (index === 0 ? 'warm_welcome' : 'curious') : index === total - 1 && i === texts.length - 1 ? 'happy' : FALLBACK_EMOTIONS[i % FALLBACK_EMOTIONS.length]!,
    gesture: FALLBACK_GESTURES[i % FALLBACK_GESTURES.length]!,
    equipment: [],
  }));
  return {
    title: ob.title,
    lighting: 'presentation',
    slide: { layout: 'bullets', title: ob.title, bullets: [...ob.keyPoints], diagramNodes: [], diagramEdges: [], tableHeaders: [], tableRows: [], chartData: [] },
    lines,
  };
}

/** A doubt answer from the old route, as a one line direction. */
export function planFromAnswer(a: DoubtAnswer, directed?: DoubtDirection): PlannedBeat {
  if (!directed) return { direction: directionFromAnswer(a), answer: { keepSlide: !a.followUpSlide } };
  const slide = directed.slide ?? EMPTY_SLIDE;
  // A directed answer without a slide leaves the board as the beat had it. Its object id is not used, the table stays.
  return { direction: { title: slide.title || 'Your question', lighting: 'presentation', slide, lines: directed.lines }, answer: { keepSlide: !directed.slide } };
}

const EMPTY_SLIDE: Slide = { layout: 'bullets', title: 'Your question', bullets: [], diagramNodes: [], diagramEdges: [], tableHeaders: [], tableRows: [], chartData: [] };

function directionFromAnswer(a: DoubtAnswer): BeatDirection {
  const slide: Slide = a.followUpSlide ?? EMPTY_SLIDE;
  return {
    title: slide.title || 'Your question',
    lighting: 'presentation',
    slide,
    lines: [{ text: a.answer, emotion: a.emotion, gesture: a.gesture, equipment: [] }],
  };
}

