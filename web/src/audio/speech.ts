import { createBrowserEngine, type BrowserEngineDeps } from './browser-engine';
import { createLocalEngine, type LocalDeps, type LocalEngine } from './local-engine';
import { createTimerEngine } from './timer-engine';
import type {
  EngineLine,
  EngineResult,
  EngineName,
  SpeakOptions,
  SpeakResult,
  Speaking,
  SpeechEngine,
  SpeechMode,
  SpeechStatus,
  VoiceSpeech,
} from './types';

export { pickVoice, type SynthLike, type UtteranceLike } from './browser-engine';
export type { EngineName, SpeakOptions, SpeakResult, Speaking, Speech, SpeechMode, SpeechStatus, VoiceSpeech } from './types';

export interface SpeechDeps extends BrowserEngineDeps {
  /** A ready-made local engine, or `false` to run without one. By default one is built when Web Audio exists. */
  local?: LocalEngine | false;
  localDeps?: LocalDeps;
  /** How often to ask the voice service whether it is up. */
  healthIntervalMs?: number;
}

export const HEALTH_INTERVAL_MS = 30_000;
// The first line waits this long for the first health check, so it does not race the service and lose.
const FIRST_CHECK_WAIT_MS = 1500;

function hasWebAudio(): boolean {
  const g = globalThis as { AudioContext?: unknown; webkitAudioContext?: unknown };
  return !!(g.AudioContext ?? g.webkitAudioContext);
}

/**
 * Local neural voice first, browser speech second, timed captions last. A line that fails part way is
 * carried on by the next engine from the word where the first one stopped.
 */
export function createSpeech(deps: SpeechDeps = {}): VoiceSpeech {
  const now = deps.now ?? (() => performance.now());
  const browser = createBrowserEngine(deps);
  const timer = createTimerEngine(now);
  const local: LocalEngine | null = deps.local === false ? null : deps.local ?? (hasWebAudio() ? createLocalEngine({ now, ...deps.localDeps }) : null);

  let voice: 'local' | 'browser' = 'local';
  let muted = false;
  let localUp: boolean | null = local ? null : false;
  let checking: Promise<boolean> | null = null;
  let activeEngine: EngineName | null = null;
  let current: Speaking | null = null;
  let disposed = false;
  const listeners = new Set<(s: SpeechStatus) => void>();

  const order = (): SpeechEngine[] => {
    const out: SpeechEngine[] = [];
    if (local && voice === 'local' && localUp !== false) out.push(local);
    if (browser.available) out.push(browser);
    out.push(timer);
    return out;
  };

  const status = (): SpeechStatus => ({
    engine: activeEngine ?? order()[0]!.name,
    voice,
    localReachable: localUp === true,
    voiceName: localUp === true ? local?.voiceName() : undefined,
    browserAvailable: browser.available,
    muted,
  });

  let last = '';
  const notify = () => {
    const s = status();
    const key = JSON.stringify(s);
    if (key === last) return;
    last = key;
    for (const fn of listeners) fn(s);
  };

  function recheck(): Promise<boolean> {
    if (!local) return Promise.resolve(false);
    if (checking) return checking;
    checking = local
      .ping()
      // An unreachable service is a normal answer here, it means "not up".
      .catch(() => false)
      .then((up) => {
        localUp = up;
        checking = null;
        notify();
        return up;
      });
    return checking;
  }

  let interval: ReturnType<typeof setInterval> | null = null;
  if (local) {
    void recheck();
    interval = setInterval(() => void recheck(), deps.healthIntervalMs ?? HEALTH_INTERVAL_MS);
  }

  function speak(text: string, opts: SpeakOptions = {}): Speaking {
    current?.cancel();

    let cancelled = false;
    let offset = 0;
    let line: EngineLine | null = null;
    let lineEngine: EngineName = 'timer';
    let startedOnce = false;
    let resolve!: (r: SpeakResult) => void;
    const done = new Promise<SpeakResult>((r) => (resolve = r));

    const handle: Speaking = {
      done,
      mode: (): SpeechMode => line?.mode() ?? 'timer',
      spokenChars: () => offset + (line?.spokenChars() ?? 0),
      engine: () => (line?.mode() === 'timer' ? 'timer' : lineEngine),
      cancel: () => {
        cancelled = true;
        line?.cancel();
        settle('cancelled');
      },
    };
    current = handle;

    const settle = (r: SpeakResult) => {
      if (current === handle) {
        current = null;
        activeEngine = null;
        notify();
      }
      resolve(r);
    };

    void (async () => {
      if (!text.trim()) return settle('ended');
      if (local && localUp === null) {
        let giveUp: ReturnType<typeof setTimeout> | undefined;
        await Promise.race([recheck(), new Promise((r) => (giveUp = setTimeout(r, FIRST_CHECK_WAIT_MS)))]);
        // The check usually answers first, and a cancelled line must not leave the timer behind.
        clearTimeout(giveUp);
      }
      for (const engine of order()) {
        if (cancelled) return settle('cancelled');
        const rest = text.slice(offset);
        if (!rest.trim()) return settle('ended');
        lineEngine = engine.name;
        activeEngine = engine.name;
        notify();
        const base = offset;
        let result: EngineResult = 'failed';
        line = null;
        try {
          line = engine.speak(rest, {
            ...opts,
            onWord: opts.onWord && ((i, t) => opts.onWord!(i + base, t)),
            // A fallback engine starting mid-line must not look like a fresh line to the lip sync.
            onStart: (t) => {
              if (startedOnce && base > 0) return;
              startedOnce = true;
              opts.onStart?.(t);
            },
          });
          result = await line.done;
        } catch {
          // An engine that throws counts as a failed engine, and the next one takes the line from here. Without this the
          // lesson would wait for a line that never ends.
          result = 'failed';
        }
        if (cancelled || result === 'cancelled') return settle('cancelled');
        if (result === 'ended') return settle('ended');
        // This engine failed. Remember it, and go on from the last word it reached.
        if (engine.name === 'local') {
          localUp = false;
          notify();
        }
        offset = base + (line?.spokenChars() ?? 0);
      }
      settle('ended');
    })();

    return handle;
  }

  return {
    speak,
    cancel: () => current?.cancel(),
    get available() {
      return browser.available || localUp === true;
    },
    status,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setVoice(v) {
      voice = v;
      notify();
    },
    setMuted(m) {
      muted = m;
      local?.setMuted(m);
      browser.setMuted(m);
      notify();
    },
    recheck,
    unlock: () => local?.unlock(),
    audioLocked: () => !!local && voice === 'local' && localUp !== false && local.locked(),
    dispose() {
      if (disposed) return;
      disposed = true;
      if (interval) clearInterval(interval);
      current?.cancel();
      local?.dispose();
      listeners.clear();
    },
  };
}
