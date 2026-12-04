import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { START_GRACE_MS, type SynthLike, type UtteranceLike } from './browser-engine';
import type { LocalEngine } from './local-engine';
import { createSpeech, HEALTH_INTERVAL_MS } from './speech';
import type { EngineResult, SpeakOptions } from './types';

interface FakeLine {
  text: string;
  opts: SpeakOptions;
  spoken: number;
  cancelled: boolean;
  end(r: EngineResult): void;
}

function fakeLocal(up = true) {
  const state = { up, pings: 0, muted: false, unlocked: 0, locked: false, lines: [] as FakeLine[] };
  const engine: LocalEngine = {
    name: 'local',
    voiceName: () => 'Test Voice (Lab)',
    ping: async () => {
      state.pings++;
      return state.up;
    },
    unlock: () => void state.unlocked++,
    locked: () => state.locked,
    setMuted: (m) => void (state.muted = m),
    dispose: () => undefined,
    speak(text, opts = {}) {
      let resolve!: (r: EngineResult) => void;
      const done = new Promise<EngineResult>((r) => (resolve = r));
      const line: FakeLine = { text, opts, spoken: 0, cancelled: false, end: (r) => resolve(r) };
      state.lines.push(line);
      return {
        done,
        mode: () => 'engine',
        spokenChars: () => line.spoken,
        cancel: () => {
          line.cancelled = true;
          resolve('cancelled');
        },
      };
    },
  };
  return { engine, state };
}

class FakeSynth implements SynthLike {
  spoken: UtteranceLike[] = [];
  voices = [{ lang: 'en-US', name: 'x' }];
  speak(u: UtteranceLike) {
    this.spoken.push(u);
  }
  cancel() {}
  getVoices() {
    return this.voices;
  }
  get last() {
    return this.spoken[this.spoken.length - 1]!;
  }
}
const utterance = (text: string): UtteranceLike => ({ text, rate: 1, pitch: 1, lang: '', voice: null, onstart: null, onend: null, onerror: null, onboundary: null });

const text = 'Water moves around the planet in a cycle.';
const flush = () => vi.advanceTimersByTimeAsync(0);

