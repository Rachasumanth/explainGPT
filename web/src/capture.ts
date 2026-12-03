// Deterministic capture mode for the promo video (PV-5). Dev builds only, and only with `?capture=1`.
//
// The page runs on a virtual clock. Time, timers, animation frames, CSS animations and the speech engines
// advance only when a recorder calls `window.__capture.step(ms)`, so a slow headless renderer still produces
// smooth footage: one step is one frame, however long the frame takes to draw.
//
// Imported first by main.ts and by the viewer entry, so the patched globals are in place before three.js and the
// app read them.

interface Timer {
  id: number;
  at: number;
  seq: number;
  fn: () => void;
  every?: number;
}

export interface CaptureApi {
  /**
   * Advance the virtual clock by `ms` (default one 30 fps frame), run due timers, draw one frame and wait for loads to settle.
   * `draw: false` still runs the frame (animation, lessons, loads) but turns the GL draw calls into no-ops, to get through a
   * stretch nobody will see without paying for the renders.
   */
  step(ms?: number, draw?: boolean): Promise<void>;
  /** Virtual milliseconds since the page started. */
  now(): number;
  /** Frames drawn so far. */
  frames(): number;
}

declare global {
  interface Window {
    __capture?: CaptureApi;
  }
}

// A fixed wall clock in local time, so chat timestamps read 11:42 pm whatever day and zone the video is rebuilt in.
const EPOCH_MS = new Date(2025, 9, 21, 23, 42, 0).getTime();
const PERF_BASE_MS = 1000;
const MAX_TIMERS_PER_STEP = 20000;

