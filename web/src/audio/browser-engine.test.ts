import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBrowserEngine, NO_VOICES_GRACE_MS, pickVoice, START_GRACE_MS, VOICES_WAIT_MS, type SynthLike, type UtteranceLike } from './browser-engine';

class FakeSynth implements SynthLike {
  spoken: UtteranceLike[] = [];
  cancels = 0;
  voices: Array<{ lang: string; name: string; localService?: boolean }> = [];
  speak(u: UtteranceLike) {
    this.spoken.push(u);
  }
  cancel() {
    this.cancels++;
  }
  getVoices() {
    return this.voices;
  }
  get last() {
    return this.spoken[this.spoken.length - 1]!;
  }
}

/** Chrome: no voices until `voiceschanged`. */
class LazyVoiceSynth extends FakeSynth {
  private listeners = new Set<() => void>();
  addEventListener(_t: 'voiceschanged', fn: () => void) {
    this.listeners.add(fn);
  }
  removeEventListener(_t: 'voiceschanged', fn: () => void) {
    this.listeners.delete(fn);
  }
  loadVoices(voices: FakeSynth['voices']) {
    this.voices = voices;
    for (const fn of [...this.listeners]) fn();
  }
  get listenerCount() {
    return this.listeners.size;
  }
}

function utterance(text: string): UtteranceLike {
  return { text, rate: 1, pitch: 1, lang: '', voice: null, onstart: null, onend: null, onerror: null, onboundary: null };
}

const text = 'Water moves around the planet in a cycle.';

