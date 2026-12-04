import type { ChatMessage, ChatSession, ChatView } from '../lesson/chat-session';
import { TEACHER_NAME, STARTERS } from '../lesson/starters';
import { h, iconButton, setLabel } from './dom';
import { icon, sparkleMark } from './icons';
import { openMenu } from './menu';
import { POLICIES, POLICY_LABEL, type PrefsStore } from './prefs';
import type { Listener } from './recognition';
import { RETRY_LABEL } from '../lesson/friendly';
import { formatTelemetry, statusTone } from './status-format';

export interface ChatUiDeps {
  session: ChatSession;
  prefs: PrefsStore;
  listener: Listener;
  /** The shell's phone header controls, which sit in the chat header. */
  headSlots?: { left: HTMLElement; right: HTMLElement };
  onNext(): void;
  onStop(): void;
  onClearTarget(): void;
}

export interface ChatUi {
  focusComposer(): void;
  /** Puts text in the composer, for what was typed while the scene was still loading. */
  setDraft(text: string): void;
  dispose(): void;
}

const PLACEHOLDER = `Chat, ask ${TEACHER_NAME} to dance or pose, or ask a question`;
// The full line does not fit a phone's one-row composer, so a phone shows the short one.
const PHONE_PLACEHOLDER = `Message ${TEACHER_NAME}`;
const MAX_INPUT = 4000;

const timeOf = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

interface Row {
  el: HTMLElement;
  /** `retryable` is true for the one message whose failed call can be tried again. */
  update(m: ChatMessage, retryable: boolean): void;
}

function messageRow(m: ChatMessage, onRetry: () => void): Row {
  if (m.role === 'student') {
    const bubble = h('div', { class: 'bubble' });
    const el = h('article', { class: 'msg student' }, bubble);
    return { el, update: (next) => { bubble.textContent = next.paragraphs.join('\n'); } };
  }
  const body = h('div', { class: 'msg-body' });
  const head = h('div', { class: 'msg-head' }, sparkleMark(20), h('span', { class: 'msg-name' }, TEACHER_NAME), h('span', { class: 'msg-time' }, timeOf(m.at)));
  const retry = h('button', { type: 'button', class: 'pill-btn retry-btn', hidden: true }, RETRY_LABEL);
  retry.addEventListener('click', onRetry);
  const el = h('article', { class: 'msg teacher' }, head, body, retry);
  let shown = -1;
  let wasPending = true;
  return {
    el,
    update(next, retryable) {
      // A reply that was pending turns into a notice when its call fails.
      el.classList.toggle('notice', next.kind === 'notice');
      retry.hidden = !retryable;
      if (next.pending) {
        if (!wasPending || body.childElementCount === 0) body.replaceChildren(h('span', { class: 'typing', 'aria-label': `${TEACHER_NAME} is thinking` }, h('span'), h('span'), h('span')));
        wasPending = true;
        return;
      }
      if (wasPending) {
        body.replaceChildren();
        shown = 0;
        wasPending = false;
      }
      // Beats arrive one at a time, so only the new paragraphs are added and the old ones stay untouched.
      for (; shown < next.paragraphs.length; shown++) body.append(h('p', {}, next.paragraphs[shown]));
    },
  };
}

/** The welcome block with its starter cards. The loading shell draws the same one, so nothing jumps when the chat takes over. */
export function buildWelcome(onStarter: (label: string) => void): HTMLElement {
  const welcome = h(
    'section',
    { class: 'welcome' },
    h('div', { class: 'eyebrow' }, sparkleMark(18), h('span', {}, `Meet ${TEACHER_NAME}`)),
    h('h1', {}, 'Hey! Ready to chat, play, or learn?'),
    h('p', { class: 'sub' }, `Pick a starter or type a topic, and ${TEACHER_NAME} teaches it on the board in 3D.`),
  );
  const starters = h('div', { class: 'starters' });
  for (const s of STARTERS) {
    const b = h('button', { type: 'button', class: 'starter' }, h('span', {}, s.label));
    b.append(icon('arrowRight', 18));
    b.addEventListener('click', () => onStarter(s.label));
    starters.append(b);
  }
  welcome.append(starters);
  return welcome;
}

export const COMPOSER_PLACEHOLDER = PLACEHOLDER;

