import { z } from 'zod';
import { levelFromRms, rms, setAmplitudeSource } from './amplitude';
import { splitForSynthesis, type TextChunk } from './chunk';
import { estimateTotalMs, estimateWords } from './timing';
import type { EngineLine, EngineResult, SpeakOptions, SpeechEngine, SpeechMode } from './types';

// The part of Web Audio this module uses, so tests can fake it.
export interface AudioBufferLike {
  duration: number;
}
export interface AudioNodeLike {
  connect(to: unknown): unknown;
  disconnect?(): void;
}
export interface SourceLike extends AudioNodeLike {
  buffer: AudioBufferLike | null;
  onended: (() => void) | null;
  start(when?: number): void;
  stop(when?: number): void;
}
export interface GainLike extends AudioNodeLike {
  gain: { value: number };
}
export interface AnalyserLike extends AudioNodeLike {
  fftSize: number;
  getFloatTimeDomainData(into: Float32Array): void;
}
export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: unknown;
  resume(): Promise<void>;
  /** Releases the audio hardware. Optional so test doubles stay small. */
  close?(): Promise<void>;
  decodeAudioData(data: ArrayBuffer): Promise<AudioBufferLike>;
  createBufferSource(): SourceLike;
  createGain(): GainLike;
  createAnalyser(): AnalyserLike;
}

export interface LocalDeps {
  /** Where the dev server proxies the voice service. */
  baseUrl?: string;
  fetch?: typeof fetch;
  createContext?: () => AudioContextLike;
  now?: () => number;
  /** The cloud voice can be cold, so its health check gets longer than the local one. */
  pingTimeoutMs?: number;
  /** Where to listen for the first user gesture. `null` turns the unlock listeners off. */
  gestureTarget?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> | null;
}

export interface LocalEngine extends SpeechEngine {
  /** True when the service answers /health. */
  ping(): Promise<boolean>;
  /** Credit line of the voice (the Jenny license asks for it), from the last good /health. */
  voiceName(): string | undefined;
  unlock(): void;
  /** True while the browser keeps the AudioContext from playing. iOS also sets it back after a call or a tab switch. */
  locked(): boolean;
  setMuted(muted: boolean): void;
  dispose(): void;
}

const FETCH_TIMEOUT_MS = 20_000;
const PING_TIMEOUT_MS = 1500;
// How long a line waits for the first click or key press before the next engine takes it (LV-7).
export const UNLOCK_WAIT_MS = 3000;
const TICK_MS = 16;
// Small lead so the first sample is not scheduled in the past.
const LEAD_S = 0.03;
const GESTURES = ['pointerdown', 'pointerup', 'keydown', 'touchend'] as const;

const wordTimesSchema = z.array(z.tuple([z.number().int().min(0), z.number().min(0)])).max(4000);
// The credit is shown in the settings, as text only.
const healthSchema = z.object({ ok: z.literal(true), voiceName: z.string().trim().min(1).max(80).optional() });

function parseWordTimes(header: string | null, textLength: number): Array<[number, number]> | null {
  if (!header || header.length > 64_000) return null;
  try {
    const parsed = wordTimesSchema.safeParse(JSON.parse(header));
    if (!parsed.success || parsed.data.length === 0) return null;
    const words = parsed.data.filter(([c]) => c < textLength);
    return words.length ? words : null;
  } catch {
    // A damaged header only costs the exact word times: the words are then spread over the audio length.
    return null;
  }
}

interface Loaded {
  chunk: TextChunk;
  buffer: AudioBufferLike;
  /** [charIndex in chunk, startMs]. Null when the service gave none. */
  words: Array<[number, number]> | null;
}

interface Scheduled {
  at: number;
  run: (lateMs: number) => void;
}

function defaultContext(): AudioContextLike {
  const Ctor = (globalThis as { AudioContext?: new () => AudioContextLike; webkitAudioContext?: new () => AudioContextLike });
  const C = Ctor.AudioContext ?? Ctor.webkitAudioContext;
  if (!C) throw new Error('no AudioContext');
  return new C();
}

