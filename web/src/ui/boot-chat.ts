import { TEACHER_NAME } from '../lesson/starters';
import { COMPOSER_PLACEHOLDER, buildWelcome } from './chat';
import { h, iconButton } from './dom';
import { icon } from './icons';
import { findRecognition } from './recognition';

export interface BootChat {
  /** What the student asked for while the classroom was loading, if anything. Cleared once read. */
  takePending(): string | undefined;
  /** Unsent text in the composer. */
  draft(): string;
  /** Shows how far the classroom has loaded. */
  setProgress(fraction: number): void;
  remove(): void;
}

/**
 * RS-10: the chat is on screen before the 3D scene has downloaded. It is the same markup as the real chat, so the swap
 * is invisible. A starter or a message sent now waits and goes out when the classroom is ready.
 */
export function mountBootChat(host: HTMLElement, headSlots?: { left: HTMLElement; right: HTMLElement }): BootChat {
  let pending: string | undefined;
  const telemetry = h('div', { class: 'telemetry' }, 'Loading the classroom…');
  const head = h(
    'header',
    { class: 'chat-head' },
    ...(headSlots ? [headSlots.left] : []),
    h('div', { class: 'chat-head-text' }, h('h2', { class: 'chat-title' }, 'explainGPT'), telemetry),
    ...(headSlots ? [headSlots.right] : []),
  );

  const note = h('p', { class: 'boot-note', role: 'status' });
  const hold = (text: string) => {
    pending = text;
    note.textContent = `${TEACHER_NAME} will start as soon as the classroom is ready.`;
    input.value = '';
    send.disabled = true;
  };

  const welcome = buildWelcome((label) => hold(label));
  const scroll = h('div', { class: 'chat-scroll' }, welcome);

  const input = h('textarea', { rows: 1, placeholder: COMPOSER_PLACEHOLDER, 'aria-label': 'Message', maxlength: 4000, autocomplete: 'off', spellcheck: 'true' });
  const attach = iconButton('Attach a diagram (not available yet)', icon('plus', 20));
  attach.disabled = true;
  const policy = h('button', { type: 'button', class: 'pill-btn policy-chip', disabled: true }, 'Auto');
  policy.append(icon('caret', 14));
  const mic = iconButton('Speak your message', icon('mic', 20));
  mic.classList.add('mic');
  mic.disabled = true;
  mic.hidden = !findRecognition();
  const send = h('button', { type: 'submit', class: 'send', 'aria-label': 'Send', title: 'Send', disabled: true });
  send.append(icon('send', 20));
  const composer = h('form', { class: 'composer' }, input, h('div', { class: 'composer-row' }, attach, h('span', { class: 'spacer' }), policy, mic, send));
  input.addEventListener('input', () => {
    send.disabled = input.value.trim().length === 0;
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      composer.requestSubmit();
    }
  });
  composer.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (text) hold(text);
  });
  const foot = h('footer', { class: 'chat-foot' }, composer, note, h('p', { class: 'composer-note' }, `${TEACHER_NAME} uses AI and can make mistakes.`));
  host.prepend(head, scroll, foot);

  return {
    takePending() {
      const p = pending;
      pending = undefined;
      return p;
    },
    draft: () => input.value,
    setProgress(f) {
      telemetry.textContent = `Loading the classroom… ${Math.round(f * 100)}%`;
    },
    remove() {
      for (const el of [head, scroll, foot]) el.remove();
    },
  };
}
