import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { LOW_START_LEVEL, LOW_START_RATIO, profileFor, type DeviceInfo } from './device-profile';
import { MAX_LEVEL, defaultLimits, featuresOf, initialTier, stepTier } from './quality';

const phone: DeviceInfo = { width: 390, height: 844, coarsePointer: true, deviceMemory: 4, cores: 6, devicePixelRatio: 3 };
const desktop: DeviceInfo = { width: 1440, height: 900, coarsePointer: false, deviceMemory: 8, cores: 8, devicePixelRatio: 2 };

describe('profileFor (RS-8)', () => {
  it('starts a phone low: ratio 1.5, no AO, no bloom, 1024 shadows', () => {
    const p = profileFor(phone);
    expect(p.name).toBe('low');
    expect(p.startPixelRatio).toBe(LOW_START_RATIO);
    const f = featuresOf(p.startLevel);
    expect(f.ssao).toBe(false);
    expect(f.bloom).toBe(false);
    expect(f.shadowSize).toBe(1024);
  });

  it('treats a phone on its side the same way', () => {
    expect(profileFor({ ...phone, width: 844, height: 390 }).name).toBe('low');
  });

  it('keeps a desktop at full quality', () => {
    expect(profileFor(desktop)).toMatchObject({ name: 'standard', startLevel: 0, startPixelRatio: 2, maxPixelRatio: 2 });
  });

  it('starts a tablet low only when it reports little memory or few cores', () => {
    const tablet: DeviceInfo = { width: 820, height: 1180, coarsePointer: true, deviceMemory: 8, cores: 8, devicePixelRatio: 2 };
    expect(profileFor(tablet).name).toBe('standard');
    expect(profileFor({ ...tablet, deviceMemory: 2 }).name).toBe('low');
    expect(profileFor({ ...tablet, cores: 4 }).name).toBe('low');
    // Safari reports neither, so a tablet with no numbers is not guessed to be weak.
    expect(profileFor({ ...tablet, deviceMemory: undefined, cores: undefined }).name).toBe('standard');
  });

  it('does not call a small desktop window a phone', () => {
    expect(profileFor({ ...desktop, width: 480, height: 400 }).name).toBe('standard');
  });

  it('can still step up from the low start when frames come fast', () => {
    const p = profileFor(phone);
    const limits = { ...defaultLimits(phone.devicePixelRatio), max: p.maxPixelRatio };
    let state = { ...initialTier(limits, p.startLevel), pixelRatio: p.startPixelRatio };
    expect(state.level).toBe(LOW_START_LEVEL);
    for (let i = 0; i < 400; i++) state = stepTier(state, 60, limits);
    expect(state.level).toBe(0);
    expect(state.pixelRatio).toBe(limits.max);
  });
});

describe('profileFor properties', () => {
  const info = fc.record({
    width: fc.integer({ min: 200, max: 3000 }),
    height: fc.integer({ min: 200, max: 3000 }),
    coarsePointer: fc.boolean(),
    deviceMemory: fc.option(fc.constantFrom(0.5, 1, 2, 4, 8), { nil: undefined }),
    cores: fc.option(fc.integer({ min: 1, max: 16 }), { nil: undefined }),
    devicePixelRatio: fc.double({ min: 0.5, max: 5, noNaN: true }),
  });

  it('never starts above 1.5 when low, never above 2 at all, and always inside the tier range', () => {
    fc.assert(
      fc.property(info, (d) => {
        const p = profileFor(d);
        expect(p.startPixelRatio).toBeLessThanOrEqual(p.maxPixelRatio);
        expect(p.maxPixelRatio).toBeLessThanOrEqual(2);
        expect(p.startLevel).toBeGreaterThanOrEqual(0);
        expect(p.startLevel).toBeLessThanOrEqual(MAX_LEVEL);
        if (p.name === 'low') {
          expect(p.startPixelRatio).toBeLessThanOrEqual(LOW_START_RATIO);
          expect(featuresOf(p.startLevel)).toMatchObject({ ssao: false, bloom: false, shadowSize: 1024 });
        } else {
          expect(p.startLevel).toBe(0);
        }
      }),
    );
  });

  it('never marks a mouse device low', () => {
    fc.assert(fc.property(info, (d) => {
    expect(profileFor({ ...d, coarsePointer: false }).name).toBe('standard');
  }));
  });
});
