// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createByokStore, BYOK_STORAGE_KEY, type ByokStore } from '../ai/byok-store';
import type { KeyTestOutcome } from '../ai/byok-test';
import { BYOK_PROVIDER_IDS, BYOK_PROVIDERS } from '../../../backend/src/lib/byok';
import { friendlyMessage, FIX_KEY_LABEL, SWITCH_SHARED_LABEL } from '../lesson/friendly';
import { statusFromMeta, statusFromMetas } from '../lesson/status';
import { createByokNotice } from './byok-notice';
import { createLayerHost } from './layers';
import { openSettings } from './modals/settings';
import { buildByokSection } from './modals/settings-byok';
import { createPrefs } from './prefs';
import { formatStatus, formatTelemetry } from './status-format';
import type { VoiceHook } from './voice-hook';

const KEY = 'gsk_abcdefghijklmnopqrstuvwxyz0123';
let store: ByokStore;
let root: HTMLElement;

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  document.body.innerHTML = '<button id="opener">o</button><div id="root"></div>';
  root = document.getElementById('root')!;
  store = createByokStore(window.sessionStorage, window.localStorage);
});

const q = <T extends HTMLElement>(sel: string, from: ParentNode = root) => from.querySelector<T>(sel)!;
const type = (el: HTMLInputElement | HTMLSelectElement, value: string, ev = 'input') => {
  el.value = value;
  el.dispatchEvent(new Event(ev, { bubbles: true }));
};
const flush = () => new Promise<void>((r) => setTimeout(r, 0));
const btn = (label: string, from: ParentNode = root) => [...from.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === label)!;

function mountSection(test: (u: unknown) => Promise<KeyTestOutcome> = async () => ({ ok: true, provider: 'groq', model: 'm', latencyMs: 5 })) {
  const testFn = vi.fn(test as never);
  const section = buildByokSection({ store, test: testFn as never });
  root.append(section.el);
  return { section, testFn };
}

describe('settings section: provider and model (BY-1, BY-2)', () => {
  it('lists the providers of the spec in a select', () => {
    mountSection();
    const labels = [...q<HTMLSelectElement>('select').options].map((o) => o.textContent);
    expect(labels).toEqual(BYOK_PROVIDER_IDS.map((id) => BYOK_PROVIDERS[id].label));
    expect(labels).toEqual(expect.arrayContaining(['Groq', 'Google AI', 'OpenRouter', 'Cohere', 'Mistral', 'NVIDIA NIM', 'Cloudflare Workers AI', 'OpenAI', 'Anthropic', 'Together AI', 'DeepSeek', 'Fireworks', 'xAI', 'Custom OpenAI-compatible']));
  });

  it('fills the model with the default and links to the key page, for every provider', () => {
    mountSection();
    const select = q<HTMLSelectElement>('select');
    const model = q<HTMLInputElement>('input[aria-label="Model"]');
    const link = q<HTMLAnchorElement>('a.byok-link');
    for (const id of BYOK_PROVIDER_IDS.filter((p) => p !== 'custom')) {
      type(select, id, 'change');
      expect(model.value).toBe(BYOK_PROVIDERS[id].defaultModel);
      expect(link.getAttribute('href')).toBe(BYOK_PROVIDERS[id].keyUrl);
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.hidden).toBe(false);
    }
  });

  it('asks for the account id only for Cloudflare and for a base URL only for Custom', () => {
    mountSection();
    const select = q<HTMLSelectElement>('select');
    const field = (label: string) => q<HTMLInputElement>(`input[aria-label="${label}"]`).closest('label')!;
    expect(field('Cloudflare account id').hidden).toBe(true);
    expect(field('Base URL').hidden).toBe(true);
    type(select, 'cloudflare', 'change');
    expect(field('Cloudflare account id').hidden).toBe(false);
    type(select, 'custom', 'change');
    expect(field('Base URL').hidden).toBe(false);
    expect(field('Cloudflare account id').hidden).toBe(true);
    expect(q<HTMLInputElement>('input[aria-label="Model"]').value).toBe('');
  });

  it('requires an https public base URL for Custom and says what is wrong as you type', async () => {
    const { testFn } = mountSection();
    type(q<HTMLSelectElement>('select'), 'custom', 'change');
    const base = q<HTMLInputElement>('input[aria-label="Base URL"]');
    const hint = q('.byok-hint');
    type(base, 'http://llm.example.org/v1');
    expect(hint.textContent).toMatch(/https/);
    type(base, 'https://169.254.169.254/v1');
    expect(hint.textContent).toMatch(/host name/);
    type(base, 'https://llm.example.org/v1');
    expect(hint.textContent).toBe('');
    type(q<HTMLInputElement>('input[aria-label="Model"]'), 'my-model');
    type(q<HTMLInputElement>('input[aria-label="API key"]'), KEY);
    type(base, 'https://127.0.0.1/v1');
    btn('Test key', q('.byok-form')).click();
    await flush();
    expect(testFn).not.toHaveBeenCalled();
    expect(q('.byok-msg').textContent).toMatch(/host name/);
  });
});