describe('browser engine', () => {
  let synth: FakeSynth;
  beforeEach(() => {
    vi.useFakeTimers();
    synth = new FakeSynth();
  });
  afterEach(() => vi.useRealTimers());

  const make = (s: SynthLike | null = synth) => createBrowserEngine({ synth: s, makeUtterance: utterance, now: () => Date.now() });

  it('passes engine word boundaries through and resolves on end', async () => {
    const words: number[] = [];
    const s = make().speak(text, { onWord: (i) => words.push(i) });
    synth.last.onstart?.({});
    synth.last.onboundary?.({ name: 'word', charIndex: 0 });
    synth.last.onboundary?.({ name: 'word', charIndex: 6 });
    synth.last.onboundary?.({ name: 'sentence', charIndex: 20 });
    expect(words).toEqual([0, 6]);
    expect(s.spokenChars()).toBe(6);
    expect(s.mode()).toBe('engine');
    synth.last.onend?.({});
    await expect(s.done).resolves.toBe('ended');
  });

  it('snaps a mid-word boundary to the word start', () => {
    const words: number[] = [];
    make().speak(text, { onWord: (i) => words.push(i) });
    synth.last.onstart?.({});
    synth.last.onboundary?.({ name: 'word', charIndex: 8 });
    expect(words).toEqual([6]);
  });

  it('synthesises word events when audio plays but the engine sends none', async () => {
    const words: number[] = [];
    const s = make().speak(text, { onWord: (i) => words.push(i) });
    synth.last.onstart?.({});
    await vi.advanceTimersByTimeAsync(5000);
    expect(s.mode()).toBe('engine-timed');
    expect(words.length).toBeGreaterThanOrEqual(8);
    expect(words[0]).toBe(0);
    expect([...words].sort((a, b) => a - b)).toEqual(words);
    synth.last.onend?.({});
    await expect(s.done).resolves.toBe('ended');
  });

  it('works without speechSynthesis at all', async () => {
    const e = make(null);
    expect(e.available).toBe(false);
    const s = e.speak(text);
    expect(s.mode()).toBe('timer');
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(s.done).resolves.toBe('ended');
  });

  it('carries on with the timer when the engine reports an error', async () => {
    const s = make().speak(text);
    synth.last.onerror?.({ error: 'synthesis-failed' });
    expect(s.mode()).toBe('timer');
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(s.done).resolves.toBe('ended');
  });

  it('ignores the error an engine raises for a cancel', async () => {
    const s = make().speak(text);
    const u = synth.last;
    s.cancel();
    u.onerror?.({ error: 'canceled' });
    await expect(s.done).resolves.toBe('cancelled');
    expect(synth.cancels).toBeGreaterThan(0);
  });

  it('gives up on an engine that never sends end', async () => {
    const s = make().speak(text);
    synth.last.onstart?.({});
    await vi.advanceTimersByTimeAsync(60_000);
    await expect(s.done).resolves.toBe('ended');
  });

  it('resolves empty text straight away', async () => {
    const s = make().speak('   ');
    await vi.advanceTimersByTimeAsync(1);
    await expect(s.done).resolves.toBe('ended');
    expect(synth.spoken).toHaveLength(0);
  });

  it('sets rate and prefers a local voice for the language', () => {
    synth.voices = [
      { lang: 'en-GB', name: 'a' },
      { lang: 'en-US', name: 'remote' },
      { lang: 'en-US', name: 'local', localService: true },
    ];
    make().speak(text, { rate: 1.2 });
    expect(synth.last.rate).toBe(1.2);
    expect((synth.last.voice as { name: string }).name).toBe('local');
  });

  it('mutes the utterance volume', () => {
    const e = make();
    e.setMuted(true);
    e.speak(text);
    expect(synth.last.volume).toBe(0);
  });

  describe('slow voices (LV-6)', () => {
    it('does not cancel a voice that has not started when the grace runs out', async () => {
      synth.voices = [{ lang: 'en-US', name: 'x' }];
      const onStart = vi.fn();
      const s = make().speak(text, { onStart });
      const cancelsAtSpeak = synth.cancels;
      await vi.advanceTimersByTimeAsync(START_GRACE_MS - 100);
      expect(onStart).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(200);
      expect(s.mode()).toBe('timer');
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(synth.cancels).toBe(cancelsAtSpeak);
    });

    it('keeps the audio and resyncs when the voice starts after the timer began', async () => {
      synth.voices = [{ lang: 'en-US', name: 'x' }];
      const words: number[] = [];
      const onStart = vi.fn();
      const s = make().speak(text, { onWord: (i) => words.push(i), onStart });
      await vi.advanceTimersByTimeAsync(START_GRACE_MS + 500);
      expect(s.mode()).toBe('timer');
      const before = words.length;
      expect(before).toBeGreaterThan(0);

      synth.last.onstart?.({});
      expect(onStart).toHaveBeenCalledTimes(2);
      expect(s.mode()).toBe('engine-timed');
      // The pretend word events stop. Real boundaries take over from the start of the text.
      await vi.advanceTimersByTimeAsync(200);
      synth.last.onboundary?.({ name: 'word', charIndex: 0 });
      expect(words[words.length - 1]).toBe(0);
      expect(s.mode()).toBe('engine');

      let result: string | undefined;
      void s.done.then((r) => (result = r));
      // Well past when the timer would have ended the line, the audio is still going.
      await vi.advanceTimersByTimeAsync(5000);
      expect(result).toBeUndefined();
      synth.last.onend?.({});
      await expect(s.done).resolves.toBe('ended');
    });

    it('starts captions sooner when the browser lists no voices at all', async () => {
      synth.voices = [];
      const onStart = vi.fn();
      make().speak(text, { onStart });
      await vi.advanceTimersByTimeAsync(NO_VOICES_GRACE_MS + 50);
      expect(onStart).toHaveBeenCalledTimes(1);
    });

    it('ends the line on the timer and cancels the utterance when no voice ever starts', async () => {
      const onStart = vi.fn();
      const words: number[] = [];
      const s = make().speak(text, { onStart, onWord: (i) => words.push(i) });
      const before = synth.cancels;
      await vi.advanceTimersByTimeAsync(START_GRACE_MS + 10_000);
      await expect(s.done).resolves.toBe('ended');
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(words.length).toBeGreaterThanOrEqual(8);
      expect(synth.cancels).toBeGreaterThan(before);
    });

    it('waits for voiceschanged before the first utterance', async () => {
      const lazy = new LazyVoiceSynth();
      const e = make(lazy);
      const s = e.speak(text);
      await vi.advanceTimersByTimeAsync(300);
      expect(lazy.spoken).toHaveLength(0);
      lazy.loadVoices([{ lang: 'en-US', name: 'Google US English' }]);
      await vi.advanceTimersByTimeAsync(0);
      expect(lazy.spoken).toHaveLength(1);
      expect((lazy.last.voice as { name: string }).name).toBe('Google US English');
      expect(lazy.listenerCount).toBe(0);
      lazy.last.onstart?.({});
      lazy.last.onend?.({});
      await expect(s.done).resolves.toBe('ended');
    });

    it('speaks anyway when voiceschanged never comes, and only waits once', async () => {
      const lazy = new LazyVoiceSynth();
      const e = make(lazy);
      e.speak(text);
      await vi.advanceTimersByTimeAsync(VOICES_WAIT_MS + 10);
      expect(lazy.spoken).toHaveLength(1);
      e.speak('Second line.');
      expect(lazy.spoken).toHaveLength(2);
    });

    it('speaks at once when voices are already there', () => {
      const lazy = new LazyVoiceSynth();
      lazy.voices = [{ lang: 'en-US', name: 'x' }];
      make(lazy).speak(text);
      expect(lazy.spoken).toHaveLength(1);
    });

    it('does not speak a line that was cancelled while waiting for voices', async () => {
      const lazy = new LazyVoiceSynth();
      const s = make(lazy).speak(text);
      s.cancel();
      lazy.loadVoices([{ lang: 'en-US', name: 'x' }]);
      await vi.advanceTimersByTimeAsync(10);
      expect(lazy.spoken).toHaveLength(0);
      await expect(s.done).resolves.toBe('cancelled');
    });

    it('stops waiting for voices when the line is cancelled, and waits again for the next line', async () => {
      const lazy = new LazyVoiceSynth();
      const e = make(lazy);
      e.speak(text).cancel();
      expect(lazy.listenerCount).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
      // The list never arrived, so the next line still waits for it instead of speaking with no voice.
      e.speak(text);
      await vi.advanceTimersByTimeAsync(100);
      expect(lazy.spoken).toHaveLength(0);
    });
  });
});

describe('pickVoice', () => {
  it('returns undefined when nothing matches', () => {
    expect(pickVoice([{ lang: 'de-DE' }], 'en-US')).toBeUndefined();
  });
  it('falls back to another region of the same language', () => {
    expect(pickVoice([{ lang: 'de-DE' }, { lang: 'en-AU' }], 'en-US')).toEqual({ lang: 'en-AU' });
  });
});
