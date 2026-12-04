// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { BYOK_STORAGE_KEY, createByokStore, describeStored, maskKey } from './byok-store';

const KEY = 'tkn-abcdefghijklmnopqrstuvwxyz0123';
const llm = { provider: 'groq' as const, apiKey: KEY };

function storages() {
  return { session: window.sessionStorage, local: window.localStorage };
}
function fresh() {
  window.sessionStorage.clear();
  window.localStorage.clear();
  const { session, local } = storages();
  return { session, local, store: createByokStore(session, local) };
}

describe('maskKey (BY-4)', () => {
  it('shows the first 3 and last 4 characters of a normal key and hides the rest', () => {
    const m = maskKey(KEY);
    expect(m.startsWith('tkn')).toBe(true);
    expect(m.endsWith('0123')).toBe(true);
    expect(m).not.toContain('abcdefg');
  });

  it('shows less of a short key, so a masked key is never mostly on show', () => {
    const m = maskKey('abcdefgh');
    expect(m.startsWith('a')).toBe(true);
    expect(m.endsWith('gh')).toBe(true);
    expect(m.replace(/[\u2022]/g, '')).toBe('agh');
  });

  it('never returns the key itself', () => {
    for (const k of ['12345678', 'x'.repeat(20), KEY, 'k'.repeat(512)]) expect(maskKey(k)).not.toBe(k);
  });
});

describe('byok store (BY-4, BY-8, BY-9)', () => {
  it('keeps a key in sessionStorage by default and nowhere else', () => {
    const { store, session, local } = fresh();
    store.save(llm, false);
    expect(session.getItem(BYOK_STORAGE_KEY)).toContain(KEY);
    expect(local.getItem(BYOK_STORAGE_KEY)).toBeNull();
    expect(store.get()).toMatchObject({ remember: false, enabled: true, userLlm: llm });
  });

  it('keeps it in localStorage only when asked to remember', () => {
    const { store, session, local } = fresh();
    store.save(llm, true);
    expect(local.getItem(BYOK_STORAGE_KEY)).toContain(KEY);
    expect(session.getItem(BYOK_STORAGE_KEY)).toBeNull();
  });

  it('moves a key from one storage to the other and never leaves two copies', () => {
    const { store, session, local } = fresh();
    store.save(llm, true);
    store.save({ ...llm, apiKey: `${KEY}-two` }, false);
    expect(local.getItem(BYOK_STORAGE_KEY)).toBeNull();
    expect(session.getItem(BYOK_STORAGE_KEY)).toContain('-two');
  });

  it('removes the key from both storages (Remove)', () => {
    const { store, session, local } = fresh();
    session.setItem(BYOK_STORAGE_KEY, JSON.stringify({ userLlm: llm, remember: false, enabled: true }));
    local.setItem(BYOK_STORAGE_KEY, JSON.stringify({ userLlm: llm, remember: true, enabled: true }));
    store.remove();
    expect(session.getItem(BYOK_STORAGE_KEY)).toBeNull();
    expect(local.getItem(BYOK_STORAGE_KEY)).toBeNull();
    expect(store.get()).toBeUndefined();
  });

  it('on sign-out drops a session key and keeps a remembered one (BY-8)', () => {
    const a = fresh();
    a.store.save(llm, false);
    a.store.clearSession();
    expect(a.store.get()).toBeUndefined();
    const b = fresh();
    b.store.save(llm, true);
    b.store.clearSession();
    expect(b.store.get()?.userLlm.apiKey).toBe(KEY);
  });

  it('switching off keeps the key but stops sending it', () => {
    const { store } = fresh();
    store.save(llm, true);
    expect(store.active()).toEqual(llm);
    store.setEnabled(false);
    expect(store.active()).toBeUndefined();
    expect(store.get()?.userLlm.apiKey).toBe(KEY);
    store.setEnabled(true);
    expect(store.active()).toEqual(llm);
  });

  it('treats a damaged or invalid entry as no key and removes it', () => {
    const { store, session } = fresh();
    for (const raw of ['not json', '{}', JSON.stringify({ userLlm: { provider: 'groq', apiKey: 'short' }, remember: false, enabled: true }), JSON.stringify({ userLlm: { provider: 'custom', apiKey: KEY, baseUrl: 'http://x.y/v1', model: 'm' }, remember: false, enabled: true })]) {
      session.setItem(BYOK_STORAGE_KEY, raw);
      expect(store.get()).toBeUndefined();
      expect(session.getItem(BYOK_STORAGE_KEY)).toBeNull();
    }
  });

  it('never writes the key anywhere but its own storage entry', () => {
    const { store, session, local } = fresh();
    store.save(llm, true);
    store.reportFailure({ cause: 'invalid_key', provider: 'groq' });
    const others = [...Object.keys(session), ...Object.keys(local)].filter((k) => k !== BYOK_STORAGE_KEY);
    for (const k of others) expect(session.getItem(k) ?? local.getItem(k)).not.toContain(KEY);
  });

  it('says so when the browser refuses the write instead of pretending it saved', () => {
    const full = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => undefined } as unknown as Storage;
    const store = createByokStore(full, null);
    expect(() => store.save(llm, false)).toThrow(/did not let me save/);
    expect(store.get()).toBeUndefined();
  });

  it('works with no storage at all', () => {
    const store = createByokStore(null, null);
    expect(store.get()).toBeUndefined();
    expect(() => store.save(llm, true)).toThrow();
  });

  it('notifies subscribers and tracks the last failure until the next save or switch on', () => {
    const { store } = fresh();
    const fn = vi.fn();
    const off = store.subscribe(fn);
    store.save(llm, false);
    store.reportFailure({ cause: 'quota', provider: 'groq' });
    expect(store.failure()).toEqual({ cause: 'quota', provider: 'groq' });
    store.clearFailure();
    expect(store.failure()).toBeUndefined();
    expect(fn).toHaveBeenCalledTimes(3);
    off();
    store.remove();
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('describes the saved key without the key', () => {
    const { store } = fresh();
    store.save({ ...llm, model: 'my-model' }, false);
    expect(describeStored(store.get()!)).toBe('Groq \u00b7 my-model');
  });
});