export function createLocalEngine(deps: LocalDeps = {}): LocalEngine {
  const base = (deps.baseUrl ?? '/tts').replace(/\/$/, '');
  const fetchFn = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const now = deps.now ?? (() => performance.now());
  const makeContext = deps.createContext ?? defaultContext;

  let ctx: AudioContextLike | null = null;
  let analyser: AnalyserLike | null = null;
  let master: GainLike | null = null;
  let muted = false;
  let active: EngineLine | null = null;
  let disposed = false;
  let credit: string | undefined;

  function context(): AudioContextLike {
    if (ctx) return ctx;
    ctx = makeContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    // The analyser sits before the master gain so the mouth keeps moving while the sound is muted.
    analyser.connect(master);
    master.connect(ctx.destination);
    return ctx;
  }

  const samples = new Float32Array(512);
  function level(): number {
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(samples);
    return levelFromRms(rms(samples));
  }

  // LV-7: browsers keep the context suspended until the first gesture.
  const target = deps.gestureTarget === undefined ? (typeof window !== 'undefined' ? window : null) : deps.gestureTarget;
  let listening = false;
  const onGesture = () => unlock();
  function stopListening() {
    if (!listening || !target) return;
    listening = false;
    for (const g of GESTURES) target.removeEventListener(g, onGesture, true);
  }
  function unlock() {
    if (disposed) return;
    let c: AudioContextLike;
    try {
      c = context();
    } catch {
      // No Web Audio here. Lines then fail over to the next engine when they try to play.
      return;
    }
    if (c.state === 'running') return stopListening();
    c.resume().then(
      () => {
        if (c.state === 'running') stopListening();
      },
      // Not allowed yet. The next click or key press tries again.
      () => undefined,
    );
  }
  if (target) {
    listening = true;
    for (const g of GESTURES) target.addEventListener(g, onGesture, true);
  }

  async function waitRunning(c: AudioContextLike, ms: number, stop: () => boolean): Promise<boolean> {
    if (c.state === 'running') return true;
    // A refused resume is the "locked" case the loop below waits out.
    void c.resume().catch(() => undefined);
    const until = Date.now() + ms;
    // A cancelled line stops polling at once instead of keeping a timer for the rest of the wait.
    while (!stop() && Date.now() < until) {
      await new Promise((r) => setTimeout(r, 50));
      if (c.state === 'running') return true;
    }
    return c.state === 'running';
  }

  async function ping(): Promise<boolean> {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), deps.pingTimeoutMs ?? PING_TIMEOUT_MS);
    try {
      const res = await fetchFn(`${base}/health`, { signal: ac.signal });
      if (!res.ok) return false;
      const health = healthSchema.safeParse(await res.json());
      if (health.success) credit = health.data.voiceName;
      return health.success;
    } catch {
      // Refused, timed out or not JSON: the service is not usable.
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  function speak(text: string, opts: SpeakOptions = {}): EngineLine {
    const chunks = splitForSynthesis(text);
    const abort = new AbortController();
    const rate = opts.rate ?? 1;
    let settled = false;
    let spoken = 0;
    let mode: SpeechMode = 'engine';
    let resolve!: (r: EngineResult) => void;
    const done = new Promise<EngineResult>((r) => (resolve = r));
    const sources: SourceLike[] = [];
    const events: Scheduled[] = [];
    let nextEvent = 0;
    let allScheduled = false;
    let endAt = 0;
    let tick: ReturnType<typeof setInterval> | null = null;

    const finish = (result: EngineResult) => {
      if (settled) return;
      settled = true;
      if (tick) clearInterval(tick);
      abort.abort();
      // Stopping right away keeps cancel well inside the 100 ms of LV-8.
      for (const s of sources) {
        s.onended = null;
        try {
          s.stop();
        } catch {
          // already stopped
        }
        s.disconnect?.();
      }
      if (active === handle) {
        active = null;
        setAmplitudeSource(null);
      }
      resolve(result);
    };

    const handle: EngineLine = {
      done,
      mode: () => mode,
      spokenChars: () => spoken,
      cancel: () => finish('cancelled'),
    };

    if (chunks.length === 0) {
      queueMicrotask(() => finish('ended'));
      return handle;
    }

    active = handle;
    setAmplitudeSource(level);

    // Requests go one at a time, in order, but without waiting for playback, so the next sentence is
    // ready by the time the first one ends.
    async function load(chunk: TextChunk): Promise<Loaded> {
      const c = context();
      const timer = setTimeout(() => abort.abort(), FETCH_TIMEOUT_MS);
      try {
        const res = await fetchFn(`${base}/synthesize`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text: chunk.text, emotion: opts.emotion, speed: rate }),
          signal: abort.signal,
        });
        if (!res.ok) throw new Error(`voice service ${res.status}`);
        const words = parseWordTimes(res.headers.get('x-word-times'), chunk.text.length);
        const buffer = await c.decodeAudioData(await res.arrayBuffer());
        return { chunk, buffer, words };
      } finally {
        clearTimeout(timer);
      }
    }
    let prev: Promise<unknown> = Promise.resolve();
    const loading = chunks.map((chunk) => {
      const p = prev.then(() => (settled ? Promise.reject(new Error('cancelled')) : load(chunk)));
      // `prev` keeps the chain going after a failed chunk, and the second catch marks `p` as handled: its failure is
      // reported through `play`, which awaits it.
      prev = p.catch(() => undefined);
      p.catch(() => undefined);
      return p;
    });

    const word = (charIndex: number, lateMs: number) => {
      spoken = charIndex;
      opts.onWord?.(charIndex, now() - lateMs);
    };

    function schedule(c: AudioContextLike, loaded: Loaded, when: number, first: boolean) {
      const src = c.createBufferSource();
      src.buffer = loaded.buffer;
      src.connect(analyser!);
      src.start(when);
      sources.push(src);
      if (first) events.push({ at: when, run: (late) => opts.onStart?.(now() - late) });
      const { chunk } = loaded;
      let words = loaded.words;
      if (words) {
        mode = 'engine';
      } else {
        // No times from the service: spread the words over the real length of the audio.
        mode = 'engine-timed';
        const est = estimateWords(chunk.text, rate);
        const total = estimateTotalMs(est) || 1;
        const scale = (loaded.buffer.duration * 1000) / total;
        words = est.map((w) => [w.start, w.startMs * scale]);
      }
      for (const [ci, ms] of words) {
        events.push({ at: when + ms / 1000, run: (late) => word(chunk.start + ci, late) });
      }
      events.sort((a, b) => a.at - b.at);
    }

    async function play() {
      let nextAt = 0;
      for (let i = 0; i < loading.length; i++) {
        const loaded = await loading[i]!;
        if (settled) return;
        const c = context();
        if (i === 0 && !(await waitRunning(c, UNLOCK_WAIT_MS, () => settled))) throw new Error('audio locked');
        if (settled) return;
        const when = Math.max(c.currentTime + LEAD_S, nextAt);
        schedule(c, loaded, when, i === 0);
        nextAt = when + loaded.buffer.duration;
      }
      endAt = nextAt;
      allScheduled = true;
    }

    // One loop drives word events, amplitude readers and the end of the line from the audio clock.
    tick = setInterval(() => {
      if (settled || !ctx) return;
      const t = ctx.currentTime;
      while (nextEvent < events.length && events[nextEvent]!.at <= t) {
        const e = events[nextEvent++]!;
        e.run(Math.max(0, (t - e.at) * 1000));
      }
      if (allScheduled && t >= endAt && nextEvent >= events.length) finish('ended');
    }, TICK_MS);

    // A chunk that did not load, decode or play ends the line as failed, and the speech layer moves to the next engine.
    play().catch(() => finish('failed'));
    return handle;
  }

  return {
    name: 'local',
    speak,
    ping,
    voiceName: () => credit,
    unlock,
    locked: () => !ctx || ctx.state !== 'running',
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 1;
    },
    dispose() {
      disposed = true;
      stopListening();
      active?.cancel();
      // The browser allows only a few audio contexts per page, and a leaked one keeps the output device open.
      const c = ctx;
      ctx = null;
      analyser = null;
      master = null;
      c?.close?.().catch(() => undefined);
    },
  };
}
