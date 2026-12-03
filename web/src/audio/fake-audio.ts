// Test doubles for Web Audio and the voice service. Time comes from vitest fake timers through Date.now().
import type { AnalyserLike, AudioBufferLike, AudioContextLike, GainLike, SourceLike } from './local-engine';

export class FakeSource implements SourceLike {
  buffer: AudioBufferLike | null = null;
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  constructor(private ctx: FakeAudioContext) {}
  connect() {
    return undefined;
  }
  start(when = 0) {
    this.startedAt = when;
  }
  stop() {
    this.stoppedAt = this.ctx.currentTime;
  }
  get playing(): boolean {
    const t = this.ctx.currentTime;
    return this.startedAt !== null && this.stoppedAt === null && t >= this.startedAt && t < this.startedAt + (this.buffer?.duration ?? 0);
  }
}

export class FakeAudioContext implements AudioContextLike {
  private t0 = Date.now();
  state = 'running';
  destination = {};
  sources: FakeSource[] = [];
  gains: GainLike[] = [];
  /** What the analyser reports while a source plays. */
  sampleValue = 0.2;
  /** When false, resume() hangs like Chrome does before the first gesture. */
  allowed = true;
  resumeCalls = 0;
  closed = false;

  constructor(opts: { suspended?: boolean } = {}) {
    if (opts.suspended) {
      this.state = 'suspended';
      this.allowed = false;
    }
  }
  get currentTime() {
    return (Date.now() - this.t0) / 1000;
  }
  /** The first user gesture happened. */
  allow() {
    this.allowed = true;
  }
  resume(): Promise<void> {
    this.resumeCalls++;
    if (!this.allowed) return new Promise(() => undefined);
    this.state = 'running';
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.closed = true;
    this.state = 'closed';
    return Promise.resolve();
  }
  // The fake service encodes the audio length in the body: one byte per millisecond.
  decodeAudioData(data: ArrayBuffer): Promise<AudioBufferLike> {
    if (data.byteLength === 0) return Promise.reject(new Error('bad audio'));
    return Promise.resolve({ duration: data.byteLength / 1000 });
  }
  createBufferSource() {
    const s = new FakeSource(this);
    this.sources.push(s);
    return s;
  }
  createGain(): GainLike {
    const g = { gain: { value: 1 }, connect: () => undefined };
    this.gains.push(g);
    return g;
  }
  createAnalyser(): AnalyserLike {
    return {
      fftSize: 0,
      connect: () => undefined,
      getFloatTimeDomainData: (into: Float32Array) => {
        const on = this.sources.some((s) => s.playing);
        into.fill(on ? this.sampleValue : 0);
      },
    };
  }
}

export interface FakeRequest {
  url: string;
  body: { text: string; emotion?: string; speed?: number } | null;
  signal?: AbortSignal | null;
}

export interface FakeReply {
  status?: number;
  /** Audio length in ms. */
  ms?: number;
  wordTimes?: string;
  /** Resolves when the reply may be sent. */
  gate?: Promise<void>;
  fail?: boolean;
}

/** `reply` gets the request and the 0-based count of synthesize calls. */
export function fakeVoiceFetch(reply: (req: FakeRequest, n: number) => FakeReply = () => ({ ms: 1000 })) {
  const requests: FakeRequest[] = [];
  let synthCalls = 0;
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    const req: FakeRequest = { url, body, signal: init?.signal };
    requests.push(req);
    if (url.endsWith('/health')) return new Response(JSON.stringify({ ok: true }), { status: 200 });
    const r = reply(req, synthCalls++);
    if (r.gate) await r.gate;
    if (init?.signal?.aborted) throw new DOMException('aborted', 'AbortError');
    if (r.fail) throw new TypeError('connection refused');
    const status = r.status ?? 200;
    if (status !== 200) return new Response('nope', { status });
    const headers: Record<string, string> = { 'content-type': 'audio/wav' };
    if (r.wordTimes) headers['x-word-times'] = r.wordTimes;
    return new Response(new ArrayBuffer(r.ms ?? 1000), { status, headers });
  }) as typeof fetch;
  return { fetch: fn, requests };
}
