import { describe, expect, it, vi } from 'vitest';
import { createListener, findRecognition, type RecognitionLike } from './recognition';

class FakeRec implements RecognitionLike {
  static last: FakeRec;
  lang = '';
  interimResults = false;
  continuous = true;
  maxAlternatives = 0;
  onresult: RecognitionLike['onresult'] = null;
  onerror: RecognitionLike['onerror'] = null;
  onend: RecognitionLike['onend'] = null;
  started = 0;
  stopped = 0;
  constructor() {
    FakeRec.last = this;
  }
  start() {
    this.started++;
  }
  stop() {
    this.stopped++;
    this.onend?.();
  }
  abort() {}
}

const result = (transcript: string, isFinal: boolean) => ({ isFinal, 0: { transcript } });

describe('listener', () => {
  const handlers = () => ({ onText: vi.fn(), onEnd: vi.fn(), onError: vi.fn() });

  it('is unsupported without a constructor', () => {
    const l = createListener(undefined);
    expect(l.supported).toBe(false);
    const h = handlers();
    l.start(h);
    expect(h.onText).not.toHaveBeenCalled();
  });

  it('finds the prefixed constructor', () => {
    expect(findRecognition({ webkitSpeechRecognition: FakeRec })).toBe(FakeRec);
    expect(findRecognition({})).toBeUndefined();
  });

  it('reports interim and final transcripts', () => {
    const l = createListener(FakeRec);
    const h = handlers();
    l.start(h);
    expect(FakeRec.last.interimResults).toBe(true);
    expect(l.listening()).toBe(true);
    FakeRec.last.onresult?.({ resultIndex: 0, results: [result('why is the sky', false)] });
    expect(h.onText).toHaveBeenLastCalledWith('why is the sky', false);
    FakeRec.last.onresult?.({ resultIndex: 0, results: [result('why is the sky blue', true)] });
    expect(h.onText).toHaveBeenLastCalledWith('why is the sky blue', true);
  });

  it('does not start a second session while one is running', () => {
    const l = createListener(FakeRec);
    l.start(handlers());
    const first = FakeRec.last;
    l.start(handlers());
    expect(FakeRec.last).toBe(first);
    expect(first.started).toBe(1);
  });

  it('maps errors to messages and clears the listening flag on end', () => {
    const l = createListener(FakeRec);
    const h = handlers();
    l.start(h);
    FakeRec.last.onerror?.({ error: 'not-allowed' });
    expect(h.onError).toHaveBeenCalledWith('Microphone access was blocked.');
    FakeRec.last.onend?.();
    expect(l.listening()).toBe(false);
    expect(h.onEnd).toHaveBeenCalled();
  });

  it('survives start() throwing', () => {
    class Throwing extends FakeRec {
      override start() {
        throw new Error('already started');
      }
    }
    const l = createListener(Throwing);
    const h = handlers();
    l.start(h);
    expect(l.listening()).toBe(false);
    expect(h.onError).toHaveBeenCalled();
    expect(h.onEnd).toHaveBeenCalled();
  });
});
