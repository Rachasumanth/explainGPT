import type { Emotion, Gesture } from '../lib/schema';
import type { LipTimeline } from './lipsync';

export type Rng = () => number;

export const INTENTS = ['idle', 'open', 'emphasize', 'trace', 'contrast', 'question', 'expand', 'reassure', 'affirm', 'walk', 'think'] as const;
export type Intent = (typeof INTENTS)[number];

export interface ClipMeta {
  name: string;
  intent: string;
  duration: number;
  strokeTime: number;
  loop: boolean;
  speed?: number;
  // Library fields of body_manifest.json. A clip without them (a test double, an old manifest) counts as a lesson clip.
  category?: string;
  description?: string;
  keywords?: string;
  fit?: 'good' | 'approx' | 'weak';
  lesson?: boolean;
  upright?: boolean;
  armsDown?: boolean;
}

/** Clips the lesson may pick on its own: the manifest marks them, so punches, dances and floor work stay behind a direct request. */
export const isLessonClip = (c: ClipMeta) => c.lesson !== false && c.fit !== 'weak';
/** Idle variants must stand, keep the arms down and loop, otherwise the teacher would sit, wave or snap between idles. */
export const isIdleClip = (c: ClipMeta) => isLessonClip(c) && c.upright !== false && c.armsDown !== false && c.loop !== false;
// A preference matches the clip name, or its keywords from the library.
const likes = (re: RegExp, c: ClipMeta) => re.test(c.name) || (c.keywords !== undefined && re.test(c.keywords));

interface GestureRule {
  intent: Intent;
  /** Clips whose name matches are tried first. Falls back to the whole intent. */
  prefer?: RegExp;
}

// The lesson schema speaks in gestures, the animation set speaks in intents. This is the one place that maps them.
export const GESTURE_RULES: Record<Gesture, GestureRule> = {
  explain: { intent: 'emphasize', prefer: /talk|\bexplain\b/ },
  point_equipment: { intent: 'trace', prefer: /point|\bguide\b/ },
  point_board: { intent: 'trace', prefer: /point|underline|\bguide\b/ },
  demonstrate: { intent: 'emphasize', prefer: /interact|use_item|present/ },
  idle: { intent: 'idle' },
  frame_two_hands: { intent: 'expand', prefer: /wide|circle|open_palms|frame/ },
  compare_hands: { intent: 'contrast' },
  lean_inspect: { intent: 'think', prefer: /chin|fold|\bthink/ },
  open_welcome: { intent: 'open', prefer: /welcome|call/ },
  count_steps: { intent: 'emphasize', prefer: /beat|enumerate/ },
  reassure: { intent: 'reassure' },
  wave_greet: { intent: 'open', prefer: /wave/ },
};

/** Emotions that deserve a short non-verbal reaction when the teacher switches into them. */
export const EMOTION_REACTIONS: Partial<Record<Emotion, Intent>> = {
  amazed: 'expand',
  skeptical: 'question',
  pondering: 'think',
  empathetic: 'reassure',
  enthusiastic: 'affirm',
};

export interface Picker {
  /** A clip for the gesture, never the one picked last for that gesture when there is another choice. */
  forGesture(gesture: Gesture, intensity?: number): ClipMeta | undefined;
  forIntent(intent: Intent, prefer?: RegExp): ClipMeta | undefined;
}

export function createPicker(clips: () => Iterable<ClipMeta>, rng: Rng = Math.random): Picker {
  const last = new Map<string, string>();

  function choose(key: string, pool: ClipMeta[]): ClipMeta | undefined {
    if (pool.length === 0) return undefined;
    const avoid = last.get(key);
    const options = pool.length > 1 ? pool.filter((c) => c.name !== avoid) : pool;
    const pick = options[Math.min(options.length - 1, Math.floor(rng() * options.length))]!;
    last.set(key, pick.name);
    return pick;
  }

  const forIntent = (intent: Intent, prefer?: RegExp) => {
    const all = [...clips()].filter((c) => c.intent === intent && (intent === 'idle' ? isIdleClip(c) : intent === 'walk' || isLessonClip(c)));
    const preferred = prefer ? all.filter((c) => likes(prefer, c)) : [];
    return choose(`${intent}:${prefer?.source ?? ''}`, preferred.length ? preferred : all);
  };

  return {
    forIntent,
    forGesture(gesture, intensity = 0.5) {
      const rule = GESTURE_RULES[gesture];
      let pool = [...clips()].filter((c) => c.intent === rule.intent && (rule.intent === 'idle' ? isIdleClip(c) : isLessonClip(c)));
      const preferred = rule.prefer ? pool.filter((c) => likes(rule.prefer!, c)) : [];
      if (preferred.length) pool = preferred;
      // Calm delivery avoids the big chops, energetic delivery avoids the small ones.
      if (rule.intent === 'emphasize' && pool.length > 2) {
        const big = /chop|both|cheer/;
        const filtered = pool.filter((c) => (intensity >= 0.6 ? true : !big.test(c.name)));
        if (filtered.length) pool = filtered;
      }
      return choose(`gesture:${gesture}`, pool);
    },
  };
}

export interface FaceClipMeta {
  name: string;
  expression: string;
  /** The raw emotion the clip was authored as, when it differs from the teacher emotion it serves. */
  emotion?: string;
}

// Raw emotions that read as disengaged on a teacher (eyes shut, flat stare). They stay in the library for chat
// requests such as "act sleepy", but a lesson emotion only falls back to them when nothing else fits.
const DISENGAGED = new Set(['sleepy', 'bored']);

export function pickExpression<T extends FaceClipMeta>(clips: readonly T[], emotion: string, rng: Rng, avoid?: string): T | undefined {
  const all = clips.filter((c) => c.expression === emotion);
  const engaged = all.filter((c) => !DISENGAGED.has(c.emotion ?? ''));
  const pool = engaged.length ? engaged : all;
  const options = pool.length > 1 ? pool.filter((c) => c.name !== avoid) : pool;
  return options[Math.min(options.length - 1, Math.floor(rng() * options.length))];
}

export interface GesturePlan {
  /** Wait this long after the line starts before playing the clip. */
  delayMs: number;
  /** Stressed word the stroke lands on, if any. */
  wordIndex?: number;
}

/**
 * Time a gesture so the peak (strokeTime) falls on a stressed word. Words earlier than strokeTime
 * cannot be hit because the clip would have to start before the line does.
 */
export function planGesture(timeline: LipTimeline, strokeTimeSec: number, afterMs = 0): GesturePlan {
  const strokeMs = strokeTimeSec * 1000;
  for (const s of timeline.stress) {
    const w = timeline.words[s.wordIndex];
    if (!w || s.kind !== 'both') continue;
    if (w.startMs - strokeMs >= afterMs) return { delayMs: w.startMs - strokeMs, wordIndex: s.wordIndex };
  }
  // No usable stressed word: start with a small offset so the gesture is not simultaneous with the first syllable.
  return { delayMs: Math.max(afterMs, 250) };
}
