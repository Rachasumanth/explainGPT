// Where the student's own API key lives: in this browser and nowhere else (BY-4, BY-8, BY-9).
// `sessionStorage` by default, `localStorage` when "Remember on this device" is on. Nothing here is sent to the
// account, the sessions API or the preferences API. The key only leaves the browser inside an AI request.
import { z } from 'zod';
import { BYOK_PROVIDERS, UserLlmSchema, type ByokCause, type UserLlm } from '../../../backend/src/lib/byok';

export const BYOK_STORAGE_KEY = 'explaingpt.byok.v1';

const StoredSchema = z.object({
  userLlm: UserLlmSchema,
  remember: z.boolean(),
  // Off means "use the shared service for now". The key stays saved so the student can turn it back on.
  enabled: z.boolean(),
});
export type StoredByok = z.output<typeof StoredSchema>;

/** The last request the student's key could not answer. The notice above the composer reads this (BY-6). */
export interface KeyFailure {
  cause: ByokCause;
  provider: string;
}

export interface ByokStore {
  /** The saved key, whether or not it is switched on. */
  get(): StoredByok | undefined;
  /** The key to send with AI requests, or undefined when none is saved or it is switched off. */
  active(): UserLlm | undefined;
  save(userLlm: UserLlm, remember: boolean): void;
  setEnabled(enabled: boolean): void;
  /** Erases the key from both storages (BY-4). */
  remove(): void;
  /** Sign-out: a key kept only for this session goes, a remembered one stays (BY-8). */
  clearSession(): void;
  failure(): KeyFailure | undefined;
  reportFailure(f: KeyFailure): void;
  clearFailure(): void;
  subscribe(fn: () => void): () => void;
}

/**
 * First 3 and last 4 characters, the rest as dots. A short key would be mostly on show that way, so keys under 14
 * characters show 1 and 2.
 */
export function maskKey(key: string): string {
  const [head, tail] = key.length >= 14 ? [3, 4] : [1, 2];
  return `${key.slice(0, head)}${'\u2022'.repeat(Math.min(12, Math.max(4, key.length - head - tail)))}${key.slice(-tail)}`;
}

/** One line for the saved key: provider and model, never the key. */
export function describeStored(s: StoredByok): string {
  const info = BYOK_PROVIDERS[s.userLlm.provider];
  return `${info.label} \u00b7 ${s.userLlm.model ?? info.defaultModel}`;
}

function read(storage: Storage | null): StoredByok | undefined {
  if (!storage) return undefined;
  let raw: string | null = null;
  try {
    raw = storage.getItem(BYOK_STORAGE_KEY);
  } catch {
    // A blocked or full storage means no saved key, which is a safe answer.
    return undefined;
  }
  if (!raw) return undefined;
  try {
    const parsed = StoredSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
  } catch {
    // Not JSON: treated like any other damaged entry below.
  }
  try {
    storage.removeItem(BYOK_STORAGE_KEY);
  } catch {
    // Nothing more to do if the browser refuses to delete it.
  }
  return undefined;
}

function write(storage: Storage | null, value: StoredByok | undefined): boolean {
  if (!storage) return false;
  try {
    if (value) storage.setItem(BYOK_STORAGE_KEY, JSON.stringify(value));
    else storage.removeItem(BYOK_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function createByokStore(session: Storage | null, local: Storage | null): ByokStore {
  const listeners = new Set<() => void>();
  let lastFailure: KeyFailure | undefined;
  const emit = () => {
    for (const fn of [...listeners]) fn();
  };

  const current = (): StoredByok | undefined => read(session) ?? read(local);

  // Another tab saved or removed a remembered key.
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key === BYOK_STORAGE_KEY) emit();
    });
  }

  return {
    get: current,
    active() {
      const s = current();
      return s?.enabled ? s.userLlm : undefined;
    },
    save(userLlm, remember) {
      const value: StoredByok = { userLlm, remember, enabled: true };
      // Only one copy exists, in the storage that was asked for.
      const [keep, drop] = remember ? [local, session] : [session, local];
      write(drop, undefined);
      if (!write(keep, value)) {
        // The chosen storage refused. A key held only in memory would vanish on reload, so say so by not pretending.
        throw new Error('This browser did not let me save the key.');
      }
      lastFailure = undefined;
      emit();
    },
    setEnabled(enabled) {
      const s = current();
      if (!s) return;
      const next = { ...s, enabled };
      write(s.remember ? local : session, next);
      if (enabled) lastFailure = undefined;
      emit();
    },
    remove() {
      write(session, undefined);
      write(local, undefined);
      lastFailure = undefined;
      emit();
    },
    clearSession() {
      if (read(session)) {
        write(session, undefined);
        lastFailure = undefined;
        emit();
      }
    },
    failure: () => lastFailure,
    reportFailure(f) {
      lastFailure = f;
      emit();
    },
    clearFailure() {
      if (!lastFailure) return;
      lastFailure = undefined;
      emit();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
