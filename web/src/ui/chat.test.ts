// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatSession, ChatView } from '../lesson/chat-session';
import { createChatUi } from './chat';
import { createPrefs, type StorageLike } from './prefs';
import type { Listener } from './recognition';

const baseView: ChatView = {
  threadId: 'thread-0001', messages: [], chips: [], telemetry: { kind: 'none' }, thinking: false, beatLabel: 'Ready',
  lessonActive: false, canResume: false, showResumeBanner: false, canPause: false, canNext: false, unsynced: false,
};

function setup(initial: Partial<ChatView> = {}) {
  document.body.replaceChildren();
  const host = document.createElement('section');
  document.body.append(host);
  let view: ChatView = { ...baseView, ...initial };
  const subs = new Set<(v: ChatView) => void>();
  const session = {
    get: () => view,
    subscribe: (fn: (v: ChatView) => void) => { subs.add(fn); fn(view); return () => subs.delete(fn); },
    submit: vi.fn(),
    pauseOrResume: vi.fn(),
    resume: vi.fn(),
    retry: vi.fn(),
  } as unknown as ChatSession;
  const mem: Record<string, string> = {};
  const storage: StorageLike = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => void (mem[k] = v) };
  const prefs = createPrefs(storage);
  const listener: Listener = { supported: false, listening: () => false, start: vi.fn(), stop: vi.fn() };
  const deps = { session, prefs, listener, onNext: vi.fn(), onStop: vi.fn(), onClearTarget: vi.fn() };
  const ui = createChatUi(host, deps);
  const push = (patch: Partial<ChatView>) => {
    view = { ...view, ...patch };
    for (const fn of subs) fn(view);
  };
  return { host, session, prefs, deps, push, ui };
}

const q = <T extends Element>(host: Element, sel: string) => host.querySelector<T>(sel)!;
const msg = (id: number, role: 'student' | 'teacher', paragraphs: string[], extra: object = {}) => ({ id, role, paragraphs, at: Date.UTC(2025, 0, 1, 12, 0), kind: 'say' as const, ...extra });

describe('welcome (UI-5)', () => {
  it('shows the app name, the heading and the five starter cards in order', () => {
    const { host } = setup();
    expect(q(host, '.chat-title').textContent).toBe('explainGPT');
    expect(q(host, '.welcome h1').textContent).toBe('Hey! Ready to chat, play, or learn?');
    expect([...host.querySelectorAll('.starter')].map((b) => b.textContent)).toEqual([
      'Dance & celebrate in 3D', 'Say hi & tell a fun joke', 'Zoom closeup & switch to cozy lights', 'Explain the water cycle', 'How does a microscope focus?',
    ]);
    expect(q(host, '.telemetry').textContent).toBe('no requests yet');
  });

  it('sends the card label when a starter is clicked', () => {
    const { host, session } = setup();
    host.querySelectorAll<HTMLElement>('.starter')[2]!.click();
    expect(session.submit).toHaveBeenCalledWith('Zoom closeup & switch to cozy lights');
  });

  it('hides the welcome once there are messages', () => {
    const { host, push } = setup();
    push({ messages: [msg(1, 'student', ['hi'])] });
    expect(q<HTMLElement>(host, '.welcome').hidden).toBe(true);
  });
});

describe('a failed call (PR-7)', () => {
  const notice = (id: number, text: string) => msg(id, 'teacher', [text], { kind: 'notice' });

  it('shows a retry button on the message that can be retried, and sends the retry to the session', () => {
    const { host, session, push } = setup();
    push({ messages: [msg(1, 'student', ['capital of peru']), notice(2, "I can't reach my AI helpers right now.")], problem: { message: 'x', messageId: 2 } });
    const button = q<HTMLButtonElement>(host, '.msg.notice .retry-btn');
    expect(button.hidden).toBe(false);
    expect(button.textContent).toBe('Retry');
    button.click();
    expect(session.retry).toHaveBeenCalledTimes(1);
  });

  it('shows no retry once the offer is gone, and only on the newest of two notices', () => {
    const { host, push } = setup();
    push({ messages: [notice(2, 'First.'), notice(3, 'Second.')], problem: { message: 'x', messageId: 3 } });
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.retry-btn')];
    expect(buttons.map((b) => b.hidden)).toEqual([true, false]);
    push({ problem: undefined });
    expect([...host.querySelectorAll<HTMLButtonElement>('.retry-btn')].every((b) => b.hidden)).toBe(true);
  });

  it('turns a pending reply into a notice when its call fails', () => {
    const { host, push } = setup();
    push({ messages: [msg(2, 'teacher', [], { pending: true })] });
    expect(host.querySelector('.msg.notice')).toBeNull();
    push({ messages: [msg(2, 'teacher', ['Give me a moment.'], { kind: 'notice' })], problem: { message: 'x', messageId: 2 } });
    expect(q(host, '.msg.teacher').classList.contains('notice')).toBe(true);
    expect(q(host, '.msg-body p').textContent).toBe('Give me a moment.');
    expect(q<HTMLButtonElement>(host, '.retry-btn').hidden).toBe(false);
  });
});

