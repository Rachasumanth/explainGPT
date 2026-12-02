import { ampToIntensity, readAmplitude, SILENCE_LEVEL } from '../audio/amplitude';
import { estimateTotalMs, estimateWords, wordIndexAt, type TimedWord } from '../audio/timing';

// The spec names 13 visemes. Nine mouth shapes are enough to read on this rig, so
// kk folds into DD, CH into SS, I into E and O/U into OU.
export const VISEMES = ['sil', 'PP', 'FF', 'TH', 'DD', 'SS', 'aa', 'E', 'OU'] as const;
export type Viseme = (typeof VISEMES)[number];

export type MouthWeights = Record<string, number>;

// Only channels listed in face_manifest.json under lipSyncChannels, so the expression clip keeps the cheeks and corners.
export const VISEME_POSES: Record<Viseme, MouthWeights> = {
  sil: {},
  PP: { mouthClose: 0.75, mouthRollLower: 0.25, mouthRollUpper: 0.2 },
  FF: { jawOpen: 0.08, mouthRollLower: 0.6, mouthUpperUpLeft: 0.3, mouthUpperUpRight: 0.3 },
  TH: { jawOpen: 0.16, tongueOut: 0.35, mouthLowerDownLeft: 0.15, mouthLowerDownRight: 0.15 },
  DD: { jawOpen: 0.22, mouthLowerDownLeft: 0.15, mouthLowerDownRight: 0.15, mouthUpperUpLeft: 0.15, mouthUpperUpRight: 0.15 },
  SS: { jawOpen: 0.08, mouthStretchLeft: 0.45, mouthStretchRight: 0.45, mouthUpperUpLeft: 0.2, mouthUpperUpRight: 0.2, mouthLowerDownLeft: 0.2, mouthLowerDownRight: 0.2 },
  aa: { jawOpen: 0.65, mouthLowerDownLeft: 0.4, mouthLowerDownRight: 0.4, mouthUpperUpLeft: 0.15, mouthUpperUpRight: 0.15 },
  E: { jawOpen: 0.3, mouthStretchLeft: 0.5, mouthStretchRight: 0.5, mouthLowerDownLeft: 0.2, mouthLowerDownRight: 0.2 },
  OU: { jawOpen: 0.3, mouthFunnel: 0.7, mouthPucker: 0.3 },
};

const VOWELS = new Set<Viseme>(['aa', 'E', 'OU']);

// Ordered, longest patterns first. Spelling is not phonetics, but it is close enough to move a mouth.
const RULES: Array<[RegExp, Viseme | null]> = [
  [/^(tch|dge)/, 'SS'],
  [/^(th)/, 'TH'],
  [/^(sh|ch|zh|j)/, 'SS'],
  [/^(ph|gh(?=t))/, 'FF'],
  [/^(ck|kn|ng|qu|wh)/, 'DD'],
  [/^(oo|ou|ow|oa|oi|oy|ew)/, 'OU'],
  [/^(ee|ea|ie|ei|ai|ay|ey)/, 'E'],
  [/^(au|aw)/, 'aa'],
  [/^[aä]/, 'aa'],
  [/^[eiy]/, 'E'],
  [/^[ouw]/, 'OU'],
  [/^[bpm]/, 'PP'],
  [/^[fv]/, 'FF'],
  [/^c(?=[eiy])/, 'SS'],
  [/^[sz]/, 'SS'],
  [/^[tdnlrkgcqx]/, 'DD'],
  [/^h/, null],
];

