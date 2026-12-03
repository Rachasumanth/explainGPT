import { z } from 'zod';

export const POLICIES = ['auto', 'fast', 'best'] as const;
export type Policy = (typeof POLICIES)[number];
export const POLICY_LABEL: Record<Policy, string> = { auto: 'Auto', fast: 'Fast', best: 'Best quality' };

export const CHAT_PCT = { min: 0.28, max: 0.6, fallback: 0.38 } as const;
export const RATE = { min: 0.7, max: 1.3 } as const;

export const prefsSchema = z.object({
  captions: z.boolean().catch(true),
  muted: z.boolean().catch(false),
  rate: z.number().min(RATE.min).max(RATE.max).catch(1),
  musicVolume: z.number().min(0).max(1).catch(0.4),
  effectsVolume: z.number().min(0).max(1).catch(0.7),
  policy: z.enum(POLICIES).catch('auto'),
  voice: z.enum(['local', 'browser']).catch('local'),
  layout: z
    .object({
      side: z.enum(['right', 'left']).catch('right'),
      stageHidden: z.boolean().catch(false),
      chatPct: z.number().min(CHAT_PCT.min).max(CHAT_PCT.max).catch(CHAT_PCT.fallback),
    })
    .catch({ side: 'right', stageHidden: false, chatPct: CHAT_PCT.fallback }),
});

export type Prefs = z.output<typeof prefsSchema>;
export type Layout = Prefs['layout'];

export const DEFAULT_LAYOUT: Layout = { side: 'right', stageHidden: false, chatPct: CHAT_PCT.fallback };

/** Anything unreadable becomes the default for that field, so a corrupt entry never breaks start-up. */
export function parsePrefs(raw: unknown): Prefs {
  return prefsSchema.parse(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {});
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export interface PrefsStore {
  get(): Prefs;
  set(patch: Partial<Omit<Prefs, 'layout'>> & { layout?: Partial<Layout> }): void;
  resetLayout(): void;
  subscribe(fn: (p: Prefs) => void): () => void;
}

export const PREFS_KEY = 'explaingpt.prefs.v1';

export function createPrefs(storage: StorageLike | null | undefined, key = PREFS_KEY): PrefsStore {
  let value: Prefs;
  try {
    value = parsePrefs(JSON.parse(storage?.getItem(key) ?? 'null'));
  } catch {
    // Unreadable storage or a damaged entry: start from the defaults.
    value = parsePrefs({});
  }
  const listeners = new Set<(p: Prefs) => void>();

  function commit(next: Prefs) {
    value = next;
    try {
      storage?.setItem(key, JSON.stringify(value));
    } catch {
      // Private mode or a full disk: the setting still applies for this visit.
    }
    for (const fn of listeners) fn(value);
  }

  return {
    get: () => value,
    set(patch) {
      const { layout, ...rest } = patch;
      commit(parsePrefs({ ...value, ...rest, layout: { ...value.layout, ...layout } }));
    },
    resetLayout() {
      commit({ ...value, layout: { ...DEFAULT_LAYOUT } });
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
