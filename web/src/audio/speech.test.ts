import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSpeech, pickVoice, type SynthLike, type UtteranceLike } from './speech';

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

function utterance(text: string): UtteranceLike {
  return { text, rate: 1, pitch: 1, lang: '', voice: null, onstart: null, onend: null, onerror: null, onboundary: null };
}

const text = 'Water moves around the planet in a cycle.';

describe('speech', () => {
  let synth: FakeSynth;
  beforeEach(() => {
    vi.useFakeTimers();
    synth = new FakeSynth();
  });
  afterEach(() => vi.useRealTimers());

  const make = () => createSpeech({ synth, makeUtterance: utterance, now: () => Date.now() });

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

  it('falls back to a pure timer when the engine never starts', async () => {
    const words: number[] = [];
    const onStart = vi.fn();
    const s = make().speak(text, { onWord: (i) => words.push(i), onStart });
    let result: string | undefined;
    void s.done.then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(1100);
    expect(onStart).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(s.mode()).toBe('timer');
    expect(onStart).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(result).toBe('ended');
    expect(words.length).toBeGreaterThanOrEqual(8);
  });

  it('works without speechSynthesis at all', async () => {
    const speech = createSpeech({ synth: null, now: () => Date.now() });
    expect(speech.available).toBe(false);
    const s = speech.speak(text);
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

  it('cancels the previous line when a new one starts and stops its timers', async () => {
    const speech = make();
    const first: number[] = [];
    const a = speech.speak(text, { onWord: (i) => first.push(i) });
    synth.last.onstart?.({});
    const b = speech.speak('Next line.');
    await expect(a.done).resolves.toBe('cancelled');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(first).toEqual([]);
    b.cancel();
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
});

describe('pickVoice', () => {
  it('returns undefined when nothing matches', () => {
    expect(pickVoice([{ lang: 'de-DE' }], 'en-US')).toBeUndefined();
  });
  it('falls back to another region of the same language', () => {
    expect(pickVoice([{ lang: 'de-DE' }, { lang: 'en-AU' }], 'en-US')).toEqual({ lang: 'en-AU' });
  });
});
