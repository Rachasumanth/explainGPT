import type { AuthInfo } from '../ai/auth';
import type { DirectorView } from '../lesson/director';
import type { CameraPreset } from '../scene/api';
import { controlsFor } from './controls';
import { h } from './dom';
import { createListener, type Listener } from './recognition';
import { formatStatus, statusTone } from './status-format';
import './hud.css';

export const CAMERA_BUTTONS: Array<{ preset: CameraPreset; label: string }> = [
  { preset: 'wide', label: 'Wide' },
  { preset: 'board', label: 'Board' },
  { preset: 'table', label: 'Table' },
  { preset: 'teacher_close', label: 'Teacher' },
  { preset: 'student_pov', label: 'My seat' },
];

export interface HudHandlers {
  onStart(topic: string): void;
  onPause(): void;
  onContinue(): void;
  onStop(): void;
  onAsk(question: string): void;
  onClearTarget(): void;
  onCamera(preset: CameraPreset): void;
  /** Present when the cloud stack is configured. Each rejects with a message to show. */
  auth?: {
    signIn(email: string, password: string): Promise<void>;
    signUp(email: string, password: string): Promise<void>;
    confirm(email: string, code: string): Promise<void>;
    signOut(): void;
  };
}

export interface Hud {
  render(view: DirectorView, auth: AuthInfo, camera: CameraPreset): void;
  focusDoubt(): void;
  dispose(): void;
}