describe('messages (UI-6, UI-7, SEC-201)', () => {
  it('right-aligns the student bubble and shows the teacher name, time and paragraphs without a bubble', () => {
    const { host, push } = setup();
    push({ messages: [msg(1, 'student', ['hello']), msg(2, 'teacher', ['One.', 'Two.'])] });
    expect(q(host, '.msg.student .bubble').textContent).toBe('hello');
    expect(q(host, '.msg.teacher .msg-name').textContent).toBe('Ms. Nova');
    expect(q(host, '.msg.teacher .msg-time').textContent).toMatch(/\d/);
    expect([...host.querySelectorAll('.msg.teacher .msg-body p')].map((p) => p.textContent)).toEqual(['One.', 'Two.']);
    expect(host.querySelector('.msg.teacher .bubble')).toBeNull();
  });

  it('appends a new beat paragraph without rebuilding the earlier ones', () => {
    const { host, push } = setup();
    push({ messages: [msg(2, 'teacher', ['One.'], { kind: 'lesson' })] });
    const first = q(host, '.msg-body p');
    push({ messages: [msg(2, 'teacher', ['One.', 'Two.'], { kind: 'lesson' })] });
    expect(host.querySelectorAll('.msg-body p')).toHaveLength(2);
    expect(q(host, '.msg-body p')).toBe(first);
  });

  it('renders model text as text, never as markup', () => {
    const { host, push } = setup();
    const evil = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
    push({ messages: [msg(1, 'student', [evil]), msg(2, 'teacher', [evil]), msg(3, 'teacher', [evil], { kind: 'notice' })] });
    expect(host.querySelector('img, script')).toBeNull();
    expect(host.textContent).toContain(evil);
  });

  it('shows typing dots for a pending reply and swaps them for the text', () => {
    const { host, push } = setup();
    push({ messages: [msg(1, 'teacher', [], { pending: true })], thinking: true });
    expect(host.querySelector('.msg .typing')).not.toBeNull();
    push({ messages: [msg(1, 'teacher', ['Done.'])], thinking: false });
    expect(host.querySelector('.msg .typing')).toBeNull();
    expect(q(host, '.msg-body p').textContent).toBe('Done.');
  });
});

describe('composer (UI-10, UI-11)', () => {
  it('has the placeholder, the policy chip, a mic and a footer line', () => {
    const { host } = setup();
    expect(q<HTMLTextAreaElement>(host, 'textarea').placeholder).toBe('Chat, ask Ms. Nova to dance or pose, or ask a question');
    expect(q(host, '.policy-chip').textContent).toBe('Auto');
    expect(q(host, '.mic')).not.toBeNull();
    expect(q<HTMLButtonElement>(host, 'button[aria-label^="Attach"]').disabled).toBe(true);
    expect(q(host, '.composer-note').textContent).toBe('Ms. Nova uses AI and can make mistakes.');
  });

  it('sends on Enter, keeps a new line on Shift+Enter, and ignores blank text', () => {
    const { host, session } = setup();
    const input = q<HTMLTextAreaElement>(host, 'textarea');
    const press = (shiftKey: boolean) => {
      const e = new KeyboardEvent('keydown', { key: 'Enter', shiftKey, bubbles: true, cancelable: true });
      input.dispatchEvent(e);
      return e.defaultPrevented;
    };
    input.value = '  ';
    input.dispatchEvent(new Event('input'));
    press(false);
    expect(session.submit).not.toHaveBeenCalled();
    input.value = 'why is the sky blue?';
    input.dispatchEvent(new Event('input'));
    expect(press(true)).toBe(false);
    expect(session.submit).not.toHaveBeenCalled();
    expect(press(false)).toBe(true);
    expect(session.submit).toHaveBeenCalledWith('why is the sky blue?');
    expect(input.value).toBe('');
  });

  it('enables send only when there is text', () => {
    const { host } = setup();
    const input = q<HTMLTextAreaElement>(host, 'textarea');
    const send = q<HTMLButtonElement>(host, '.send');
    expect(send.disabled).toBe(true);
    input.value = 'x';
    input.dispatchEvent(new Event('input'));
    expect(send.disabled).toBe(false);
  });

  it('changes the routing policy from the chip menu', () => {
    const { host, prefs } = setup();
    q<HTMLElement>(host, '.policy-chip').click();
    const items = [...document.querySelectorAll<HTMLElement>('.menu-item')];
    expect(items.map((i) => i.textContent)).toEqual(['Auto', 'Fast', 'Best quality']);
    items[2]!.click();
    expect(prefs.get().policy).toBe('best');
    expect(q(host, '.policy-chip').textContent).toBe('Best quality');
  });

  it('shows the clicked object as a chip that clears the target', () => {
    const { host, push, deps } = setup();
    push({ target: 'part_lens' });
    const chip = q<HTMLElement>(host, '.target-chip');
    expect(chip.hidden).toBe(false);
    expect(chip.textContent).toBe('part_lens');
    chip.click();
    expect(deps.onClearTarget).toHaveBeenCalled();
  });
});