function install(): void {
  const realSetTimeout = window.setTimeout.bind(window);
  const RealDate = Date;
  const realFetch = window.fetch.bind(window);

  let t = 0;
  let seq = 0;
  let nextId = 1;
  let frames = 0;
  const timers = new Map<number, Timer>();
  const rafs = new Map<number, FrameRequestCallback>();

  // Work the page started on its own (fetch bodies, image decodes) that has to finish before the next frame.
  let pending = 0;
  let lastActivity = 0;
  const track = <T>(p: Promise<T>): Promise<T> => {
    pending++;
    lastActivity = RealDate.now();
    return p.finally(() => {
      pending--;
      lastActivity = RealDate.now();
    });
  };

  const channel = new MessageChannel();
  const macrotask = (): Promise<void> =>
    new Promise((resolve) => {
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(0);
    });
  const realDelay = (ms: number): Promise<void> => new Promise((resolve) => realSetTimeout(resolve, ms));

  // ---- clocks ----
  Object.defineProperty(performance, 'now', { value: () => PERF_BASE_MS + t, configurable: true });
  class VirtualDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(EPOCH_MS + t);
      else super(...(args as [number]));
    }
    static override now(): number {
      return EPOCH_MS + t;
    }
  }
  window.Date = VirtualDate as unknown as DateConstructor;

  // ---- randomness ----
  // Idle variants, blinks and camera drift draw on Math.random. A seeded generator makes two takes of one recipe play alike.
  let seed = 0x2545f491;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

  // ---- timers ----
  const addTimer = (fn: TimerHandler, ms: number | undefined, every: boolean, args: unknown[]): number => {
    const id = nextId++;
    const delay = Math.max(0, Number(ms) || 0);
    const call = typeof fn === 'function' ? () => (fn as (...a: unknown[]) => void)(...args) : () => undefined;
    timers.set(id, { id, at: t + delay, seq: seq++, fn: call, every: every ? Math.max(1, delay) : undefined });
    return id;
  };
  window.setTimeout = ((fn: TimerHandler, ms?: number, ...args: unknown[]) => addTimer(fn, ms, false, args)) as typeof setTimeout;
  window.setInterval = ((fn: TimerHandler, ms?: number, ...args: unknown[]) => addTimer(fn, ms, true, args)) as typeof setInterval;
  window.clearTimeout = ((id?: number) => void timers.delete(Number(id))) as typeof clearTimeout;
  window.clearInterval = window.clearTimeout as typeof clearInterval;
  window.requestAnimationFrame = (cb) => {
    const id = nextId++;
    rafs.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => void rafs.delete(id);

  const nextDue = (limit: number): Timer | undefined => {
    let best: Timer | undefined;
    for (const x of timers.values()) {
      if (x.at > limit) continue;
      if (!best || x.at < best.at || (x.at === best.at && x.seq < best.seq)) best = x;
    }
    return best;
  };

  // ---- speech: timed captions only, so the lines run on the virtual clock ----
  // Without these the speech module builds neither the local nor the browser engine and falls back to the timer engine.
  for (const name of ['AudioContext', 'webkitAudioContext', 'speechSynthesis']) {
    try {
      Object.defineProperty(window, name, { value: undefined, configurable: true });
      delete (window as unknown as Record<string, unknown>)[name];
    } catch {
      // A property the browser will not let go of stays; the engines then follow their own fallback.
    }
  }

  // ---- loads the page starts itself ----
  window.fetch = ((...a: Parameters<typeof fetch>) => track(realFetch(...a))) as typeof fetch;
  for (const method of ['arrayBuffer', 'blob', 'json', 'text'] as const) {
    const original = Response.prototype[method] as () => Promise<unknown>;
    Object.defineProperty(Response.prototype, method, {
      value: function (this: Response) {
        return track(original.call(this));
      },
      configurable: true,
      writable: true,
    });
  }
  const realBitmap = window.createImageBitmap?.bind(window);
  if (realBitmap) window.createImageBitmap = ((...a: unknown[]) => track((realBitmap as (...x: unknown[]) => Promise<ImageBitmap>)(...a))) as typeof createImageBitmap;

  const settle = async () => {
    await macrotask();
    await macrotask();
    // Pending loads finish in real time. A short quiet period afterwards lets the code that reads them run.
    while (pending > 0 || RealDate.now() - lastActivity < 25) await realDelay(4);
    await macrotask();
  };

  // ---- frames that are run but not drawn ----
  let suppress = false;
  for (const proto of [window.WebGL2RenderingContext?.prototype, window.WebGLRenderingContext?.prototype]) {
    if (!proto) continue;
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) {
      const original = (proto as unknown as Record<string, (...a: unknown[]) => unknown>)[name];
      if (typeof original !== 'function') continue;
      Object.defineProperty(proto, name, {
        value: function (this: unknown, ...a: unknown[]) {
          return suppress ? undefined : original.apply(this, a);
        },
        configurable: true,
        writable: true,
      });
    }
  }

  // ---- CSS animations and transitions ----
  const stepped = new WeakSet<Animation>();
  const stepAnimations = (ms: number) => {
    for (const a of document.getAnimations()) {
      if (!stepped.has(a)) {
        stepped.add(a);
        a.pause();
        a.currentTime = ms;
      } else {
        a.currentTime = Number(a.currentTime ?? 0) + ms;
      }
    }
  };

  const style = document.createElement('style');
  style.textContent = '*{scroll-behavior:auto!important;caret-color:transparent!important}';
  const addStyle = () => document.head.append(style);
  if (document.head) addStyle();
  else document.addEventListener('DOMContentLoaded', addStyle, { once: true });

  async function step(ms = 1000 / 30, draw = true): Promise<void> {
    const target = t + ms;
    let guard = 0;
    for (let due = nextDue(target); due; due = nextDue(target)) {
      if (++guard > MAX_TIMERS_PER_STEP) throw new Error('capture: timer loop did not end');
      t = Math.max(t, due.at);
      if (due.every) {
        due.at += due.every;
        due.seq = seq++;
      } else timers.delete(due.id);
      try {
        due.fn();
      } catch (e) {
        console.error('timer threw', e instanceof Error ? e.message : String(e));
      }
      // Let the promise chains this timer woke run before the next timer fires.
      await macrotask();
    }
    t = target;
    stepAnimations(ms);
    await settle();
    const callbacks = [...rafs.values()];
    rafs.clear();
    suppress = !draw;
    for (const cb of callbacks) {
      try {
        cb(PERF_BASE_MS + t);
      } catch (e) {
        console.error('frame threw', e instanceof Error ? e.message : String(e));
      }
    }
    suppress = false;
    frames++;
    await settle();
  }

  window.__capture = { step, now: () => t, frames: () => frames };
}

if (import.meta.env.DEV && new URLSearchParams(location.search).get('capture') === '1') install();
