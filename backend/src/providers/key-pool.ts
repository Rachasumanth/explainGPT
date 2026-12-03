export const COOLDOWN_TRANSIENT_MS = 2 * 60_000; // 429, 5xx, timeouts
export const COOLDOWN_AUTH_MS = 5 * 60_000; // 401, 402, 403
// A refused or reset connection is more often a blip in this container's network than a dead provider, and when every
// provider fails that way at once the whole cascade would otherwise be parked for 2 minutes after one bad second.
export const COOLDOWN_NETWORK_MS = 15_000;

export interface PooledKey {
  value: string;
  // Stable label for logs. Never derived from the key material.
  label: string;
}

// Round robin over keys, skipping ones that are cooling down. State lives in the process, which is
// enough here: a Lambda container keeps it between calls and a cold container just starts clean.
export class KeyPool {
  private cursor = 0;
  private readonly until = new Map<number, number>();

  constructor(private readonly keys: string[], private readonly now: () => number = Date.now) {}

  get size(): number {
    return this.keys.length;
  }

  // Returns the next usable key, skipping any in `exclude`, or undefined when none are usable.
  next(exclude: ReadonlySet<number> = new Set()): { index: number; key: PooledKey } | undefined {
    const n = this.keys.length;
    for (let step = 0; step < n; step++) {
      const index = (this.cursor + step) % n;
      if (exclude.has(index)) continue;
      if ((this.until.get(index) ?? 0) > this.now()) continue;
      this.cursor = (index + 1) % n;
      return { index, key: { value: this.keys[index]!, label: `key${index + 1}` } };
    }
    return undefined;
  }

  // A shorter cooldown never replaces a longer one: a 429 must not shorten the hour a 401 asked for.
  cool(index: number, ms: number): void {
    this.until.set(index, Math.max(this.until.get(index) ?? 0, this.now() + ms));
  }

  // For trouble that is the provider's, not the key's: a timeout, a 5xx or an unknown model.
  coolAll(ms: number): void {
    for (let i = 0; i < this.keys.length; i++) this.cool(i, ms);
  }

  available(): number {
    let count = 0;
    for (let i = 0; i < this.keys.length; i++) if ((this.until.get(i) ?? 0) <= this.now()) count++;
    return count;
  }
}

export function parseKeyList(raw: string | undefined): string[] {
  if (!raw) return [];
  return [...new Set(raw.split(',').map((k) => k.trim().replace(/^["']|["']$/g, '')).filter(Boolean))];
}