describe('chips, banner and transport (UI-8, UI-9, UI-12)', () => {
  it('shows chips and sends the clicked one', () => {
    const { host, push, session } = setup();
    expect(q<HTMLElement>(host, '.chips').hidden).toBe(true);
    push({ chips: ['Give me an example', 'Why?'] });
    const chips = host.querySelectorAll<HTMLElement>('.chip');
    expect([...chips].map((c) => c.textContent)).toEqual(['Give me an example', 'Why?']);
    chips[0]!.click();
    expect(session.submit).toHaveBeenCalledWith('Give me an example');
  });

  it('shows the transport row only while a lesson exists, with the beat label', () => {
    const { host, push, deps } = setup();
    expect(q<HTMLElement>(host, '.transport').hidden).toBe(true);
    push({ lessonActive: true, canPause: true, canNext: true, beatLabel: 'Beat 2/5' });
    expect(q<HTMLElement>(host, '.transport').hidden).toBe(false);
    expect(q(host, '.transport-label').textContent).toBe('Beat 2/5');
    q<HTMLElement>(host, '[aria-label="Next beat"]').click();
    q<HTMLElement>(host, '[aria-label="Stop lesson"]').click();
    expect(deps.onNext).toHaveBeenCalled();
    expect(deps.onStop).toHaveBeenCalled();
  });

  it('toggles mute and captions through the prefs', () => {
    const { host, push, prefs } = setup();
    push({ lessonActive: true });
    q<HTMLElement>(host, '[aria-label="Mute"]').click();
    expect(prefs.get().muted).toBe(true);
    expect(q(host, '[aria-label="Unmute"]').getAttribute('aria-pressed')).toBe('true');
    q<HTMLElement>(host, '[aria-label="Hide captions"]').click();
    expect(prefs.get().captions).toBe(false);
  });

  it('shows the resume banner with a Resume button after an answer', () => {
    const { host, push, session } = setup();
    expect(q<HTMLElement>(host, '.resume-banner').hidden).toBe(true);
    push({ lessonActive: true, showResumeBanner: true, canResume: true });
    expect(q(host, '.resume-banner').textContent).toContain('Resume lesson');
    q<HTMLElement>(host, '.resume-banner button').click();
    expect(session.resume).toHaveBeenCalled();
  });

  it('turns Pause into Resume while the lesson is paused', () => {
    const { host, push, session } = setup();
    push({ lessonActive: true, canPause: true });
    q<HTMLElement>(host, '[aria-label="Pause"]').click();
    push({ canPause: false, canResume: true });
    q<HTMLElement>(host, '.transport [aria-label="Resume"]').click();
    expect(session.pauseOrResume).toHaveBeenCalledTimes(2);
  });
});

describe('telemetry line (UI-13)', () => {
  beforeEach(() => undefined);
  it('shows provider, latency, tokens and fallback state in the grey mono line', () => {
    const { host, push } = setup();
    push({ telemetry: { kind: 'ai', provider: 'groq', model: 'm', latencyMs: 2334, totalTokens: 1953, fallbackFrom: [] } });
    expect(q(host, '.telemetry').textContent).toBe('groq | 2334ms | 1953 tok | no fallback');
  });
});

describe('not saved yet mark (AC-14)', () => {
  it('shows only while the open chat has a change the server does not have', () => {
    const { host, push } = setup();
    expect((q(host, '.save-mark') as HTMLElement).hidden).toBe(true);
    push({ unsynced: true });
    expect((q(host, '.save-mark') as HTMLElement).hidden).toBe(false);
    expect(q(host, '.save-mark').textContent).toBe('not saved yet');
    push({ unsynced: false });
    expect((q(host, '.save-mark') as HTMLElement).hidden).toBe(true);
  });
});
