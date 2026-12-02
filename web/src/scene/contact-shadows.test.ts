import { describe, expect, it } from 'vitest';
import { skipsFrame } from './contact-shadows';

describe('skipsFrame', () => {
  it('draws on even frames', () => {
    expect(skipsFrame(0, [true], [true])).toBe(false);
    expect(skipsFrame(2, [false], [false])).toBe(false);
  });
  it('skips odd frames while nothing changed', () => {
    expect(skipsFrame(1, [true, false], [true, false])).toBe(true);
  });
  it('does not skip an odd frame when a region turned off, so its decal goes at once', () => {
    expect(skipsFrame(1, [true, false], [true, true])).toBe(false);
  });
  it('does not skip an odd frame when a region turned on', () => {
    expect(skipsFrame(3, [true, true], [true, false])).toBe(false);
  });
});
