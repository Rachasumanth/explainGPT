import { h } from './dom';
import { sparkleMark } from './icons';

export interface GateInput {
  touch: boolean;
  muted: boolean;
  /** A lesson is on its way to speak, or speaking. */
  lessonActive: boolean;
  /** The browser blocks the AudioContext. */
  locked: boolean;
}

/** RS-9: iOS plays nothing until a tap, so a touch device in a lesson with the sound blocked is asked for one. */
export function shouldShowGate({ touch, muted, lessonActive, locked }: GateInput): boolean {
  return touch && !muted && lessonActive && locked;
}

export interface AudioGateDeps {
  parent: HTMLElement;
  read(): GateInput;
  unlock(): void;
}

export interface AudioGate {
  refresh(): void;
  dispose(): void;
}

const WATCH_MS = 400;

export function createAudioGate({ parent, read, unlock }: AudioGateDeps): AudioGate {
  const button = h('button', { type: 'button', class: 'pill-btn primary' }, 'Tap to start');
  const card = h('div', { class: 'audio-gate-card' }, sparkleMark(28), h('p', {}, 'Tap to turn the sound on'), button);
  const el = h('div', { class: 'audio-gate', role: 'dialog', 'aria-label': 'Turn the sound on', hidden: true }, card);
  parent.append(el);
  let timer: ReturnType<typeof setInterval> | undefined;

  function show(on: boolean) {
    if (el.hidden === !on) return;
    el.hidden = !on;
    // The page can unlock the sound by other means (any tap), so the overlay watches the state only while it is up.
    if (on && timer === undefined) timer = setInterval(refresh, WATCH_MS);
    if (!on && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  }
  function refresh() {
    show(shouldShowGate(read()));
  }
  button.addEventListener('click', () => {
    unlock();
    // The context resumes a moment later, so the overlay goes now and comes back if the browser still refuses.
    show(false);
    setTimeout(refresh, 600);
  });
  return {
    refresh,
    dispose() {
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
      el.remove();
    },
  };
}
