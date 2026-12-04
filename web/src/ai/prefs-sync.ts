import { PrefsBodySchema, type PrefsBody } from '../../../backend/src/lib/threads-schema';
import type { Prefs, PrefsStore } from '../ui/prefs';
import { backoffMs, type OutboxTimers } from './outbox';
import type { ThreadsApi } from './threads-api';

// Settings that follow a signed-in user to another device (AC-11). Volumes and mute stay per device.
export function syncedPrefs(p: Prefs): PrefsBody {
  return { captions: p.captions, rate: p.rate, voice: p.voice, policy: p.policy, layout: { side: p.layout.side, stageHidden: p.layout.stageHidden, chatPct: p.layout.chatPct } };
}

export interface PrefsSync {
  /** Call after sign-in and on load while signed in. The account's saved settings win, and a new account takes this device's. */
  start(): Promise<void>;
  /** Signed out: stop sending. Settings on this device stay as they are. */
  stop(): void;
  dispose(): void;
}

const DEBOUNCE_MS = 2000;

export function createPrefsSync(prefs: PrefsStore, api: Pick<ThreadsApi, 'getPrefs' | 'putPrefs'>, timers?: OutboxTimers): PrefsSync {
  const t = timers ?? { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };
  let active = false;
  // Bumped on start and stop, so an answer for an earlier sign-in is ignored.
  let epoch = 0;
  let lastSent = '';
  let timer: unknown;
  let attempt = 0;

  const key = () => JSON.stringify(syncedPrefs(prefs.get()));

  function schedule(ms: number) {
    t.clear(timer);
    // One timer at most, cleared by stop and dispose (PR-9).
    timer = t.set(() => void push(), ms);
  }

  async function push() {
    timer = undefined;
    if (!active) return;
    const mine = epoch;
    const body = syncedPrefs(prefs.get());
    const sent = JSON.stringify(body);
    if (sent === lastSent) return;
    const r = await api.putPrefs('user', PrefsBodySchema.parse(body));
    if (mine !== epoch || !active) return;
    if (r.ok) {
      lastSent = sent;
      attempt = 0;
      // Changed again while this was out.
      if (key() !== lastSent) schedule(DEBOUNCE_MS);
      return;
    }
    // A refused body would be refused again. Anything else is tried again, longer each time.
    if (r.error.kind === 'http' && r.error.status !== undefined && r.error.status < 500 && r.error.status !== 408) return;
    schedule(backoffMs(++attempt));
  }

  const off = prefs.subscribe(() => {
    if (active && key() !== lastSent) schedule(DEBOUNCE_MS);
  });

  return {
    async start() {
      const mine = ++epoch;
      active = true;
      attempt = 0;
      const r = await api.getPrefs('user');
      if (mine !== epoch) return;
      if (!r.ok) {
        // Offline or the service is down. The local settings stay, and they are sent when it answers.
        lastSent = '';
        schedule(backoffMs(++attempt));
        return;
      }
      if (r.prefs) {
        const server = r.prefs;
        // The values are applied first and marked as sent, so applying them does not send them back.
        prefs.set({ ...server, layout: { ...server.layout } });
        lastSent = key();
        return;
      }
      lastSent = '';
      await push();
    },

    stop() {
      epoch++;
      active = false;
      t.clear(timer);
      timer = undefined;
    },

    dispose() {
      this.stop();
      off();
    },
  };
}
