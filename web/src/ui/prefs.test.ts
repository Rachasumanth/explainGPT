import { describe, expect, it, vi } from 'vitest';
import { createPrefs, DEFAULT_LAYOUT, parsePrefs, PREFS_KEY, type StorageLike } from './prefs';

function memory(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}

describe('prefs', () => {
  it('starts from the defaults', () => {
    const p = createPrefs(memory()).get();
    expect(p).toMatchObject({ captions: true, muted: false, rate: 1, policy: 'auto', voice: 'local' });
    expect(p.layout).toEqual(DEFAULT_LAYOUT);
  });

  it('saves changes and reads them back in a new store', () => {
    const store = memory();
    const a = createPrefs(store);
    a.set({ muted: true, rate: 1.2, policy: 'fast', layout: { side: 'left' } });
    const b = createPrefs(store).get();
    expect(b).toMatchObject({ muted: true, rate: 1.2, policy: 'fast' });
    expect(b.layout).toMatchObject({ side: 'left', stageHidden: false });
  });

  it('keeps the other layout fields when one changes, and resets only the layout', () => {
    const a = createPrefs(memory());
    a.set({ layout: { stageHidden: true, chatPct: 0.5 } });
    a.set({ layout: { side: 'left' } });
    expect(a.get().layout).toEqual({ side: 'left', stageHidden: true, chatPct: 0.5 });
    a.set({ muted: true });
    a.resetLayout();
    expect(a.get().layout).toEqual(DEFAULT_LAYOUT);
    expect(a.get().muted).toBe(true);
  });

  it('replaces bad stored values with defaults field by field', () => {
    const bad = JSON.stringify({ rate: 9, policy: 'turbo', muted: 'yes', layout: { chatPct: 5, side: 'left' }, captions: false });
    const p = createPrefs(memory({ [PREFS_KEY]: bad })).get();
    expect(p).toMatchObject({ rate: 1, policy: 'auto', muted: false, captions: false });
    expect(p.layout).toEqual({ side: 'left', stageHidden: false, chatPct: DEFAULT_LAYOUT.chatPct });
  });

  it('survives garbage, arrays, a missing storage and a storage that throws', () => {
    expect(createPrefs(memory({ [PREFS_KEY]: '{nope' })).get().rate).toBe(1);
    expect(parsePrefs([1, 2])).toEqual(parsePrefs({}));
    expect(parsePrefs(null).captions).toBe(true);
    expect(createPrefs(null).get().captions).toBe(true);
    const throwing: StorageLike = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    const s = createPrefs(throwing);
    s.set({ muted: true });
    expect(s.get().muted).toBe(true);
  });

  it('notifies subscribers until they unsubscribe', () => {
    const s = createPrefs(memory());
    const fn = vi.fn();
    const off = s.subscribe(fn);
    s.set({ captions: false });
    off();
    s.set({ captions: true });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0]![0].captions).toBe(false);
  });
});
