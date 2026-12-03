import { estimateTotalMs, estimateWords, wordIndexAt, type TimedWord } from './timing';
import type { EngineLine, SpeakOptions, SpeakResult, SpeechEngine, SpeechMode } from './types';

// The slice of the Web Speech API this module uses, so tests can fake it.
export interface UtteranceLike {
  text: string;
  rate: number;
  pitch: number;
  lang: string;
  volume?: number;
  voice: unknown;
  onstart: ((e: unknown) => void) | null;
  onend: ((e: unknown) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onboundary: ((e: { name?: string; charIndex: number }) => void) | null;
}

export interface SynthLike {
  speak(u: UtteranceLike): void;
  cancel(): void;
  resume?(): void;
  getVoices(): Array<{ lang: string; name: string; localService?: boolean; default?: boolean }>;
  addEventListener?(type: 'voiceschanged', fn: () => void): void;
  removeEventListener?(type: 'voiceschanged', fn: () => void): void;
}

export interface BrowserEngineDeps {
  synth?: SynthLike | null;
  makeUtterance?: (text: string) => UtteranceLike;
  now?: () => number;
}

export interface BrowserEngine extends SpeechEngine {
  readonly available: boolean;
  setMuted(muted: boolean): void;
}

// Chrome lists no voices until `voiceschanged` fires. Some setups (headless, no speech-dispatcher) never fire it.
export const VOICES_WAIT_MS = 1500;
// A voice that has not started after this long gets timed captions, but the utterance stays queued: Chrome
// network voices can take a few seconds on the first line, and they speak when they are ready.
export const START_GRACE_MS = 1500;
// With no voices listed at all nothing can be slow, so captions start sooner.
export const NO_VOICES_GRACE_MS = 500;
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

// Chrome drops `end` for utterances that were garbage collected while speaking, so keep them reachable.
const live = new Set<UtteranceLike>();

export function createBrowserEngine(deps: BrowserEngineDeps = {}): BrowserEngine {
  const synth = deps.synth === undefined ? browserSynth() : deps.synth;
  const makeUtterance = deps.makeUtterance ?? browserUtterance;
  const now = deps.now ?? (() => performance.now());
  let muted = false;
  // After the first wait for voices there is no point in waiting again.
  let voicesSettled = false;

  /** Waits for the voice list. `stop` ends the wait for a line that was cancelled, without marking the list as settled. */
  function voicesReady(): { ready: Promise<void>; stop(): void } | null {
    if (!synth || voicesSettled) return null;
    if (synth.getVoices().length > 0 || !synth.addEventListener) {
      voicesSettled = true;
      return null;
    }
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      const cleanup = () => {
        clearTimeout(timer);
        synth.removeEventListener?.('voiceschanged', done);
      };
      const done = () => {
        cleanup();
        voicesSettled = true;
        resolve();
      };
      release = () => {
        cleanup();
        resolve();
      };
      const timer = setTimeout(done, VOICES_WAIT_MS);
      synth.addEventListener!('voiceschanged', done);
    });
    return { ready, stop: release };
  }

  function speak(text: string, opts: SpeakOptions = {}): EngineLine {
    const rate = opts.rate ?? 1;
    const lang = opts.lang ?? 'en-US';
    const words: TimedWord[] = estimateWords(text, rate);
    const totalMs = estimateTotalMs(words);

    let mode: SpeechMode = 'engine-timed';
    let settled = false;
    let started = false;
    let audioOn = false;
    let timerDriven = false;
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
    const clearTimers = () => {
      for (const id of timers) clearTimeout(id);
      timers.clear();
    };

    const detach = () => {
      if (!utterance) return;
      utterance.onstart = utterance.onend = utterance.onerror = utterance.onboundary = null;
      live.delete(utterance);
    };

    let stopWaiting: (() => void) | undefined;
    const finish = (result: SpeakResult) => {
      if (settled) return;
      settled = true;
      clearTimers();
      stopWaiting?.();
      if (utterance) {
        detach();
        // After a normal end this is a no-op. It matters for cancel, for an engine that hung without an end event
        // and for a voice that never started while captions ran on the timer.
        synth?.cancel();
      }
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

    // Captions on the timer. The utterance, if any, stays queued so a slow voice can still take over.
    const startTimerCaptions = () => {
      timerDriven = true;
      mode = 'timer';
      begin();
      runTimer(0);
      later(() => finish('ended'), totalMs + 100);
    };

    // Definitive failure of the engine: stop it and carry on with captions only.
    const giveUpOnEngine = () => {
      clearTimers();
      if (utterance) {
        detach();
        synth?.cancel();
      }
      startTimerCaptions();
    };

    const audioStarted = () => {
      if (audioOn) return;
      audioOn = true;
      if (timerDriven) {
        // The voice came up after the timer fallback began. Drop the pretend words and let the audio lead,
        // and tell the lip sync its clock restarted.
        clearTimers();
        timerDriven = false;
        mode = 'engine-timed';
        opts.onStart?.(now());
      } else {
        begin();
      }
      later(() => {
        if (gotBoundary) return;
        // Audio is playing but we get no word events, so drive the mouth from the estimate.
        mode = 'engine-timed';
        runTimer(0);
      }, BOUNDARY_GRACE_MS);
      // Chrome sometimes never sends `end`, so give up well after the text should have finished.
      later(() => finish('ended'), totalMs * 2 + 3000);
    };

    const handle: EngineLine = {
      done,
      mode: () => mode,
      spokenChars: () => spoken,
      cancel: () => finish('cancelled'),
    };

    if (!text.trim()) {
      later(() => finish('ended'), 0);
      return handle;
    }

    const issue = () => {
      if (settled || !synth) return;
      const u = makeUtterance(text);
      utterance = u;
      live.add(u);
      u.rate = rate;
      u.pitch = opts.pitch ?? 1;
      u.lang = lang;
      u.volume = muted ? 0 : 1;
      const voice = pickVoice(synth.getVoices(), lang);
      if (voice) u.voice = voice;

      u.onstart = () => audioStarted();
      u.onboundary = (e) => {
        if (e.name && e.name !== 'word') return;
        audioStarted();
        if (!gotBoundary) {
          gotBoundary = true;
          mode = 'engine';
          // Drop any timer-driven word events that already started.
          clearTimers();
          later(() => finish('ended'), totalMs * 2 + 3000);
        }
        // Some engines report the middle of a word. Snap to its start so spokenChars is a word boundary.
        const i = wordIndexAt(words, e.charIndex);
        word(i >= 0 ? words[i]!.start : e.charIndex);
      };
      u.onend = () => finish('ended');
      u.onerror = (e) => {
        const err = (e as { error?: string }).error;
        // cancel() reports as an error on the old utterance. A real failure falls back to the timer so the lesson goes on.
        if (err === 'canceled' || err === 'interrupted') return;
        giveUpOnEngine();
      };

      later(() => {
        if (!audioOn) startTimerCaptions();
      }, synth.getVoices().length === 0 ? NO_VOICES_GRACE_MS : START_GRACE_MS);

      synth.cancel();
      synth.resume?.();
      synth.speak(u);
    };

    if (!synth) {
      startTimerCaptions();
      return handle;
    }
    const wait = voicesReady();
    if (wait) {
      stopWaiting = wait.stop;
      void wait.ready.then(issue);
    } else issue();
    return handle;
  }

  return {
    name: 'browser',
    speak,
    available: !!synth,
    setMuted: (m) => {
      muted = m;
    },
  };
}
