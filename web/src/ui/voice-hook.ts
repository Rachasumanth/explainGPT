import type { VoiceSpeech } from '../audio/speech';

export interface VoiceEngineOption {
  id: 'local' | 'browser';
  label: string;
  available: boolean;
}

// What the settings modal needs from the voice side. `voiceHookFor` is the one place that reads createSpeech's
// status, so a change to the voice engine only touches that function.
export interface VoiceHook {
  /** Which engine speaks right now, for the status block. */
  status(): { engine: string; detail?: string; /** The voice's credit, shown while the local voice speaks. */ credit?: string };
  /** Plays a short sample through the same path the lessons use. */
  preview(): void;
  engines(): readonly VoiceEngineOption[];
  choose(id: VoiceEngineOption['id']): void;
}

const SAMPLE = 'Hi, I am Ms. Nova. This is how I sound.';

const ENGINE_LABEL = { local: 'local voice', browser: 'browser voice', timer: 'timed captions' } as const;

export function voiceHookFor(speech: VoiceSpeech): VoiceHook {
  return {
    status() {
      const s = speech.status();
      const detail =
        s.engine === 'timer' ? 'no audio output' : s.voice === 'local' && !s.localReachable && s.engine === 'browser' ? 'local service not reachable' : s.muted ? 'muted' : undefined;
      return { engine: ENGINE_LABEL[s.engine], detail, credit: s.engine === 'local' ? s.voiceName : undefined };
    },
    preview() {
      speech.speak(SAMPLE, { emotion: 'warm' });
    },
    engines() {
      const s = speech.status();
      return [
        { id: 'local', label: s.localReachable ? 'Local voice' : 'Local voice (not reachable)', available: s.localReachable },
        { id: 'browser', label: 'Browser voice', available: s.browserAvailable },
      ];
    },
    choose: (id) => speech.setVoice(id),
  };
}
