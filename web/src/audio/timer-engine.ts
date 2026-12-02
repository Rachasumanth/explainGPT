import { estimateTotalMs, estimateWords } from './timing';
import type { EngineLine, SpeakOptions, SpeakResult, SpeechEngine } from './types';

// Last resort: no audio at all. Word events come from the estimate so captions and lip sync still move
// and the lesson keeps its pace.
export function createTimerEngine(now: () => number = () => performance.now()): SpeechEngine {
  return {
    name: 'timer',
    speak(text: string, opts: SpeakOptions = {}): EngineLine {
      const words = estimateWords(text, opts.rate ?? 1);
      const totalMs = estimateTotalMs(words);
      const timers = new Set<ReturnType<typeof setTimeout>>();
      let settled = false;
      let spoken = 0;
      let resolve!: (r: SpeakResult) => void;
      const done = new Promise<SpeakResult>((r) => (resolve = r));

      const finish = (r: SpeakResult) => {
        if (settled) return;
        settled = true;
        for (const id of timers) clearTimeout(id);
        timers.clear();
        resolve(r);
      };
      const later = (fn: () => void, ms: number) => {
        const id = setTimeout(() => {
          timers.delete(id);
          if (!settled) fn();
        }, Math.max(0, ms));
        timers.add(id);
      };

      if (!text.trim()) {
        later(() => finish('ended'), 0);
      } else {
        opts.onStart?.(now());
        for (const w of words) {
          later(() => {
            spoken = w.start;
            opts.onWord?.(w.start, now());
          }, w.startMs);
        }
        later(() => finish('ended'), totalMs + 100);
      }
      return { done, mode: () => 'timer', spokenChars: () => spoken, cancel: () => finish('cancelled') };
    },
  };
}
