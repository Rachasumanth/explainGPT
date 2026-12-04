// Shared by the speech engines. `speech.ts` re-exports the public names, which is what the director imports.

export type EngineName = 'local' | 'browser' | 'timer';

export interface SpeakOptions {
  /** Speaking rate, 1 is normal. */
  rate?: number;
  pitch?: number;
  lang?: string;
  /** Teacher emotion. The local voice maps it to a preset, browser speech ignores it. */
  emotion?: string;
  /** Called at every word start. `nowMs` is the clock of `deps.now`. */
  onWord?: (charIndex: number, nowMs: number) => void;
  /**
   * Called when audio (or the timer fallback) begins. It can be called a second time when real audio
   * starts after the timer fallback already began, so treat it as a clock reset.
   */
  onStart?: (nowMs: number) => void;
}

export type SpeakResult = 'ended' | 'cancelled';
export type SpeechMode = 'engine' | 'engine-timed' | 'timer';

export interface Speaking {
  readonly done: Promise<SpeakResult>;
  readonly mode: () => SpeechMode;
  /** Index of the first character of the last word that started. */
  readonly spokenChars: () => number;
  /** Which engine is producing this line right now. */
  readonly engine?: () => EngineName;
  cancel(): void;
}

export interface Speech {
  speak(text: string, opts?: SpeakOptions): Speaking;
  cancel(): void;
  readonly available: boolean;
}

/** What an engine reports. `failed` means it could not (or no longer can) produce audio, so the next engine takes over. */
export type EngineResult = SpeakResult | 'failed';

export interface EngineLine {
  readonly done: Promise<EngineResult>;
  readonly mode: () => SpeechMode;
  readonly spokenChars: () => number;
  cancel(): void;
}

export interface SpeechEngine {
  readonly name: EngineName;
  speak(text: string, opts?: SpeakOptions): EngineLine;
}

export interface SpeechStatus {
  /** The engine in use, or the one the next line will use. */
  engine: EngineName;
  /** Voice the user asked for in Settings. `local` still falls back when the service is down. */
  voice: 'local' | 'browser';
  localReachable: boolean;
  /** Credit line of the local voice, when the service reported one. */
  voiceName?: string;
  browserAvailable: boolean;
  muted: boolean;
}

export interface VoiceSpeech extends Speech {
  status(): SpeechStatus;
  subscribe(fn: (s: SpeechStatus) => void): () => void;
  setVoice(voice: 'local' | 'browser'): void;
  setMuted(muted: boolean): void;
  /** Ask the local service again right now instead of waiting for the 30 s check. */
  recheck(): Promise<boolean>;
  /** Resume the AudioContext. Also happens by itself on the first click or key press. */
  unlock(): void;
  /** RS-9: the sound is blocked until the next tap. False when there is no Web Audio voice to block. */
  audioLocked(): boolean;
  dispose(): void;
}
