import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readAmplitude, setAmplitudeSource } from './amplitude';
import { FakeAudioContext, fakeVoiceFetch, type FakeReply, type FakeRequest } from './fake-audio';
import { createLocalEngine, UNLOCK_WAIT_MS } from './local-engine';

const text = 'Water moves around the planet.';
// "Water" at 0, "moves" at 6, "around" at 12, "the" at 19, "planet" at 23.
const times = '[[0,0],[6,350],[12,700],[19,1000],[23,1300]]';

function setup(reply?: (r: FakeRequest, n: number) => FakeReply, opts: { suspended?: boolean; gestures?: EventTarget | null } = {}) {
  const ctx = new FakeAudioContext({ suspended: opts.suspended });
  const net = fakeVoiceFetch(reply ?? (() => ({ ms: 2000, wordTimes: times })));
  const engine = createLocalEngine({
    fetch: net.fetch,
    createContext: () => ctx,
    now: () => Date.now(),
    gestureTarget: opts.gestures ?? null,
  });
  return { ctx, net, engine };
}

describe('local engine', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    setAmplitudeSource(null);
    vi.useRealTimers();
  });

  it('posts text, emotion and speed to the service', async () => {
    const { engine, net } = setup();
    const line = engine.speak(text, { emotion: 'happy', rate: 1.2 });
    await vi.advanceTimersByTimeAsync(10);
    expect(net.requests[0]!.url).toBe('/tts/synthesize');
    expect(net.requests[0]!.body).toEqual({ text, emotion: 'happy', speed: 1.2 });
    line.cancel();
  });

  it('fires onStart when the audio starts and word events at the reported times', async () => {
    const { engine } = setup();
    const t0 = Date.now();
    const starts: number[] = [];
    const words: Array<[number, number]> = [];
    const line = engine.speak(text, { onStart: (t) => starts.push(t - t0), onWord: (i, t) => words.push([i, t - t0]) });
    await vi.advanceTimersByTimeAsync(5000);
    await expect(line.done).resolves.toBe('ended');
    expect(starts).toHaveLength(1);
    expect(words.map((w) => w[0])).toEqual([0, 6, 12, 19, 23]);
    expect(line.mode()).toBe('engine');
    // Each word lands within a frame or two of start + reported time.
    const start = starts[0]!;
    words.forEach(([, t], k) => expect(Math.abs(t - (start + [0, 350, 700, 1000, 1300][k]!))).toBeLessThanOrEqual(40));
  });

  it('ends when the audio ends, not before', async () => {
    const { engine } = setup();
    const line = engine.speak(text);
    let result: string | undefined;
    void line.done.then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(1500);
    expect(result).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1000);
    expect(result).toBe('ended');
  });

  it('spreads words over the real audio length when the service sends no times', async () => {
    const { engine } = setup(() => ({ ms: 3000 }));
    const t0 = Date.now();
    const words: Array<[number, number]> = [];
    const starts: number[] = [];
    const line = engine.speak(text, { onStart: (t) => starts.push(t - t0), onWord: (i, t) => words.push([i, t - t0]) });
    await vi.advanceTimersByTimeAsync(6000);
    await expect(line.done).resolves.toBe('ended');
    expect(line.mode()).toBe('engine-timed');
    expect(words.map((w) => w[0])).toEqual([0, 6, 12, 19, 23]);
    const last = words[words.length - 1]![1] - starts[0]!;
    expect(last).toBeGreaterThan(1500);
    expect(last).toBeLessThan(3000);
  });

  it('ignores a malformed word time header', async () => {
    const { engine } = setup(() => ({ ms: 1500, wordTimes: '{"not":"an array"}' }));
    const words: number[] = [];
    const line = engine.speak(text, { onWord: (i) => words.push(i) });
    await vi.advanceTimersByTimeAsync(3000);
    await expect(line.done).resolves.toBe('ended');
    expect(line.mode()).toBe('engine-timed');
    expect(words).toHaveLength(5);
  });

  it('reads loudness from the playing audio and clears it afterwards', async () => {
    const { engine, ctx } = setup();
    ctx.sampleValue = 0.2;
    const line = engine.speak(text);
    await vi.advanceTimersByTimeAsync(1000);
    expect(readAmplitude()).toBeGreaterThan(0.7);
    ctx.sampleValue = 0.01;
    expect(readAmplitude()).toBeLessThan(0.06);
    await vi.advanceTimersByTimeAsync(2000);
    await line.done;
    expect(readAmplitude()).toBeNull();
  });

  it('mutes at the master gain but keeps the analyser level', async () => {
    const { engine, ctx } = setup();
    const line = engine.speak(text);
    await vi.advanceTimersByTimeAsync(100);
    engine.setMuted(true);
    expect(ctx.gains[0]!.gain.value).toBe(0);
    expect(readAmplitude()).not.toBeNull();
    line.cancel();
  });

  describe('cancel (LV-8)', () => {
    it('stops the audio at once and reports the characters already spoken', async () => {
      const { engine, ctx } = setup();
      const words: number[] = [];
      const line = engine.speak(text, { onWord: (i) => words.push(i) });
      await vi.advanceTimersByTimeAsync(900);
      expect(ctx.sources[0]!.playing).toBe(true);
      const before = Date.now();
      line.cancel();
      expect(Date.now() - before).toBeLessThan(100);
      expect(ctx.sources[0]!.stoppedAt).not.toBeNull();
      expect(ctx.sources[0]!.playing).toBe(false);
      await expect(line.done).resolves.toBe('cancelled');
      expect(line.spokenChars()).toBe(12);
      await vi.advanceTimersByTimeAsync(3000);
      expect(words).toEqual([0, 6, 12]);
    });

    it('aborts a request that is still in flight', async () => {
      let open!: () => void;
      const gate = new Promise<void>((r) => (open = r));
      const { engine, net, ctx } = setup(() => ({ ms: 1000, gate }));
      const line = engine.speak(text);
      await vi.advanceTimersByTimeAsync(50);
      line.cancel();
      expect(net.requests[0]!.signal?.aborted).toBe(true);
      open();
      await vi.advanceTimersByTimeAsync(50);
      expect(ctx.sources).toHaveLength(0);
      await expect(line.done).resolves.toBe('cancelled');
    });

    it('does nothing when cancelled twice', async () => {
      const { engine } = setup();
      const line = engine.speak(text);
      line.cancel();
      line.cancel();
      await expect(line.done).resolves.toBe('cancelled');
    });
  });

  describe('long lines (LV-9)', () => {
    const sentence = (n: number) => `Sentence number ${n} says something about the water cycle and how it moves. `;
    const long = Array.from({ length: 8 }, (_, i) => sentence(i + 1)).join('').trim();

    it('requests sentence by sentence and plays the first before the rest are ready', async () => {
      expect(long.length).toBeGreaterThan(300);
      let openSecond!: () => void;
      const second = new Promise<void>((r) => (openSecond = r));
      const { engine, net, ctx } = setup((_r, n) => ({ ms: 1500, gate: n === 1 ? second : undefined }));
      const starts: number[] = [];
      const words: number[] = [];
      const line = engine.speak(long, { onStart: (t) => starts.push(t), onWord: (i) => words.push(i) });
      await vi.advanceTimersByTimeAsync(200);
      expect(net.requests.length).toBe(2);
      expect(net.requests[0]!.body!.text).toBe(sentence(1).trim());
      expect(ctx.sources).toHaveLength(1);
      expect(starts).toHaveLength(1);
      expect(ctx.sources[0]!.playing || ctx.sources[0]!.startedAt! > ctx.currentTime).toBe(true);
      openSecond();
      await vi.advanceTimersByTimeAsync(20_000);
      await expect(line.done).resolves.toBe('ended');
      expect(net.requests.length).toBe(8);
      for (const r of net.requests) expect(r.body!.text.length).toBeLessThanOrEqual(300);
      expect(ctx.sources).toHaveLength(8);
      // Chunks play back to back with no overlap.
      for (let i = 1; i < 8; i++) expect(ctx.sources[i]!.startedAt!).toBeGreaterThanOrEqual(ctx.sources[i - 1]!.startedAt! + 1.5 - 1e-6);
      // Estimated words are spread, and char indexes are absolute in the whole line.
      expect(Math.max(...words)).toBeGreaterThan(long.length - 80);
      expect([...words].sort((a, b) => a - b)).toEqual(words);
    });

    it('carries the real word offsets of a later sentence into the whole line', async () => {
      const { engine } = setup(() => ({ ms: 1000, wordTimes: '[[0,0],[9,500]]' }));
      const words: number[] = [];
      const line = engine.speak(long, { onWord: (i) => words.push(i) });
      await vi.advanceTimersByTimeAsync(20_000);
      await line.done;
      const secondStart = long.indexOf('Sentence number 2');
      expect(words).toContain(secondStart);
      expect(words).toContain(secondStart + 9);
    });
  });

  describe('failure', () => {
    it('reports failed on an HTTP error, without playing anything', async () => {
      const { engine, ctx } = setup(() => ({ status: 500 }));
      const line = engine.speak(text);
      await vi.advanceTimersByTimeAsync(100);
      await expect(line.done).resolves.toBe('failed');
      expect(ctx.sources).toHaveLength(0);
    });

    it('reports failed when the service is unreachable', async () => {
      const { engine } = setup(() => ({ fail: true }));
      const line = engine.speak(text);
      await vi.advanceTimersByTimeAsync(100);
      await expect(line.done).resolves.toBe('failed');
    });

    it('reports failed when the audio cannot be decoded', async () => {
      const { engine } = setup(() => ({ ms: 0 }));
      const line = engine.speak(text);
      await vi.advanceTimersByTimeAsync(100);
      await expect(line.done).resolves.toBe('failed');
    });

    it('stops and reports failed, with the position, when a later sentence fails', async () => {
      const long = Array.from({ length: 6 }, (_, i) => `Sentence number ${i + 1} says something about the water cycle and more. `).join('').trim();
      const { engine, ctx } = setup((_r, n) => (n === 1 ? { status: 500 } : { ms: 1500 }));
      const words: number[] = [];
      const line = engine.speak(long, { onWord: (i) => words.push(i) });
      await vi.advanceTimersByTimeAsync(5000);
      await expect(line.done).resolves.toBe('failed');
      expect(ctx.sources.every((s) => !s.playing)).toBe(true);
      expect(line.spokenChars()).toBe(words[words.length - 1] ?? 0);
    });

    it('resolves empty text without a request', async () => {
      const { engine, net } = setup();
      const line = engine.speak('   ');
      await expect(line.done).resolves.toBe('ended');
      expect(net.requests).toHaveLength(0);
    });
  });

  describe('autoplay unlock (LV-7)', () => {
    it('waits for the first gesture and then plays the pending line', async () => {
      const gestures = new EventTarget();
      const { engine, ctx } = setup(undefined, { suspended: true, gestures });
      const starts: number[] = [];
      const line = engine.speak(text, { onStart: (t) => starts.push(t) });
      await vi.advanceTimersByTimeAsync(1000);
      expect(ctx.sources).toHaveLength(0);
      expect(starts).toHaveLength(0);

      ctx.allow();
      gestures.dispatchEvent(new Event('keydown'));
      await vi.advanceTimersByTimeAsync(200);
      expect(ctx.state).toBe('running');
      expect(ctx.sources).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(4000);
      await expect(line.done).resolves.toBe('ended');
      expect(starts).toHaveLength(1);
    });

    it('stops listening once the context runs', async () => {
      const gestures = new EventTarget();
      const add = vi.spyOn(gestures, 'addEventListener');
      const remove = vi.spyOn(gestures, 'removeEventListener');
      const { ctx } = setup(undefined, { suspended: true, gestures });
      const engine = createLocalEngine({ createContext: () => ctx, gestureTarget: gestures, fetch: fakeVoiceFetch().fetch });
      expect(add).toHaveBeenCalled();
      ctx.allow();
      gestures.dispatchEvent(new Event('pointerdown'));
      await vi.advanceTimersByTimeAsync(10);
      expect(remove).toHaveBeenCalled();
      engine.dispose();
    });

    it('stops polling for the unlock as soon as the line is cancelled', async () => {
      const { engine } = setup(undefined, { suspended: true });
      const line = engine.speak(text);
      await vi.advanceTimersByTimeAsync(300);
      line.cancel();
      await vi.advanceTimersByTimeAsync(100);
      // Nothing of the line is left: no poll, no fetch timeout, no tick.
      expect(vi.getTimerCount()).toBe(0);
      await expect(line.done).resolves.toBe('cancelled');
    });

    it('gives the line to the next engine when no gesture comes', async () => {
      const { engine } = setup(undefined, { suspended: true });
      const line = engine.speak(text);
      await vi.advanceTimersByTimeAsync(UNLOCK_WAIT_MS + 200);
      await expect(line.done).resolves.toBe('failed');
    });
  });

  it('closes the audio context on dispose', async () => {
    const { engine, ctx } = setup();
    const line = engine.speak(text);
    await vi.advanceTimersByTimeAsync(100);
    engine.dispose();
    expect(ctx.closed).toBe(true);
    await expect(line.done).resolves.toBe('cancelled');
  });

  describe('ping', () => {
    it('is true when /health answers', async () => {
      const { engine } = setup();
      await expect(engine.ping()).resolves.toBe(true);
    });
    it('keeps the voice credit that /health reports', async () => {
      const engine = createLocalEngine({ fetch: (async () => new Response('{"ok":true,"voiceName":"Jenny (Dioco)"}')) as typeof fetch, gestureTarget: null });
      expect(engine.voiceName()).toBeUndefined();
      await engine.ping();
      expect(engine.voiceName()).toBe('Jenny (Dioco)');
    });
    it('is false when the service is down', async () => {
      const engine = createLocalEngine({
        fetch: (async () => {
          throw new TypeError('refused');
        }) as typeof fetch,
        gestureTarget: null,
      });
      await expect(engine.ping()).resolves.toBe(false);
    });
    it('is false when the proxy answers with an error page', async () => {
      const engine = createLocalEngine({ fetch: (async () => new Response('bad gateway', { status: 502 })) as typeof fetch, gestureTarget: null });
      await expect(engine.ping()).resolves.toBe(false);
    });
    it('is false when something else answers on the port', async () => {
      const engine = createLocalEngine({ fetch: (async () => new Response('{"hello":1}', { status: 200 })) as typeof fetch, gestureTarget: null });
      await expect(engine.ping()).resolves.toBe(false);
    });
  });
});
