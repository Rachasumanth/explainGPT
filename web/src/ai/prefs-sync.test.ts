import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsBodySchema, type PrefsBody } from '../../../backend/src/lib/threads-schema';
import { createPrefs, parsePrefs, type StorageLike } from '../ui/prefs';
import { createPrefsSync, syncedPrefs } from './prefs-sync';
import type { ApiResult } from './threads-api';

function memory(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

function fakeApi(saved?: PrefsBody) {
  const state = { saved, down: false, puts: [] as PrefsBody[], status: undefined as number | undefined };
  const api = {
    async getPrefs(): Promise<ApiResult<{ prefs?: PrefsBody }>> {
      return state.down ? { ok: false, error: { kind: 'network', message: 'x' } } : { ok: true, prefs: state.saved };
    },
    async putPrefs(_e: 'user' | 'guest', p: PrefsBody): Promise<ApiResult<object>> {
      if (state.down) return { ok: false, error: { kind: 'network', message: 'x' } };
      if (state.status) return { ok: false, error: { kind: 'http', status: state.status, message: 'x' } };
      state.puts.push(p);
      state.saved = p;
      return { ok: true };
    },
  };
  return { api, state };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const remote: PrefsBody = { captions: false, rate: 1.2, voice: 'browser', policy: 'best', layout: { side: 'left', stageHidden: true, chatPct: 0.5 } };

describe('prefs sync (AC-11)', () => {
  it('applies the account\'s saved settings when signing in, and does not send them back', async () => {
    const prefs = createPrefs(memory());
    const { api, state } = fakeApi(remote);
    const sync = createPrefsSync(prefs, api);
    await sync.start();
    expect(syncedPrefs(prefs.get())).toEqual(remote);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(state.puts).toEqual([]);
  });

  it('keeps per device settings, volumes and mute, when it applies the account\'s', async () => {
    const prefs = createPrefs(memory());
    prefs.set({ musicVolume: 0.1, effectsVolume: 0.2, muted: true });
    await createPrefsSync(prefs, fakeApi(remote).api).start();
    expect(prefs.get()).toMatchObject({ musicVolume: 0.1, effectsVolume: 0.2, muted: true, voice: 'browser' });
  });

  it('gives a new account this device\'s settings', async () => {
    const prefs = createPrefs(memory());
    prefs.set({ rate: 0.8, captions: false });
    const { api, state } = fakeApi(undefined);
    await createPrefsSync(prefs, api).start();
    expect(state.puts).toHaveLength(1);
    expect(state.puts[0]).toMatchObject({ rate: 0.8, captions: false });
  });

  it('sends a change after 2 seconds, once, with the latest values', async () => {
    const prefs = createPrefs(memory());
    const { api, state } = fakeApi(remote);
    const sync = createPrefsSync(prefs, api);
    await sync.start();
    prefs.set({ rate: 1.0 });
    prefs.set({ rate: 0.9 });
    await vi.advanceTimersByTimeAsync(1999);
    expect(state.puts).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(2);
    expect(state.puts).toHaveLength(1);
    expect(state.puts[0]!.rate).toBe(0.9);
  });

  it('does not send for settings that stay on the device', async () => {
    const prefs = createPrefs(memory());
    const { api, state } = fakeApi(remote);
    await createPrefsSync(prefs, api).start();
    prefs.set({ musicVolume: 0.9, muted: true });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(state.puts).toEqual([]);
  });

  it('sends nothing before sign-in and after stop', async () => {
    const prefs = createPrefs(memory());
    const { api, state } = fakeApi(remote);
    const sync = createPrefsSync(prefs, api);
    prefs.set({ rate: 1.1 });
    await vi.advanceTimersByTimeAsync(5000);
    await sync.start();
    prefs.set({ rate: 0.8 });
    sync.stop();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(state.puts).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the local settings when the service is down and sends them when it is back', async () => {
    const prefs = createPrefs(memory());
    prefs.set({ rate: 0.75 });
    const { api, state } = fakeApi(undefined);
    state.down = true;
    const sync = createPrefsSync(prefs, api);
    await sync.start();
    expect(prefs.get().rate).toBe(0.75);
    await vi.advanceTimersByTimeAsync(5000);
    state.down = false;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(state.puts.at(-1)).toMatchObject({ rate: 0.75 });
    sync.dispose();
  });

  it('does not retry a body the server refused', async () => {
    const prefs = createPrefs(memory());
    const { api, state } = fakeApi(remote);
    state.status = 400;
    const sync = createPrefsSync(prefs, api);
    await sync.start();
    prefs.set({ rate: 1.0 });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ignores an answer that arrives after sign-out', async () => {
    const prefs = createPrefs(memory());
    let release!: () => void;
    const slow = {
      getPrefs: () => new Promise<ApiResult<{ prefs?: PrefsBody }>>((r) => (release = () => r({ ok: true, prefs: remote }))),
      putPrefs: vi.fn(),
    };
    const sync = createPrefsSync(prefs, slow as never);
    const started = sync.start();
    sync.stop();
    release();
    await started;
    expect(prefs.get().voice).toBe('local');
  });
});

describe('what is synced', () => {
  it('passes the server schema for any settings the app can hold', () => {
    fc.assert(fc.property(fc.jsonValue(), (raw) => {
      expect(PrefsBodySchema.safeParse(syncedPrefs(parsePrefs(raw))).success).toBe(true);
    }));
  });

  it('round trips through the server schema unchanged', () => {
    fc.assert(fc.property(fc.jsonValue(), (raw) => {
      const body = syncedPrefs(parsePrefs(raw));
      expect(PrefsBodySchema.parse(JSON.parse(JSON.stringify(body)))).toEqual(body);
    }));
  });
});
