// Turns one line of a BeatDirection into cues on the speech clock. Time zero is the first word. The clock is the lip
// sync estimate, which the speech engine's word events keep calibrated, so cues follow the real voice.
import type { EquipmentCue, Line, Shot } from '../lib/direction';
import type { Emotion, Gesture, Zone } from '../lib/schema';
import { splitSentences } from '../lesson/captions';
import { buildTimeline as buildLipTimeline, type LipTimeline } from '../teacher/lipsync';
import { stem } from '../teacher/perform';

export type LookAt = 'student' | 'board' | 'equipment';

export type CueAction =
  | { kind: 'gesture'; gesture: Gesture; bodyQuery?: string }
  | { kind: 'highlight'; index: number }
  | { kind: 'equipment'; cue: EquipmentCue };

export interface TimedCue {
  /** Milliseconds after the first word. */
  atMs: number;
  action: CueAction;
}

export interface TimedLine {
  index: number;
  text: string;
  lip: LipTimeline;
  /** Applied when the line is called, before any audio, so the face and eyes lead the voice. */
  onset: { emotion: Emotion; look?: LookAt; zone?: Zone; shot?: Shot };
  /** Sorted by time. */
  cues: TimedCue[];
}

// Words either side of the ideal spot in which a stressed word is preferred.
const SNAP_WORDS = 2;

/** The word the line leans on: the first stressed word, else the longest word of the first half. */
export function stressWordIndex(lip: LipTimeline): number | undefined {
  const s = lip.stress.find((x) => x.kind === 'both') ?? lip.stress[0];
  if (s) return s.wordIndex;
  const half = Math.max(1, Math.ceil(lip.words.length / 2));
  let best: number | undefined;
  for (let i = 0; i < half; i++) {
    const w = lip.words[i];
    if (w && (best === undefined || w.text.length > lip.words[best]!.text.length)) best = i;
  }
  return best;
}

/**
 * When each sentence of the line begins, in milliseconds after the first word. The camera moves on these and not in the
 * middle of a word. The first entry is always 0.
 */
export function sentenceStartsMs(text: string, lip: LipTimeline): number[] {
  const out: number[] = [0];
  for (const sentence of splitSentences(text).slice(1)) {
    const first = lip.words.find((w) => w.end > sentence.start);
    if (first && first.startMs > out[out.length - 1]!) out.push(first.startMs);
  }
  return out;
}

const tokens = (id: string): string[] => id.split('_').map(stem).filter((t) => t.length > 2);
const actionWords = (cue: EquipmentCue): string[] => tokens(cue.action);
const partWords = (cue: EquipmentCue): string[] => (cue.part ? tokens(cue.part.replace(/^part_/, '')) : []);
/** A word names an action when it is one of its words or the start of one: "cut" and "cutting" name `cutaway`. */
const namesAction = (word: string, action: string[]): boolean => word.length > 2 && action.some((a) => a === word || a.startsWith(word));

/**
 * Where in the line an equipment cue happens. A cue whose action or part is named in the sentence goes on that word,
 * for example "the nozzle" for a highlight of `nozzle`. The others are spread evenly through the line and snap to a nearby
 * stressed word, so a cue lands on emphasis instead of mid-phrase.
 */
export function cueWordIndex(cue: EquipmentCue, k: number, n: number, lip: LipTimeline): number {
  const words = lip.words;
  if (words.length === 0) return 0;
  // The action named in the line wins over a part named earlier in it: "I'll cut the heart open so we can watch the valve" cuts on "cut".
  const action = actionWords(cue);
  const byAction = words.findIndex((w) => namesAction(stem(w.text), action));
  if (byAction >= 0) return byAction;
  const part = partWords(cue);
  const byPart = part.length ? words.findIndex((w) => part.includes(stem(w.text))) : -1;
  if (byPart >= 0) return byPart;
  const ideal = Math.min(words.length - 1, Math.round((words.length * (k + 1)) / (n + 1)));
  let best = ideal;
  let bestDist = SNAP_WORDS + 1;
  for (const s of lip.stress) {
    const d = Math.abs(s.wordIndex - ideal);
    if (d < bestDist) {
      best = s.wordIndex;
      bestDist = d;
    }
  }
  return best;
}

export function buildLine(line: Line, index: number, rate = 1): TimedLine {
  const lip = buildLipTimeline(line.text, rate);
  const cues: TimedCue[] = [];
  // The gesture is handed to the teacher at the first word. The controller lands the stroke on the stressed word.
  cues.push({ atMs: 0, action: { kind: 'gesture', gesture: line.gesture, bodyQuery: line.bodyQuery } });
  if (line.highlight !== undefined) cues.push({ atMs: 0, action: { kind: 'highlight', index: line.highlight } });
  line.equipment.forEach((cue, k) => {
    const i = cueWordIndex(cue, k, line.equipment.length, lip);
    cues.push({ atMs: lip.words[i]?.startMs ?? 0, action: { kind: 'equipment', cue } });
  });
  // Stable sort keeps the order of the model's own cues when two land on the same word.
  cues.sort((a, b) => a.atMs - b.atMs);
  return {
    index,
    text: line.text,
    lip,
    onset: { emotion: line.emotion, look: line.look, zone: line.zone, shot: line.shot },
    cues,
  };
}