describe('settings section: the key field (SEC-706)', () => {
  it('is a password field with no autofill, and the key never shows up in the markup', () => {
    mountSection();
    const key = q<HTMLInputElement>('input[aria-label="API key"]');
    expect(key.type).toBe('password');
    expect(key.getAttribute('autocomplete')).toBe('off');
    type(key, KEY);
    expect(root.innerHTML).not.toContain(KEY);
  });
});

describe('settings section: test, save, mask, replace, remove (BY-3, BY-4)', () => {
  it('tests the typed key, shows the model on success, and never writes the key in the page', async () => {
    const { testFn } = mountSection(async () => ({ ok: true, provider: 'groq', model: 'openai/gpt-oss-120b', latencyMs: 311 }));
    type(q<HTMLInputElement>('input[aria-label="API key"]'), KEY);
    btn('Test key', q('.byok-form')).click();
    expect(q('.byok-msg').textContent).toMatch(/Testing/);
    await flush();
    expect(testFn).toHaveBeenCalledWith({ provider: 'groq', apiKey: KEY });
    expect(q('.byok-msg').textContent).toContain('openai/gpt-oss-120b');
    expect(q('.byok-msg').classList.contains('ok')).toBe(true);
    expect(root.innerHTML).not.toContain(KEY);
  });

  it('shows the plain reason when the test fails', async () => {
    mountSection(async () => ({ ok: false, message: 'The provider says this key is not valid.' }));
    type(q<HTMLInputElement>('input[aria-label="API key"]'), KEY);
    btn('Test key', q('.byok-form')).click();
    await flush();
    expect(q('.byok-msg').textContent).toBe('The provider says this key is not valid.');
    expect(q('.byok-msg').classList.contains('bad')).toBe(true);
  });

  it('refuses an invalid key before any request and keeps the key out of the message', async () => {
    const { testFn } = mountSection();
    type(q<HTMLInputElement>('input[aria-label="API key"]'), 'short');
    btn('Test key', q('.byok-form')).click();
    await flush();
    expect(testFn).not.toHaveBeenCalled();
    expect(q('.byok-msg').textContent).toMatch(/short/i);
    expect(q('.byok-msg').textContent).not.toContain('short"');
  });

  it('saves to this tab by default, clears the field, and shows the key masked', () => {
    mountSection();
    type(q<HTMLInputElement>('input[aria-label="API key"]'), KEY);
    btn('Save key', q('.byok-form')).click();
    expect(window.sessionStorage.getItem(BYOK_STORAGE_KEY)).toContain(KEY);
    expect(window.localStorage.getItem(BYOK_STORAGE_KEY)).toBeNull();
    expect(q<HTMLInputElement>('input[aria-label="API key"]').value).toBe('');
    expect(q('.byok-form').hidden).toBe(true);
    expect(q('.byok-saved').hidden).toBe(false);
    const masked = q('.byok-masked').textContent!;
    expect(masked.startsWith('gsk')).toBe(true);
    expect(masked.endsWith('0123')).toBe(true);
    expect(root.textContent).not.toContain(KEY);
    expect(q('.byok-where').textContent).toBe('This tab only');
  });

  it('saves on the device when Remember is on', () => {
    mountSection();
    type(q<HTMLInputElement>('input[aria-label="API key"]'), KEY);
    const remember = q<HTMLInputElement>('#byok-remember');
    remember.checked = true;
    btn('Save key', q('.byok-form')).click();
    expect(window.localStorage.getItem(BYOK_STORAGE_KEY)).toContain(KEY);
    expect(window.sessionStorage.getItem(BYOK_STORAGE_KEY)).toBeNull();
    expect(q('.byok-where').textContent).toBe('Saved on this device');
  });

  it('stores a model only when it differs from the default', () => {
    mountSection();
    type(q<HTMLInputElement>('input[aria-label="API key"]'), KEY);
    btn('Save key', q('.byok-form')).click();
    expect(store.get()?.userLlm).toEqual({ provider: 'groq', apiKey: KEY });
    btn('Replace', q('.byok-saved')).click();
    type(q<HTMLInputElement>('input[aria-label="Model"]'), 'openai/gpt-oss-20b');
    type(q<HTMLInputElement>('input[aria-label="API key"]'), `${KEY}2`);
    btn('Save key', q('.byok-form')).click();
    expect(store.get()?.userLlm).toMatchObject({ model: 'openai/gpt-oss-20b' });
  });

  it('Replace opens the form with an empty key field, and Cancel keeps the saved key', () => {
    store.save({ provider: 'openai', apiKey: KEY }, false);
    mountSection();
    btn('Replace', q('.byok-saved')).click();
    expect(q('.byok-form').hidden).toBe(false);
    expect(q<HTMLInputElement>('input[aria-label="API key"]').value).toBe('');
    expect(q<HTMLSelectElement>('select').value).toBe('openai');
    btn('Cancel', q('.byok-form')).click();
    expect(q('.byok-form').hidden).toBe(true);
    expect(store.get()?.userLlm.apiKey).toBe(KEY);
  });

  it('Remove erases the key from both storages', () => {
    store.save({ provider: 'groq', apiKey: KEY }, true);
    window.sessionStorage.setItem(BYOK_STORAGE_KEY, window.localStorage.getItem(BYOK_STORAGE_KEY)!);
    mountSection();
    btn('Remove', q('.byok-saved')).click();
    expect(window.sessionStorage.getItem(BYOK_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(BYOK_STORAGE_KEY)).toBeNull();
    expect(q('.byok-form').hidden).toBe(false);
  });

  it('tests the saved key without showing it, and the switch turns it off and on', async () => {
    store.save({ provider: 'groq', apiKey: KEY }, false);
    const { testFn } = mountSection();
    btn('Test key', q('.byok-saved')).click();
    await flush();
    expect(testFn).toHaveBeenCalledWith({ provider: 'groq', apiKey: KEY });
    const sw = q('button[role="switch"]');
    expect(sw.getAttribute('aria-checked')).toBe('true');
    sw.click();
    expect(store.active()).toBeUndefined();
    expect(sw.getAttribute('aria-checked')).toBe('false');
    sw.click();
    expect(store.active()).toBeDefined();
  });

  it('follows a change made elsewhere, like the notice switching the key off', () => {
    store.save({ provider: 'groq', apiKey: KEY }, false);
    mountSection();
    store.setEnabled(false);
    expect(q('button[role="switch"]').getAttribute('aria-checked')).toBe('false');
  });
});

describe('settings modal with the section (BY-1)', () => {
  function open(section?: 'byok') {
    const layers = createLayerHost(root);
    const mem: Record<string, string> = {};
    const prefs = createPrefs({ getItem: (k) => mem[k] ?? null, setItem: (k, v) => void (mem[k] = v) });
    const voice: VoiceHook = { status: () => ({ engine: 'browser voice' }), preview: vi.fn(), engines: () => [{ id: 'browser', label: 'Browser voice', available: true }], choose: vi.fn() };
    openSettings(layers, document.getElementById('opener'), { prefs, voice, checkBackend: async () => true, lastProvider: () => undefined, byok: { store, test: async () => ({ ok: true, provider: 'groq', model: 'm', latencyMs: 1 }) } }, { section });
  }

  it('shows the section titled "Use my own API key" and an AI key row in the status block', () => {
    open();
    expect(q('.byok .section-title').textContent).toBe('Use my own API key');
    const rows = Object.fromEntries([...root.querySelectorAll('.status-block dt')].map((dt) => [dt.textContent, dt.nextElementSibling!.textContent]));
    expect(rows['AI key']).toBe('shared service');
  });

  it('names the provider in the status block once a key is saved and on', () => {
    store.save({ provider: 'anthropic', apiKey: KEY }, false);
    open();
    const rows = Object.fromEntries([...root.querySelectorAll('.status-block dt')].map((dt) => [dt.textContent, dt.nextElementSibling!.textContent]));
    expect(rows['AI key']).toBe('your own (Anthropic)');
  });

  it('puts the cursor in the key field when opened for "Fix my key"', () => {
    open('byok');
    expect(document.activeElement).toBe(q('input[aria-label="API key"]'));
  });
});

describe('failure notice (BY-6)', () => {
  it('stays hidden until a request with the key fails, then names the cause and offers both buttons', () => {
    const onFix = vi.fn();
    const onSwitched = vi.fn();
    const n = createByokNotice({ store, onFix, onSwitched });
    root.append(n.el);
    expect(n.el.hidden).toBe(true);
    store.save({ provider: 'groq', apiKey: KEY }, false);
    store.reportFailure({ cause: 'invalid_key', provider: 'groq' });
    expect(n.el.hidden).toBe(false);
    expect(n.el.textContent).toContain('Groq');
    expect(n.el.textContent).toContain('not valid');
    expect(n.el.textContent).not.toContain(KEY);
    expect([...n.el.querySelectorAll('button')].map((b) => b.textContent)).toEqual([FIX_KEY_LABEL, SWITCH_SHARED_LABEL]);
    btn(FIX_KEY_LABEL, n.el).click();
    expect(onFix).toHaveBeenCalled();
    expect(store.active()).toBeDefined();
  });

  it('switches to the shared service only when the button is pressed, and then retries', () => {
    const onSwitched = vi.fn();
    const n = createByokNotice({ store, onFix: vi.fn(), onSwitched });
    root.append(n.el);
    store.save({ provider: 'groq', apiKey: KEY }, true);
    store.reportFailure({ cause: 'quota', provider: 'groq' });
    expect(store.active()).toBeDefined();
    btn(SWITCH_SHARED_LABEL, n.el).click();
    expect(store.active()).toBeUndefined();
    expect(store.get()?.userLlm.apiKey).toBe(KEY);
    expect(n.el.hidden).toBe(true);
    expect(onSwitched).toHaveBeenCalledTimes(1);
  });

  it('goes away after a good answer and after the key is replaced', () => {
    const n = createByokNotice({ store, onFix: vi.fn(), onSwitched: vi.fn() });
    root.append(n.el);
    store.reportFailure({ cause: 'timeout', provider: 'groq' });
    expect(n.el.hidden).toBe(false);
    store.clearFailure();
    expect(n.el.hidden).toBe(true);
  });
});

describe('words and status line (BY-6, BY-7)', () => {
  it('writes a calm sentence that names the provider and the cause, for every cause', () => {
    for (const cause of ['invalid_key', 'no_access', 'model_not_found', 'rate_limited', 'quota', 'rejected', 'timeout', 'unreachable', 'provider_error', 'bad_response', 'blocked_url'] as const) {
      const text = friendlyMessage({ kind: 'user_key', cause, provider: 'openai' }, 'chat');
      expect(text).toContain('OpenAI');
      expect(text).toContain('your own key');
      expect(text.length).toBeGreaterThan(40);
    }
  });

  it('shows "Using your key" with the provider and model in the status line, and nothing for shared answers', () => {
    const base = { provider: 'groq', model: 'openai/gpt-oss-120b', latencyMs: 400, totalMs: 410, usage: {}, fallbackFrom: [] };
    const mine = statusFromMeta({ ...base, byok: true });
    expect(formatStatus(mine).slice(0, 3)).toEqual(['Using your key', 'groq', 'openai/gpt-oss-120b']);
    expect(formatTelemetry(mine)).toContain('groq (your key)');
    const shared = statusFromMeta(base);
    expect(formatStatus(shared)).not.toContain('Using your key');
    expect(formatTelemetry(shared).startsWith('groq |')).toBe(true);
    expect(formatStatus(statusFromMetas([{ ...base, byok: true }], [{ ...base, byok: true }, base]))[0]).toBe('Using your key');
  });
});