export function createHud(parent: HTMLElement, handlers: HudHandlers, listener: Listener = createListener()): Hud {
  const topicInput = h('input', { type: 'text', class: 'hud-input', placeholder: 'What should I explain?', maxlength: 500, 'aria-label': 'Topic', autocomplete: 'off' });
  const topicMic = h('button', { type: 'button', class: 'hud-btn hud-mic', 'aria-label': 'Say the topic', title: 'Say the topic' }, 'Mic');
  const startBtn = h('button', { type: 'submit', class: 'hud-btn hud-primary' }, 'Explain');
  const topicForm = h('form', { class: 'hud-row hud-topic' }, topicInput, topicMic, startBtn);

  const authBox = h('div', { class: 'hud-auth' });

  const caption = h('p', { class: 'hud-caption', 'aria-live': 'polite' });
  const notice = h('p', { class: 'hud-notice', role: 'alert' });

  const pauseBtn = h('button', { type: 'button', class: 'hud-btn' }, 'Pause');
  const continueBtn = h('button', { type: 'button', class: 'hud-btn hud-primary' }, 'Continue');
  const stopBtn = h('button', { type: 'button', class: 'hud-btn' }, 'Stop');
  const controls = h('div', { class: 'hud-row' }, pauseBtn, continueBtn, stopBtn);

  const camButtons = new Map<CameraPreset, HTMLButtonElement>();
  const cams = h('div', { class: 'hud-row hud-cams', role: 'group', 'aria-label': 'Camera' });
  for (const c of CAMERA_BUTTONS) {
    const b = h('button', { type: 'button', class: 'hud-btn hud-small' }, c.label);
    b.addEventListener('click', () => handlers.onCamera(c.preset));
    camButtons.set(c.preset, b);
    cams.append(b);
  }

  const targetChip = h('button', { type: 'button', class: 'hud-chip', title: 'Stop asking about this part', hidden: true });
  const doubtInput = h('input', { type: 'text', class: 'hud-input', maxlength: 1000, 'aria-label': 'Your question', autocomplete: 'off' });
  const doubtMic = h('button', { type: 'button', class: 'hud-btn hud-mic', 'aria-label': 'Say your question', title: 'Say your question' }, 'Mic');
  const askBtn = h('button', { type: 'submit', class: 'hud-btn hud-primary' }, 'Ask');
  const doubtForm = h('form', { class: 'hud-row hud-doubt' }, targetChip, doubtInput, doubtMic, askBtn);

  const statusEl = h('div', { class: 'hud-status', role: 'status' });

  const root = h(
    'div',
    { class: 'hud' },
    h('div', { class: 'hud-top' }, topicForm, authBox),
    h('div', { class: 'hud-bottom' }, caption, notice, controls, doubtForm, cams, statusEl),
  );
  parent.append(root);

  if (!listener.supported) {
    topicMic.hidden = true;
    doubtMic.hidden = true;
  }

  function wireMic(btn: HTMLButtonElement, input: HTMLInputElement, submit: (text: string) => void) {
    btn.addEventListener('click', () => {
      if (listener.listening()) {
        listener.stop();
        return;
      }
      btn.classList.add('hud-live');
      listener.start({
        onText(text, final) {
          input.value = text;
          if (final && text) submit(text);
        },
        onEnd: () => btn.classList.remove('hud-live'),
        onError(message) {
          notice.textContent = message;
        },
      });
    });
  }

  const submitTopic = (text: string) => {
    const topic = text.trim();
    if (!topic) return;
    handlers.onStart(topic);
    topicInput.value = '';
  };
  const submitDoubt = (text: string) => {
    const q = text.trim();
    if (!q || askBtn.disabled) return;
    handlers.onAsk(q);
    doubtInput.value = '';
  };
  topicForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitTopic(topicInput.value);
  });
  doubtForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitDoubt(doubtInput.value);
  });
  wireMic(topicMic, topicInput, submitTopic);
  wireMic(doubtMic, doubtInput, submitDoubt);
  pauseBtn.addEventListener('click', () => handlers.onPause());
  continueBtn.addEventListener('click', () => handlers.onContinue());
  stopBtn.addEventListener('click', () => handlers.onStop());
  targetChip.addEventListener('click', () => handlers.onClearTarget());

  // Sign-in panel, only when the cloud stack exists.
  let authKey = '';
  function renderAuth(info: AuthInfo) {
    const key = `${info.kind}:${info.email ?? ''}`;
    if (!handlers.auth || key === authKey) return;
    authKey = key;
    authBox.replaceChildren();
    const api = handlers.auth;
    if (info.kind === 'user') {
      const out = h('button', { type: 'button', class: 'hud-btn hud-small' }, 'Sign out');
      out.addEventListener('click', () => api.signOut());
      authBox.append(h('span', { class: 'hud-who' }, info.email ?? 'Signed in'), out);
      return;
    }
    const open = h('button', { type: 'button', class: 'hud-btn hud-small' }, 'Sign in');
    const panel = h('form', { class: 'hud-panel', hidden: true });
    const email = h('input', { type: 'email', class: 'hud-input', placeholder: 'Email', 'aria-label': 'Email', autocomplete: 'email', required: true });
    const pass = h('input', { type: 'password', class: 'hud-input', placeholder: 'Password (10+ characters)', 'aria-label': 'Password', autocomplete: 'current-password', required: true });
    const code = h('input', { type: 'text', class: 'hud-input', placeholder: 'Code from your email', 'aria-label': 'Confirmation code', autocomplete: 'one-time-code', hidden: true });
    const msg = h('p', { class: 'hud-notice' });
    const signIn = h('button', { type: 'submit', class: 'hud-btn hud-primary' }, 'Sign in');
    const signUp = h('button', { type: 'button', class: 'hud-btn' }, 'Create account');
    const confirm = h('button', { type: 'button', class: 'hud-btn', hidden: true }, 'Confirm');
    panel.append(email, pass, code, h('div', { class: 'hud-row' }, signIn, signUp, confirm), msg);
    const run = async (work: () => Promise<void>, done?: () => void) => {
      msg.textContent = '';
      try {
        await work();
        done?.();
      } catch (err) {
        msg.textContent = err instanceof Error ? err.message : 'Something went wrong.';
      }
    };
    open.addEventListener('click', () => (panel.hidden = !panel.hidden));
    panel.addEventListener('submit', (e) => {
      e.preventDefault();
      void run(() => api.signIn(email.value.trim(), pass.value), () => (pass.value = ''));
    });
    signUp.addEventListener('click', () =>
      void run(() => api.signUp(email.value.trim(), pass.value), () => {
        code.hidden = false;
        confirm.hidden = false;
        msg.textContent = 'Check your email for a code, then confirm.';
      }),
    );
    confirm.addEventListener('click', () =>
      void run(() => api.confirm(email.value.trim(), code.value.trim()), () => {
        code.hidden = true;
        confirm.hidden = true;
        msg.textContent = 'Confirmed. You can sign in now.';
      }),
    );
    authBox.append(open, panel);
  }

  return {
    render(view, auth, camera) {
      const c = controlsFor(view.state);
      pauseBtn.disabled = !c.canPause;
      continueBtn.disabled = !c.canContinue;
      stopBtn.disabled = !c.canStop;
      askBtn.disabled = !c.canAsk;
      doubtInput.disabled = !c.canAsk;
      doubtMic.disabled = !c.canAsk;
      doubtInput.placeholder = view.target ? `About ${view.target}: ${c.askHint}` : c.askHint;

      caption.textContent = view.caption;
      notice.textContent = view.notice ?? '';
      targetChip.hidden = !view.target;
      targetChip.textContent = view.target ? `${view.target} x` : '';

      statusEl.replaceChildren(...formatStatus(view.status).map((p) => h('span', { class: 'hud-part' }, p)));
      statusEl.dataset.tone = statusTone(view.status);

      for (const [preset, b] of camButtons) b.setAttribute('aria-pressed', String(preset === camera));
      renderAuth(auth);
    },
    focusDoubt() {
      doubtInput.focus();
    },
    dispose() {
      listener.stop();
      root.remove();
    },
  };
}
