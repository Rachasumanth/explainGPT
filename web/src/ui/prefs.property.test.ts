import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CHAT_PCT, parsePrefs, POLICIES, RATE } from './prefs';

describe('prefs parsing invariants', () => {
  it('returns a value inside every bound for any stored JSON', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (raw) => {
        const p = parsePrefs(raw);
        expect(p.rate).toBeGreaterThanOrEqual(RATE.min);
        expect(p.rate).toBeLessThanOrEqual(RATE.max);
        expect(p.musicVolume).toBeGreaterThanOrEqual(0);
        expect(p.musicVolume).toBeLessThanOrEqual(1);
        expect(p.effectsVolume).toBeGreaterThanOrEqual(0);
        expect(p.effectsVolume).toBeLessThanOrEqual(1);
        expect(POLICIES).toContain(p.policy);
        expect(['local', 'browser']).toContain(p.voice);
        expect(['left', 'right']).toContain(p.layout.side);
        expect(p.layout.chatPct).toBeGreaterThanOrEqual(CHAT_PCT.min);
        expect(p.layout.chatPct).toBeLessThanOrEqual(CHAT_PCT.max);
        expect(typeof p.captions).toBe('boolean');
      }),
    );
  });

  it('is stable: parsing its own output changes nothing', () => {
    fc.assert(fc.property(fc.jsonValue(), (raw) => {
      const once = parsePrefs(raw);
      expect(parsePrefs(JSON.parse(JSON.stringify(once)))).toEqual(once);
    }));
  });
});
