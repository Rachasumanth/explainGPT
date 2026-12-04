// @vitest-environment happy-dom
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudioGate, shouldShowGate, type GateInput } from './audio-gate';

describe('shouldShowGate (RS-9)', () => {
  const base: GateInput = { touch: true, muted: false, lessonActive: true, locked: true };

  it('asks for a tap only on a touch device, in a lesson, with sound wanted and blocked', () => {
    expect(shouldShowGate(base)).toBe(true);
    expect(shouldShowGate({ ...base, touch: false })).toBe(false);
    expect(shouldShowGate({ ...base, muted: true })).toBe(false);
    expect(shouldShowGate({ ...base, lessonActive: false })).toBe(false);
    expect(shouldShowGate({ ...base, locked: false })).toBe(false);
  });

  it('is true for exactly one of the sixteen combinations', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), (touch, muted, lessonActive, locked) => {
        expect(shouldShowGate({ touch, muted, lessonActive, locked })).toBe(touch && !muted && lessonActive && locked);
      }),
    );
  });
});

describe('audio gate overlay', () => {
  let state: GateInput;
  let unlocked: number;
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.replaceChildren();
    state = { touch: true, muted: false, lessonActive: false, locked: true };
    unlocked = 0;
  });
  afterEach(() => vi.useRealTimers());

  const make = () => createAudioGate({ parent: document.body, read: () => state, unlock: () => void unlocked++ });
  const overlay = () => document.querySelector<HTMLElement>('.audio-gate')!;

  it('shows "Tap to start" when a lesson begins with the sound blocked, and goes after the tap', () => {
    const gate = make();
    expect(overlay().hidden).toBe(true);
    state.lessonActive = true;
    gate.refresh();
    expect(overlay().hidden).toBe(false);
    expect(overlay().textContent).toContain('Tap to start');
    overlay().querySelector('button')!.click();
    expect(unlocked).toBe(1);
    expect(overlay().hidden).toBe(true);
    gate.dispose();
  });

  it('goes away by itself once the sound is unlocked some other way, and stops its timer', () => {
    const gate = make();
    state.lessonActive = true;
    gate.refresh();
    state.locked = false;
    vi.advanceTimersByTime(500);
    expect(overlay().hidden).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    gate.dispose();
  });

  it('comes back when the browser blocks the sound again, and leaves no timer behind on dispose', () => {
    const gate = make();
    state.lessonActive = true;
    state.locked = false;
    gate.refresh();
    expect(overlay().hidden).toBe(true);
    state.locked = true;
    gate.refresh();
    expect(overlay().hidden).toBe(false);
    gate.dispose();
    expect(vi.getTimerCount()).toBe(0);
    expect(document.querySelector('.audio-gate')).toBeNull();
  });
});