export function createChatUi(host: HTMLElement, deps: ChatUiDeps): ChatUi {
  const { session, prefs, listener } = deps;

  // header
  const telemetry = h('div', { class: 'telemetry', role: 'status', 'aria-live': 'off' });
  // Shown while this chat has a change the server does not have yet (AC-14).
  const saveMark = h('span', { class: 'save-mark', role: 'status' }, 'not saved yet');
  saveMark.hidden = true;
  const head = h('header', { class: 'chat-head' }, ...(deps.headSlots ? [deps.headSlots.left] : []), h('div', { class: 'chat-head-text' }, h('h2', { class: 'chat-title' }, 'explainGPT'), telemetry), saveMark, ...(deps.headSlots ? [deps.headSlots.right] : []));

  // body
  const welcome = buildWelcome((label) => session.submit(label));
  const list = h('div', { class: 'messages', role: 'log', 'aria-live': 'polite', 'aria-label': 'Conversation' });
  const scroll = h('div', { class: 'chat-scroll' }, welcome, list);

  // foot
  const resumeBtn = h('button', { type: 'button', class: 'pill-btn primary' }, 'Resume');
  resumeBtn.addEventListener('click', () => session.resume());
  const banner = h('div', { class: 'resume-banner', hidden: true }, h('span', {}, 'Resume lesson'), resumeBtn);

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Suggestions', hidden: true });

  const pauseBtn = iconButton('Pause', icon('pause', 20));
  const nextBtn = iconButton('Next beat', icon('next', 20));
  const stopBtn = iconButton('Stop lesson', icon('stop', 20));
  const muteBtn = iconButton('Mute', icon('volume', 20));
  const ccBtn = iconButton('Captions', icon('cc', 20));
  const beatLabel = h('span', { class: 'transport-label' }, 'Ready');
  const transport = h('div', { class: 'transport', role: 'toolbar', 'aria-label': 'Lesson controls', hidden: true }, pauseBtn, nextBtn, stopBtn, muteBtn, ccBtn, beatLabel);

  const input = h('textarea', { rows: 1, placeholder: PLACEHOLDER, 'aria-label': 'Message', maxlength: MAX_INPUT, autocomplete: 'off', spellcheck: 'true' });
  const fitPlaceholder = () => {
    input.placeholder = document.documentElement.dataset.layout === 'phone' ? PHONE_PLACEHOLDER : PLACEHOLDER;
  };
  fitPlaceholder();
  const layoutWatch = new MutationObserver(fitPlaceholder);
  layoutWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-layout'] });
  const attach = iconButton('Attach a diagram (not available yet)', icon('plus', 20));
  attach.disabled = true;
  const targetChip = h('button', { type: 'button', class: 'target-chip', title: 'Stop asking about this part', hidden: true });
  const policyBtn = h('button', { type: 'button', class: 'pill-btn policy-chip', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'AI routing' });
  const mic = iconButton(listener.supported ? 'Speak your message' : 'Voice input is not supported in this browser', icon('mic', 20));
  mic.classList.add('mic');
  // RS-9: no speech recognition, no button. Settings says why.
  mic.hidden = !listener.supported;
  mic.disabled = !listener.supported;
  const send = h('button', { type: 'submit', class: 'send', 'aria-label': 'Send', title: 'Send' });
  send.append(icon('send', 20));
  send.disabled = true;
  const listenNote = h('p', { class: 'listen-note', role: 'alert' });
  const composer = h(
    'form',
    { class: 'composer' },
    input,
    h('div', { class: 'composer-row' }, attach, targetChip, h('span', { class: 'spacer' }), policyBtn, mic, send),
  );
  const foot = h('footer', { class: 'chat-foot' }, banner, chips, transport, composer, listenNote, h('p', { class: 'composer-note' }, `${TEACHER_NAME} uses AI and can make mistakes.`));

  // The footer grows (resume banner, follow-up chips) and the keyboard comes and goes. A reader at the end of the chat stays at the end.
  let pinned = false;
  scroll.addEventListener('scroll', () => {
    pinned = scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 24;
  });
  const sizeWatch = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    if (pinned) scroll.scrollTop = scroll.scrollHeight;
  }) : null;
  sizeWatch?.observe(scroll);

  host.prepend(head, scroll, foot);

  // composer behaviour
  const grow = () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
  };
  const sync = () => {
    send.disabled = input.value.trim().length === 0;
    grow();
  };
  input.addEventListener('input', sync);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      composer.requestSubmit();
    }
  });
  composer.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    listener.stop();
    session.submit(text);
    input.value = '';
    sync();
  });

  mic.addEventListener('click', () => {
    if (listener.listening()) {
      listener.stop();
      return;
    }
    listenNote.textContent = '';
    mic.classList.add('listening');
    mic.setAttribute('aria-pressed', 'true');
    listener.start({
      onText(text, final) {
        input.value = text;
        sync();
        if (final && text.trim()) composer.requestSubmit();
      },
      onEnd: () => {
        mic.classList.remove('listening');
        mic.setAttribute('aria-pressed', 'false');
      },
      onError: (message) => { listenNote.textContent = message; },
    });
  });

  policyBtn.addEventListener('click', () => {
    const current = prefs.get().policy;
    openMenu(
      policyBtn,
      POLICIES.map((p) => ({ label: POLICY_LABEL[p], checked: p === current, run: () => prefs.set({ policy: p }) })),
      { above: true },
    );
  });
  pauseBtn.addEventListener('click', () => session.pauseOrResume());
  nextBtn.addEventListener('click', deps.onNext);
  stopBtn.addEventListener('click', deps.onStop);
  muteBtn.addEventListener('click', () => prefs.set({ muted: !prefs.get().muted }));
  ccBtn.addEventListener('click', () => prefs.set({ captions: !prefs.get().captions }));
  targetChip.addEventListener('click', deps.onClearTarget);

  // rendering
  const rows = new Map<number, Row>();
  let lastChips = '';
  let lastCount = -1;
  let lastThinking = false;
  const typingRow = h('article', { class: 'msg teacher thinking' }, h('div', { class: 'msg-head' }, sparkleMark(20), h('span', { class: 'msg-name' }, TEACHER_NAME)), h('div', { class: 'msg-body' }, h('span', { class: 'typing', 'aria-label': `${TEACHER_NAME} is thinking` }, h('span'), h('span'), h('span'))));

  function renderMessages(view: ChatView) {
    const showWelcome = view.messages.length === 0 && !view.lessonActive;
    welcome.hidden = !showWelcome;
    list.hidden = showWelcome;
    const live = new Set<number>();
    for (const m of view.messages) {
      live.add(m.id);
      let row = rows.get(m.id);
      if (!row) {
        row = messageRow(m, () => session.retry());
        rows.set(m.id, row);
        list.append(row.el);
      }
      row.update(m, view.problem?.messageId === m.id);
    }
    for (const [id, row] of rows) {
      if (!live.has(id)) {
        row.el.remove();
        rows.delete(id);
      }
    }
    // A doubt being answered has no pending message of its own, so the dots go at the end of the list.
    const pendingShown = view.messages.some((m) => m.pending);
    const wantTyping = view.thinking && !pendingShown;
    if (wantTyping && !typingRow.isConnected) list.append(typingRow);
    if (!wantTyping && typingRow.isConnected) typingRow.remove();
    if (wantTyping) list.append(typingRow);

    const total = view.messages.reduce((n, m) => n + m.paragraphs.length, 0) + (view.thinking ? 1 : 0);
    if (showWelcome) {
      pinned = false;
      scroll.scrollTop = 0;
      lastCount = -1;
    } else if (total !== lastCount || view.thinking !== lastThinking) {
      lastCount = total;
      lastThinking = view.thinking;
      pinned = true;
      scroll.scrollTop = scroll.scrollHeight;
    }
  }

  function renderChips(view: ChatView) {
    const key = view.chips.join('\n');
    if (key === lastChips) return;
    lastChips = key;
    chips.replaceChildren(
      ...view.chips.map((text) => {
        const b = h('button', { type: 'button', class: 'chip' }, h('span', {}, text));
        b.prepend(icon('arrowRight', 14));
        b.addEventListener('click', () => session.submit(text));
        return b;
      }),
    );
    chips.hidden = view.chips.length === 0;
  }

  function renderPrefs() {
    const p = prefs.get();
    policyBtn.replaceChildren(h('span', {}, POLICY_LABEL[p.policy]), icon('caret', 14));
    muteBtn.replaceChildren(icon(p.muted ? 'volumeOff' : 'volume', 20));
    muteBtn.setAttribute('aria-pressed', String(p.muted));
    setLabel(muteBtn, p.muted ? 'Unmute' : 'Mute');
    ccBtn.setAttribute('aria-pressed', String(p.captions));
    setLabel(ccBtn, p.captions ? 'Hide captions' : 'Show captions');
  }

  function render(view: ChatView) {
    telemetry.textContent = formatTelemetry(view.telemetry);
    telemetry.dataset.tone = statusTone(view.telemetry);
    saveMark.hidden = !view.unsynced;
    renderMessages(view);
    renderChips(view);
    banner.hidden = !view.showResumeBanner;
    transport.hidden = !view.lessonActive;
    beatLabel.textContent = view.beatLabel;
    const resumable = view.canResume;
    pauseBtn.replaceChildren(icon(resumable ? 'play' : 'pause', 20));
    setLabel(pauseBtn, resumable ? 'Resume' : 'Pause');
    pauseBtn.disabled = !view.canPause && !resumable;
    nextBtn.disabled = !view.canNext;
    stopBtn.disabled = !view.lessonActive;
    targetChip.hidden = !view.target;
    targetChip.replaceChildren(...(view.target ? [h('span', {}, view.target), icon('close', 14)] : []));
  }

  renderPrefs();
  const offPrefs = prefs.subscribe(renderPrefs);
  const offSession = session.subscribe(render);
  sync();

  return {
    focusComposer: () => input.focus(),
    setDraft(text) {
      input.value = text;
      sync();
    },
    dispose() {
      layoutWatch.disconnect();
      sizeWatch?.disconnect();
      offPrefs();
      offSession();
      listener.stop();
      for (const el of [head, scroll, foot]) el.remove();
    },
  };
}
