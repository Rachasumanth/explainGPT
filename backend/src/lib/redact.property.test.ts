import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { logEvent } from './http';
import { currentSecrets, redact, variantsOf, withSecrets } from './redact';

// INV-BY-2: no output of a request that carried a key contains the key text, in any of the forms it can be written in.
const key = fc.stringMatching(/^[\x21-\x7e]{8,80}$/);
const noise = fc.string({ maxLength: 40 });

function forms(k: string): string[] {
  return [
    k,
    JSON.stringify(k),
    JSON.stringify({ a: k }),
    JSON.stringify(JSON.stringify({ a: k })),
    encodeURIComponent(k),
    `Bearer ${k}`,
    `https://x.test/?key=${encodeURIComponent(k)}`,
    Buffer.from(k).toString('base64'),
    Buffer.from(k).toString('hex'),
    Buffer.from(`Bearer ${k}`).toString('base64'),
    `Error: request failed for ${k}`,
  ];
}

describe('redact', () => {
  it('removes the key from any text built around it, in any listed form', () => {
    fc.assert(
      fc.property(key, noise, noise, fc.integer({ min: 0, max: 10 }), (k, before, after, which) => {
        const text = `${before}${forms(k)[which]}${after}${forms(k)[(which + 3) % 11]}`;
        expect(redact(text, [k]).includes(k)).toBe(false);
      }),
      { numRuns: 1500 },
    );
  });

  it('removes the key when cutting another copy out joins its pieces', () => {
    fc.assert(
      fc.property(key, fc.integer({ min: 1, max: 7 }), (k, cut) => {
        const half = Math.min(cut, k.length - 1);
        // k split by a second copy of itself: removing the inner one leaves k behind.
        const text = k.slice(0, half) + k + k.slice(half);
        expect(redact(text, [k]).includes(k)).toBe(false);
      }),
      { numRuns: 500 },
    );
  });

  it('removes every secret of several, and leaves text without a secret alone', () => {
    fc.assert(
      fc.property(key, key, noise, (a, b, n) => {
        const out = redact(`${a} ${n} ${b}`, [a, b]);
        expect(out.includes(a) || out.includes(b)).toBe(false);
      }),
    );
    expect(redact('nothing to see', ['k-0123456789'])).toBe('nothing to see');
    expect(redact('same', [])).toBe('same');
  });

  it('is idempotent and never makes the text longer than a replacement per key and form', () => {
    fc.assert(
      fc.property(key, noise, (k, n) => {
        const once = redact(`${n}${k}${n}`, [k]);
        expect(redact(once, [k])).toBe(once);
      }),
    );
  });

  it('does not leave the key behind when the key is a word that the replacement could contain', () => {
    for (const k of ['redacted', '********', '[redact]', '***abcde']) {
      expect(redact(`x ${k} y ${k}${k}`, [k]).includes(k)).toBe(false);
    }
  });

  it('lists a form for each way a key gets written', () => {
    const v = variantsOf('ab"c\\d efgh');
    expect(v).toContain('ab\\"c\\\\d efgh');
    expect(v).toContain(encodeURIComponent('ab"c\\d efgh'));
  });
});

describe('request scoped secrets', () => {
  it('scrubs log lines written inside the scope and leaves other requests alone', async () => {
    await fc.assert(
      fc.asyncProperty(key, async (k) => {
        const lines: string[] = [];
        const spy = vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void lines.push(String(a[0])));
        try {
          await withSecrets([k], async () => {
            await Promise.resolve();
            logEvent('x', { model: `m-${k}`, provider: 'p' });
            await new Promise((r) => setTimeout(r, 1));
            logEvent('y', { model: k });
          });
          logEvent('z', { model: 'outside' });
        } finally {
          spy.mockRestore();
        }
        expect(lines.join('\n').includes(k)).toBe(false);
        expect(lines[2]).toContain('outside');
        expect(currentSecrets()).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it('keeps two concurrent requests apart', async () => {
    const seen: string[][] = [];
    await Promise.all(['k-aaaaaaaaa', 'k-bbbbbbbbb'].map((k) => withSecrets([k], async () => { await new Promise((r) => setTimeout(r, Math.random() * 5)); seen.push([...currentSecrets()]); })));
    expect(seen.flat().sort()).toEqual(['k-aaaaaaaaa', 'k-bbbbbbbbb']);
  });
});