describe('createSpeech engine selection', () => {
  let synth: FakeSynth;
  beforeEach(() => {
    vi.useFakeTimers();
    synth = new FakeSynth();
  });
  afterEach(() => vi.useRealTimers());

  const make = (local: LocalEngine | false, opts: { synth?: SynthLike | null } = {}) =>
    createSpeech({ local, synth: opts.synth === undefined ? synth : opts.synth, makeUtterance: utterance, now: () => Date.now() });

  it('uses the local voice first when the service is up', async () => {
    const { engine, state } = fakeLocal(true);
    const speech = make(engine);
    await flush();
    expect(speech.status()).toMatchObject({ engine: 'local', localReachable: true, browserAvailable: true });
    const line = speech.speak(text, { emotion: 'happy', rate: 1.1 });
    await flush();
    expect(state.lines).toHaveLength(1);
    expect(state.lines[0]!.opts).toMatchObject({ emotion: 'happy', rate: 1.1 });
    expect(synth.spoken).toHaveLength(0);
    expect(line.engine?.()).toBe('local');
    state.lines[0]!.end('ended');
    await expect(line.done).resolves.toBe('ended');
    speech.dispose();
  });

  it('reports the credit of the local voice only while the service is reachable', async () => {
    const up = fakeLocal(true);
    const speech = make(up.engine);
    await flush();
    expect(speech.status().voiceName).toBe('Test Voice (Lab)');
    speech.dispose();
    const down = make(fakeLocal(false).engine);
    await flush();
    expect(down.status().voiceName).toBeUndefined();
  });

  it('goes straight to browser speech when the service is down', async () => {
    const { engine, state } = fakeLocal(false);
    const speech = make(engine);
    await flush();
    expect(speech.status()).toMatchObject({ engine: 'browser', localReachable: false });
    const line = speech.speak(text);
    await flush();
    expect(state.lines).toHaveLength(0);
    expect(synth.spoken).toHaveLength(1);
    expect(line.engine?.()).toBe('browser');
    synth.last.onstart?.({});
    synth.last.onend?.({});
    await expect(line.done).resolves.toBe('ended');
    speech.dispose();
  });

  it('falls back to browser speech when the local line fails, and skips local for the next line', async () => {
    const { engine, state } = fakeLocal(true);
    const speech = make(engine);
    await flush();
    const line = speech.speak(text);
    await flush();
    state.lines[0]!.end('failed');
    await flush();
    expect(synth.spoken).toHaveLength(1);
    expect(synth.last.text).toBe(text);
    expect(speech.status()).toMatchObject({ engine: 'browser', localReachable: false });
    synth.last.onstart?.({});
    synth.last.onend?.({});
    await expect(line.done).resolves.toBe('ended');

    speech.speak('Another line.');
    await flush();
    expect(state.lines).toHaveLength(1);
    expect(synth.spoken).toHaveLength(2);
    speech.dispose();
  });

  it('carries on from the word where the local voice stopped', async () => {
    const { engine, state } = fakeLocal(true);
    const speech = make(engine);
    await flush();
    const starts = vi.fn();
    const words: number[] = [];
    const line = speech.speak(text, { onStart: starts, onWord: (i) => words.push(i) });
    await flush();
    state.lines[0]!.opts.onStart?.(1);
    state.lines[0]!.opts.onWord?.(0, 1);
    state.lines[0]!.opts.onWord?.(6, 2);
    state.lines[0]!.spoken = 6;
    state.lines[0]!.end('failed');
    await flush();
    expect(synth.last.text).toBe('moves around the planet in a cycle.');
    synth.last.onstart?.({});
    synth.last.onboundary?.({ name: 'word', charIndex: 0 });
    synth.last.onboundary?.({ name: 'word', charIndex: 6 });
    // Offsets are in the full line, and the lip sync clock is not reset by the second engine.
    expect(words).toEqual([0, 6, 6, 12]);
    expect(line.spokenChars()).toBe(12);
    expect(starts).toHaveBeenCalledTimes(1);
    synth.last.onend?.({});
    await expect(line.done).resolves.toBe('ended');
    speech.dispose();
  });

  it('ends with timed captions when nothing can speak', async () => {
    const speech = make(false, { synth: null });
    expect(speech.available).toBe(false);
    expect(speech.status().engine).toBe('timer');
    const words: number[] = [];
    const line = speech.speak(text, { onWord: (i) => words.push(i) });
    await flush();
    expect(line.mode()).toBe('timer');
    expect(line.engine?.()).toBe('timer');
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(line.done).resolves.toBe('ended');
    expect(words.length).toBeGreaterThanOrEqual(8);
  });

  it('reports timer as the engine when browser speech never starts', async () => {
    const speech = make(false);
    const line = speech.speak(text);
    await vi.advanceTimersByTimeAsync(START_GRACE_MS + 100);
    expect(line.engine?.()).toBe('timer');
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(line.done).resolves.toBe('ended');
  });

  it('honours the browser voice choice', async () => {
    const { engine, state } = fakeLocal(true);
    const speech = make(engine);
    await flush();
    speech.setVoice('browser');
    expect(speech.status()).toMatchObject({ voice: 'browser', engine: 'browser' });
    speech.speak(text);
    await flush();
    expect(state.lines).toHaveLength(0);
    expect(synth.spoken).toHaveLength(1);
    speech.dispose();
  });

  it('checks the service again every 30 seconds and picks it up when it returns', async () => {
    const { engine, state } = fakeLocal(false);
    const speech = make(engine);
    const seen: string[] = [];
    speech.subscribe((s) => seen.push(s.engine));
    await flush();
    expect(speech.status().localReachable).toBe(false);
    state.up = true;
    await vi.advanceTimersByTimeAsync(HEALTH_INTERVAL_MS + 10);
    expect(state.pings).toBeGreaterThanOrEqual(2);
    expect(speech.status()).toMatchObject({ localReachable: true, engine: 'local' });
    expect(seen).toContain('local');
    speech.speak(text);
    await flush();
    expect(state.lines).toHaveLength(1);
    speech.dispose();
  });

  it('stops checking after dispose', async () => {
    const { engine, state } = fakeLocal(true);
    const speech = make(engine);
    await flush();
    speech.dispose();
    const n = state.pings;
    await vi.advanceTimersByTimeAsync(HEALTH_INTERVAL_MS * 3);
    expect(state.pings).toBe(n);
  });

  it('lets the first line wait briefly for the first health check', async () => {
    const { engine, state } = fakeLocal(true);
    let release!: () => void;
    engine.ping = () => new Promise<boolean>((r) => (release = () => r(true)));
    const speech = make(engine);
    const line = speech.speak(text);
    await vi.advanceTimersByTimeAsync(300);
    expect(state.lines).toHaveLength(0);
    release();
    await flush();
    expect(state.lines).toHaveLength(1);
    line.cancel();
    speech.dispose();
  });

  it('starts the line after a second and a half even if the health check hangs', async () => {
    const { engine, state } = fakeLocal(true);
    engine.ping = () => new Promise<boolean>(() => undefined);
    const speech = make(engine);
    speech.speak(text);
    await vi.advanceTimersByTimeAsync(1400);
    expect(state.lines).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(200);
    // Unknown counts as reachable, and the line falls back by itself if the request fails.
    expect(state.lines).toHaveLength(1);
    state.lines[0]!.end('failed');
    await flush();
    expect(synth.spoken).toHaveLength(1);
    speech.dispose();
  });

  it('cancels the line in flight and resolves it as cancelled', async () => {
    const { engine, state } = fakeLocal(true);
    const speech = make(engine);
    await flush();
    const line = speech.speak(text);
    await flush();
    speech.cancel();
    expect(state.lines[0]!.cancelled).toBe(true);
    await expect(line.done).resolves.toBe('cancelled');
    expect(speech.status().engine).toBe('local');
    speech.dispose();
  });

  it('cancels the previous line when a new one starts', async () => {
    const { engine, state } = fakeLocal(true);
    const speech = make(engine);
    await flush();
    const a = speech.speak('First line.');
    await flush();
    speech.speak('Second line.');
    await flush();
    expect(state.lines[0]!.cancelled).toBe(true);
    await expect(a.done).resolves.toBe('cancelled');
    expect(state.lines).toHaveLength(2);
    speech.dispose();
  });

  it('hands the line to the next engine when the local engine throws instead of failing', async () => {
    const { engine, state } = fakeLocal(true);
    engine.speak = () => {
      throw new Error('no audio context');
    };
    const speech = make(engine);
    await flush();
    const line = speech.speak(text);
    await flush();
    expect(state.lines).toHaveLength(0);
    expect(synth.last.text).toBe(text);
    synth.last.onstart?.({});
    synth.last.onend?.({});
    await expect(line.done).resolves.toBe('ended');
    expect(speech.status().localReachable).toBe(false);
    speech.dispose();
  });

  it('does not leave the wait for the first health check running after a cancel', async () => {
    const { engine } = fakeLocal(true);
    engine.ping = () => new Promise<boolean>((r) => setTimeout(() => r(true), 1400));
    const speech = make(engine);
    const line = speech.speak(text);
    line.cancel();
    await vi.advanceTimersByTimeAsync(1450);
    // Only the 30 second health check is left.
    expect(vi.getTimerCount()).toBe(1);
    speech.dispose();
  });

  it('does not start an engine for a line cancelled while the check was pending', async () => {
    const { engine, state } = fakeLocal(true);
    engine.ping = () => new Promise<boolean>(() => undefined);
    const speech = make(engine);
    const line = speech.speak(text);
    line.cancel();
    await vi.advanceTimersByTimeAsync(2000);
    expect(state.lines).toHaveLength(0);
    expect(synth.spoken).toHaveLength(0);
    await expect(line.done).resolves.toBe('cancelled');
    speech.dispose();
  });

  it('reports a locked audio context only for the local voice that is in use (RS-9)', async () => {
    const { engine, state } = fakeLocal();
    const speech = make(engine);
    await speech.recheck();
    expect(speech.audioLocked()).toBe(false);
    state.locked = true;
    expect(speech.audioLocked()).toBe(true);
    speech.setVoice('browser');
    expect(speech.audioLocked()).toBe(false);
    speech.dispose();
  });

  it('passes mute and unlock through', async () => {
    const { engine, state } = fakeLocal(true);
    const speech = make(engine);
    speech.setMuted(true);
    speech.unlock();
    expect(state.muted).toBe(true);
    expect(state.unlocked).toBe(1);
    expect(speech.status().muted).toBe(true);
    speech.dispose();
  });

  it('resolves empty text without touching an engine', async () => {
    const { engine, state } = fakeLocal(true);
    const speech = make(engine);
    await flush();
    const line = speech.speak('  ');
    await expect(line.done).resolves.toBe('ended');
    expect(state.lines).toHaveLength(0);
    speech.dispose();
  });

  it('tells subscribers once per change', async () => {
    const { engine } = fakeLocal(true);
    const speech = make(engine);
    const fn = vi.fn();
    const off = speech.subscribe(fn);
    speech.setMuted(true);
    speech.setMuted(true);
    expect(fn).toHaveBeenCalledTimes(1);
    off();
    speech.setMuted(false);
    expect(fn).toHaveBeenCalledTimes(1);
    speech.dispose();
  });
});
