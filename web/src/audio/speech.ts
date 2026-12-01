import { estimateTotalMs, estimateWords, wordIndexAt, type TimedWord } from './timing';

// The slice of the Web Speech API this module uses, so tests can fake it.
export interface UtteranceLike {
  text: string;
  rate: number;
  pitch: number;
  lang: string;
  voice: unknown;
  onstart: ((e: unknown) => void) | null;
  onend: ((e: unknown) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onboundary: ((e: { name?: string; charIndex: number }) => void) | null;
}

export interface SynthLike {
  speak(u: UtteranceLike): void;
  cancel(): void;
  getVoices(): Array<{ lang: string; name: string; localService?: boolean; default?: boolean }>;
}

export interface SpeechDeps {
  synth?: SynthLike | null;
  makeUtterance?: (text: string) => UtteranceLike;
  now?: () => number;
}

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  lang?: string;
  /** Called at every word start. `nowMs` is the clock of `deps.now`. */
  onWord?: (charIndex: number, nowMs: number) => void;
  /** Called once when audio (or the timer fallback) begins. */
  onStart?: (nowMs: number) => void;
}

export type SpeakResult = 'ended' | 'cancelled';
export type SpeechMode = 'engine' | 'engine-timed' | 'timer';

export interface Speaking {
  readonly done: Promise<SpeakResult>;
  readonly mode: () => SpeechMode;
  /** Index of the first character of the last word that started. */
  readonly spokenChars: () => number;
  cancel(): void;
}

export interface Speech {
  speak(text: string, opts?: SpeakOptions): Speaking;
  cancel(): void;
  readonly available: boolean;
}

// Headless Chrome and some Linux setups accept speak() and then say nothing, with no events at all.
const START_GRACE_MS = 1200;
// Some voices (mostly network voices) speak but never send boundary events.
const BOUNDARY_GRACE_MS = 900;

export function pickVoice<T extends { lang: string; localService?: boolean; default?: boolean }>(voices: readonly T[], lang: string): T | undefined {
  const base = lang.toLowerCase().split('-')[0];
  const score = (v: T) =>
    (v.lang.toLowerCase() === lang.toLowerCase() ? 4 : 0) +
    (v.lang.toLowerCase().startsWith(`${base}-`) || v.lang.toLowerCase() === base ? 2 : 0) +
    (v.localService ? 1 : 0);
  let best: T | undefined;
  for (const v of voices) if (score(v) > 0 && (!best || score(v) > score(best))) best = v;
  return best;
}

function browserSynth(): SynthLike | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? (window.speechSynthesis as unknown as SynthLike) : null;
}

function browserUtterance(text: string): UtteranceLike {
  return new SpeechSynthesisUtterance(text) as unknown as UtteranceLike;
}

export function createSpeech(deps: SpeechDeps = {}): Speech {
  const synth = deps.synth === undefined ? browserSynth() : deps.synth;
  const makeUtterance = deps.makeUtterance ?? browserUtterance;
  const now = deps.now ?? (() => performance.now());
  let current: Speaking | null = null;

  function speak(text: string, opts: SpeakOptions = {}): Speaking {
    current?.cancel();

    const rate = opts.rate ?? 1;
    const lang = opts.lang ?? 'en-US';
    const words: TimedWord[] = estimateWords(text, rate);
    const totalMs = estimateTotalMs(words);

    let mode: SpeechMode = synth ? 'engine-timed' : 'timer';
    let settled = false;
    let started = false;
    let gotBoundary = false;
    let spoken = 0;
    let utterance: UtteranceLike | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let resolve!: (r: SpeakResult) => void;
    const done = new Promise<SpeakResult>((r) => (resolve = r));

    const later = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!settled) fn();
      }, Math.max(0, ms));
      timers.add(id);
    };

    const finish = (result: SpeakResult) => {
      if (settled) return;
      settled = true;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      if (utterance) {
        utterance.onstart = utterance.onend = utterance.onerror = utterance.onboundary = null;
        // After a normal end this is a no-op. It matters for cancel and for an engine that hung without an end event.
        if (mode !== 'timer') synth?.cancel();
      }
      if (current === handle) current = null;
      resolve(result);
    };

    const word = (charIndex: number) => {
      spoken = charIndex;
      opts.onWord?.(charIndex, now());
    };

    // Fires the word callbacks from the estimate, offset so it lines up with when audio began.
    const runTimer = (fromMs: number) => {
      for (const w of words) {
        if (w.startMs < fromMs) continue;
        later(() => word(w.start), w.startMs - fromMs);
      }
    };

    const begin = () => {
      if (started) return;
      started = true;
      opts.onStart?.(now());
    };

    const runTimerOnly = () => {
      mode = 'timer';
      if (utterance) {
        utterance.onstart = utterance.onend = utterance.onerror = utterance.onboundary = null;
        synth?.cancel();
      }
      begin();
      runTimer(0);
      later(() => finish('ended'), totalMs + 100);
    };

    const handle: Speaking = {
      done,
      mode: () => mode,
      spokenChars: () => spoken,
      cancel: () => finish('cancelled'),
    };
    current = handle;

    if (!synth || !text.trim()) {
      if (!text.trim()) later(() => finish('ended'), 0);
      else runTimerOnly();
      return handle;
    }

    utterance = makeUtterance(text);
    utterance.rate = rate;
    utterance.pitch = opts.pitch ?? 1;
    utterance.lang = lang;
    const voice = pickVoice(synth.getVoices(), lang);
    if (voice) utterance.voice = voice;

    utterance.onstart = () => {
      begin();
      later(() => {
        if (gotBoundary) return;
        // Audio is playing but we get no word events, so drive the mouth from the estimate.
        mode = 'engine-timed';
        runTimer(0);
      }, BOUNDARY_GRACE_MS);
      // Chrome sometimes never sends `end`, so give up well after the text should have finished.
      later(() => finish('ended'), totalMs * 2 + 3000);
    };
    utterance.onboundary = (e) => {
      if (e.name && e.name !== 'word') return;
      begin();
      if (!gotBoundary) {
        gotBoundary = true;
        mode = 'engine';
        // Drop any timer-driven word events that already started.
        for (const id of timers) clearTimeout(id);
        timers.clear();
        later(() => finish('ended'), totalMs * 2 + 3000);
      }
      // Some engines report the middle of a word. Snap to its start so spokenChars is a word boundary.
      const i = wordIndexAt(words, e.charIndex);
      word(i >= 0 ? words[i]!.start : e.charIndex);
    };
    utterance.onend = () => finish('ended');
    utterance.onerror = (e) => {
      const err = (e as { error?: string }).error;
      // cancel() reports as an error on the old utterance. A real failure falls back to the timer so the lesson goes on.
      if (err === 'canceled' || err === 'interrupted') return;
      runTimerOnly();
    };

    later(() => {
      if (!started) runTimerOnly();
    }, START_GRACE_MS);

    synth.speak(utterance);
    return handle;
  }

  return {
    speak,
    cancel: () => current?.cancel(),
    available: !!synth,
  };
}