export function wordToVisemes(word: string): Viseme[] {
  let w = word.toLowerCase().replace(/['’-]/g, '');
  if (/^\d+$/.test(w)) return [...w].flatMap(() => ['DD', 'aa'] as Viseme[]);
  w = w.replace(/[^a-z]/g, '');
  // Silent final e: "rate", "wave".
  if (w.length > 2 && w.endsWith('e') && !/[aeiouy]/.test(w[w.length - 2] ?? '')) w = w.slice(0, -1);
  const out: Viseme[] = [];
  while (w.length > 0) {
    const rule = RULES.find(([re]) => re.test(w));
    if (!rule) {
      w = w.slice(1);
      continue;
    }
    const len = w.match(rule[0])![0].length;
    const v = rule[1];
    if (v && out[out.length - 1] !== v) out.push(v);
    w = w.slice(len);
  }
  return out.length ? out : ['DD'];
}

export interface VisemeEvent {
  viseme: Viseme;
  startMs: number;
  endMs: number;
  wordIndex: number;
}

export interface Stress {
  wordIndex: number;
  kind: 'both' | 'inner';
}

export interface LipTimeline {
  words: TimedWord[];
  events: VisemeEvent[];
  totalMs: number;
  stress: Stress[];
}

const STOP = new Set(
  'the a an and or but so of to in on at by for with from as is are was were be been it its this that these those you your we our they them he she his her i me my not no do does did can could will would should have has had than then there here what when where which who how'.split(' '),
);

const MIN_STRESS_GAP_MS = 1500;

export function findStress(text: string, words: readonly TimedWord[]): Stress[] {
  const out: Stress[] = [];
  let lastMs = -Infinity;
  words.forEach((w, i) => {
    const after = text.slice(w.end, w.end + 2);
    const isQuestionEnd = /^\?/.test(after);
    const lower = w.text.toLowerCase();
    const emphatic =
      (!STOP.has(lower) && w.text.length >= 7) || /^\p{Lu}{2,}$/u.test(w.text) || /^\d/.test(w.text) || /^!/.test(after);
    if (isQuestionEnd) {
      out.push({ wordIndex: i, kind: 'inner' });
      lastMs = w.startMs;
    } else if (emphatic && w.startMs - lastMs >= MIN_STRESS_GAP_MS) {
      out.push({ wordIndex: i, kind: 'both' });
      lastMs = w.startMs;
    }
  });
  return out;
}

export function buildTimeline(text: string, rate = 1): LipTimeline {
  const words = estimateWords(text, rate);
  const events: VisemeEvent[] = [];
  words.forEach((w, wordIndex) => {
    const visemes = wordToVisemes(w.text);
    // Vowels hold the mouth open longer than consonants.
    const weights = visemes.map((v) => (VOWELS.has(v) ? 2 : 1));
    const sum = weights.reduce((a, b) => a + b, 0);
    let t = w.startMs;
    visemes.forEach((viseme, i) => {
      const dur = ((w.endMs - w.startMs) * weights[i]!) / sum;
      events.push({ viseme, startMs: t, endMs: t + dur, wordIndex });
      t += dur;
    });
  });
  return { words, events, totalMs: estimateTotalMs(words), stress: findStress(text, words) };
}

/** Viseme at an estimated-timeline time. Between words and after the end the mouth is closed. */
export function visemeAt(timeline: LipTimeline, estMs: number): Viseme {
  const { events } = timeline;
  let lo = 0;
  let hi = events.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const e = events[mid]!;
    if (estMs < e.startMs) hi = mid - 1;
    else if (estMs >= e.endMs) lo = mid + 1;
    else return e.viseme;
  }
  return 'sil';
}

export function poseFor(viseme: Viseme, intensity = 1): MouthWeights {
  const out: MouthWeights = {};
  for (const [k, v] of Object.entries(VISEME_POSES[viseme])) out[k] = v * intensity;
  return out;
}

export interface Smoother {
  step(target: MouthWeights, dtSec: number): MouthWeights;
  reset(): void;
}

// Attack is faster than release because lips close sharply and relax slowly.
export function createSmoother(attackSec = 0.04, releaseSec = 0.07): Smoother {
  let current: MouthWeights = {};
  return {
    step(target, dtSec) {
      const next: MouthWeights = {};
      const keys = new Set([...Object.keys(current), ...Object.keys(target)]);
      for (const k of keys) {
        const from = current[k] ?? 0;
        const to = target[k] ?? 0;
        const tau = to > from ? attackSec : releaseSec;
        const v = from + (to - from) * (1 - Math.exp(-dtSec / tau));
        // Dropping tiny values keeps idle frames from writing 20 morph targets for nothing.
        if (v > 0.002) next[k] = v;
      }
      current = next;
      return next;
    },
    reset() {
      current = {};
    },
  };
}

interface Observation {
  /** Position on the estimated timeline where this word starts. */
  estMs: number;
  /** When the speech engine reported it, ms since start. */
  actualMs: number;
  /** Actual ms per estimated ms from here on. */
  factor: number;
}

export interface LipFrame {
  weights: MouthWeights;
  /** Words whose start was passed since the previous frame and that carry stress. */
  stress: Stress[];
  /** Character index of the word being spoken, for the "spoken so far" position. */
  charIndex: number;
}

export interface LipSyncSession {
  readonly timeline: LipTimeline;
  /** Set the time the audio began. Until then times are counted from the `startMs` given at creation. */
  start(nowMs: number): void;
  /** Call when the engine reports a word start. */
  onBoundary(charIndex: number, nowMs: number): void;
  /** Call on every frame while speaking. */
  update(nowMs: number, dtSec: number): LipFrame;
  /** Estimated position on the timeline, exposed for tests. */
  estimatedMs(nowMs: number): number;
  stop(): void;
}

const LOOKAHEAD_MS = 35;

export function createLipSync(text: string, rate = 1, initialStartMs = 0): LipSyncSession {
  let startMs = initialStartMs;
  const timeline = buildTimeline(text, rate);
  const smoother = createSmoother();
  const observations: Observation[] = [];
  let active = true;
  let lastEst = -1;
  let charIndex = 0;

  const toEst = (nowMs: number): number => {
    const t = nowMs - startMs;
    const o = observations[observations.length - 1];
    return o ? o.estMs + (t - o.actualMs) / o.factor : t;
  };

  return {
    timeline,
    estimatedMs: (nowMs) => toEst(nowMs),

    start(nowMs) {
      startMs = nowMs;
      observations.length = 0;
      lastEst = -1;
    },

    onBoundary(index, nowMs) {
      const i = wordIndexAt(timeline.words, index);
      const word = timeline.words[i];
      if (!word) return;
      const actualMs = nowMs - startMs;
      const prev = observations[observations.length - 1];
      let factor = prev?.factor ?? 1;
      if (prev && word.startMs > prev.estMs + 50) {
        const measured = (actualMs - prev.actualMs) / (word.startMs - prev.estMs);
        // Blend so one odd gap (a long pause) does not skew the rest of the sentence.
        factor = Math.min(1.8, Math.max(0.6, 0.5 * factor + 0.5 * measured));
      }
      observations.push({ estMs: word.startMs, actualMs, factor });
      charIndex = word.start;
    },

    update(nowMs, dtSec) {
      if (!active) return { weights: smoother.step({}, dtSec), stress: [], charIndex };
      const est = toEst(nowMs);
      // With real audio playing, its loudness decides how far the mouth opens and when it closes.
      const amp = readAmplitude();
      const v = amp !== null && amp < SILENCE_LEVEL ? 'sil' : visemeAt(timeline, est + LOOKAHEAD_MS);
      const weights = smoother.step(poseFor(v, amp === null ? 1 : ampToIntensity(amp)), dtSec);
      const stress = timeline.stress.filter((s) => {
        const start = timeline.words[s.wordIndex]!.startMs;
        return start > lastEst && start <= est;
      });
      lastEst = est;
      // Timer-only mode never gets boundaries, so the position also follows the estimate.
      for (let i = timeline.words.length - 1; i >= 0; i--) {
        const w = timeline.words[i]!;
        if (w.startMs <= est) {
          charIndex = Math.max(charIndex, w.start);
          break;
        }
      }
      return { weights, stress, charIndex };
    },

    stop() {
      active = false;
    },
  };
}
