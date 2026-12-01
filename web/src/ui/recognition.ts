// Thin wrapper over SpeechRecognition (webkit-prefixed in Chrome and Safari). Not available in Firefox.

interface RecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface RecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<RecognitionResultLike>;
}

export interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type RecognitionCtor = new () => RecognitionLike;

export interface Listener {
  readonly supported: boolean;
  listening(): boolean;
  /** `onText` gets the running transcript. `final` is true on the last result. */
  start(handlers: { onText(text: string, final: boolean): void; onEnd(): void; onError(message: string): void }): void;
  stop(): void;
}

export function findRecognition(win: unknown = typeof window !== 'undefined' ? window : undefined): RecognitionCtor | undefined {
  const w = win as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor } | undefined;
  return w?.SpeechRecognition ?? w?.webkitSpeechRecognition;
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked.',
  'service-not-allowed': 'Speech recognition is not allowed here.',
  'no-speech': 'I did not hear anything.',
  'audio-capture': 'No microphone found.',
  network: 'Speech recognition needs a network connection.',
};

export function createListener(Ctor: RecognitionCtor | undefined = findRecognition(), lang = 'en-US'): Listener {
  let active: RecognitionLike | null = null;
  return {
    supported: !!Ctor,
    listening: () => active !== null,
    start({ onText, onEnd, onError }) {
      if (!Ctor || active) return;
      const rec = new Ctor();
      rec.lang = lang;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        let text = '';
        let final = false;
        for (let i = 0; i < e.results.length; i++) {
          const r = e.results[i]!;
          text += r[0].transcript;
          if (i >= e.resultIndex && r.isFinal) final = true;
        }
        onText(text.trim(), final);
      };
      rec.onerror = (e) => onError(ERRORS[e.error ?? ''] ?? 'Speech recognition failed.');
      rec.onend = () => {
        active = null;
        onEnd();
      };
      active = rec;
      try {
        rec.start();
      } catch {
        // start() throws if the browser still holds a previous session.
        active = null;
        onError('Speech recognition could not start.');
        onEnd();
      }
    },
    stop() {
      active?.stop();
    },
  };
}
