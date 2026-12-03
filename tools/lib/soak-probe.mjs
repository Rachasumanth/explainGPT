// Page side of the soak test. `installProbe` runs in the browser before the app (evaluateOnNewDocument), wraps the timer,
// frame and listener APIs so leftovers can be listed with the file that created them, and records unhandled rejections.
// `summarizeTimers` and `growth` are plain functions the node side uses to judge a run.

export function installProbe() {
  const state = {
    intervals: new Map(),
    timeouts: new Map(),
    frames: new Map(),
    listeners: new Map(),
    rejections: [],
    contexts: [],
    clock: () => performance.now(),
  };
  window.__soak = state;

  // The two frames above this one are the wrapper and the caller, the next ones name the app file.
  const site = () =>
    (new Error().stack || '')
      .split('\n')
      .slice(3, 6)
      .map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+/g, '').replace(/\?t=\d+/g, ''))
      .filter((l) => !l.includes('/@vite/') && !l.includes('node_modules'))
      .slice(0, 2)
      .join(' < ');

  const nativeSetTimeout = window.setTimeout.bind(window);
  const nativeClearTimeout = window.clearTimeout.bind(window);
  const nativeSetInterval = window.setInterval.bind(window);
  const nativeClearInterval = window.clearInterval.bind(window);
  const nativeRaf = window.requestAnimationFrame.bind(window);
  const nativeCaf = window.cancelAnimationFrame.bind(window);

  window.setTimeout = (fn, ms = 0, ...args) => {
    if (typeof fn !== 'function') return nativeSetTimeout(fn, ms, ...args);
    const where = site();
    const id = nativeSetTimeout(() => {
      state.timeouts.delete(id);
      fn(...args);
    }, ms);
    state.timeouts.set(id, { site: where, delay: Number(ms) || 0, at: performance.now() });
    return id;
  };
  window.clearTimeout = (id) => {
    state.timeouts.delete(id);
    nativeClearTimeout(id);
  };
  window.setInterval = (fn, ms = 0, ...args) => {
    if (typeof fn !== 'function') return nativeSetInterval(fn, ms, ...args);
    const id = nativeSetInterval(fn, ms, ...args);
    state.intervals.set(id, { site: site(), delay: Number(ms) || 0 });
    return id;
  };
  window.clearInterval = (id) => {
    state.intervals.delete(id);
    nativeClearInterval(id);
  };
  window.requestAnimationFrame = (cb) => {
    const where = site();
    const id = nativeRaf((t) => {
      state.frames.delete(id);
      cb(t);
    });
    state.frames.set(id, { site: where });
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    state.frames.delete(id);
    nativeCaf(id);
  };

  // Listeners on the global targets are the ones that outlive a lesson. Others go with their element.
  const globals = new Set([window, document, document.documentElement, document.body].filter(Boolean));
  const nativeAdd = EventTarget.prototype.addEventListener;
  const nativeRemove = EventTarget.prototype.removeEventListener;
  const keyOf = (t, type, capture) => `${t === window ? 'window' : t === document ? 'document' : 'element'}:${type}:${capture ? 'capture' : 'bubble'}`;
  const captureOf = (o) => (typeof o === 'boolean' ? o : !!o?.capture);
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (listener && (globals.has(this) || this === window)) {
      const key = keyOf(this, type, captureOf(options));
      const entry = state.listeners.get(key) ?? { set: new Set(), site: site() };
      entry.set.add(listener);
      state.listeners.set(key, entry);
    }
    return nativeAdd.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    if (listener) state.listeners.get(keyOf(this, type, captureOf(options)))?.set.delete(listener);
    return nativeRemove.call(this, type, listener, options);
  };

  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    state.rejections.push(r instanceof Error ? `${r.name}: ${r.message}` : String(r));
  });

  const NativeCtx = window.AudioContext;
  if (NativeCtx) {
    window.AudioContext = class extends NativeCtx {
      constructor(...a) {
        super(...a);
        state.contexts.push(this);
      }
    };
  }
}

/** Runs in the page: what is alive right now. */
export function readProbe() {
  const s = window.__soak;
  const now = performance.now();
  const group = (map, pick) => {
    const out = {};
    for (const v of map.values()) {
      const k = pick(v);
      out[k] = (out[k] ?? 0) + 1;
    }
    return out;
  };
  const listeners = {};
  for (const [k, v] of s.listeners) if (v.set.size) listeners[k] = v.set.size;
  const r = window.__explain?.renderer;
  let sceneObjects = 0;
  window.__explain?.scene?.traverse(() => sceneObjects++);
  return {
    intervals: group(s.intervals, (v) => `${v.site} @${v.delay}ms`),
    timeouts: [...s.timeouts.values()].map((t) => ({ site: t.site, delay: t.delay, remaining: Math.round(t.delay - (now - t.at)) })),
    frames: group(s.frames, (v) => v.site),
    listeners,
    rejections: [...s.rejections],
    audio: s.contexts.map((c) => c.state),
    speaking: !!(window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)),
    gpu: r ? { geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs?.length ?? 0 } : null,
    sceneObjects,
    domNodes: document.getElementsByTagName('*').length,
  };
}

/** Timers that are still alive and more than `minMs` from firing, grouped by creation site. */
export function summarizeTimers(probe, minMs = 1000) {
  const out = {};
  for (const t of probe.timeouts) {
    if (t.remaining < minMs) continue;
    out[t.site] = (out[t.site] ?? 0) + 1;
  }
  return out;
}

/** Entries of `after` that are new or bigger than in `before`. Both are plain count maps. */
export function growth(before, after) {
  const out = {};
  for (const [k, n] of Object.entries(after)) {
    const d = n - (before[k] ?? 0);
    if (d > 0) out[k] = d;
  }
  return out;
}
