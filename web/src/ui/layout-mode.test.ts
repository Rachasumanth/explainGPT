import { describe, expect, it } from 'vitest';
import { keyboardInset, keyboardOpen, isTouchFirst, layoutFor } from './layout-mode';

describe('layoutFor (RS-1 to RS-4)', () => {
  const at = (width: number, height: number) => layoutFor({ width, height });

  it('gives the phone sizes of RS-15 a single column with a bottom bar', () => {
    for (const [w, h] of [[360, 640], [390, 844], [412, 915]] as const) {
      expect(at(w, h)).toEqual({ mode: 'phone', orientation: 'portrait', nav: 'bottom', stacked: true });
    }
  });

  it('puts a phone on its side next to the chat and hides the rail behind a menu', () => {
    expect(at(844, 390)).toEqual({ mode: 'phone', orientation: 'landscape', nav: 'menu', stacked: false });
    expect(at(915, 412).mode).toBe('phone');
  });

  it('keeps the rail on tablets and stacks only in portrait', () => {
    expect(at(768, 1024)).toEqual({ mode: 'tablet', orientation: 'portrait', nav: 'rail', stacked: true });
    expect(at(820, 1180)).toEqual({ mode: 'tablet', orientation: 'portrait', nav: 'rail', stacked: true });
    expect(at(900, 600)).toEqual({ mode: 'tablet', orientation: 'landscape', nav: 'rail', stacked: false });
  });

  it('switches to desktop at 1024 px wide, tablets in landscape included', () => {
    expect(at(1023, 768).mode).toBe('tablet');
    expect(at(1024, 768)).toEqual({ mode: 'desktop', orientation: 'landscape', nav: 'rail', stacked: false });
    expect(at(1440, 900).mode).toBe('desktop');
  });

  it('treats 639 and 640 px portrait as phone and tablet', () => {
    expect(at(639, 1000).mode).toBe('phone');
    expect(at(640, 1000).mode).toBe('tablet');
  });

  it('does not turn a short desktop window into a phone', () => {
    expect(at(1280, 420).mode).toBe('desktop');
  });
});

describe('keyboardInset', () => {
  it('is the height the keyboard covers', () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 520, visualTop: 0 })).toBe(324);
  });

  it('subtracts the scroll the browser added to keep the field in view', () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 520, visualTop: 100 })).toBe(224);
  });

  it('is zero for numbers that do not make sense', () => {
    expect(keyboardInset({ layoutHeight: 0, visualHeight: 520, visualTop: 0 })).toBe(0);
    expect(keyboardInset({ layoutHeight: 844, visualHeight: Number.NaN, visualTop: 0 })).toBe(0);
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 900, visualTop: 0 })).toBe(0);
  });

  it('does not call a browser toolbar a keyboard', () => {
    expect(keyboardOpen(keyboardInset({ layoutHeight: 844, visualHeight: 790, visualTop: 0 }))).toBe(false);
    expect(keyboardOpen(keyboardInset({ layoutHeight: 844, visualHeight: 500, visualTop: 0 }))).toBe(true);
  });
});

describe('isTouchFirst', () => {
  it('follows the primary pointer, and a touch screen without hover', () => {
    expect(isTouchFirst({ coarsePointer: true, noHover: true, maxTouchPoints: 5 })).toBe(true);
    expect(isTouchFirst({ coarsePointer: false, noHover: true, maxTouchPoints: 1 })).toBe(true);
    expect(isTouchFirst({ coarsePointer: false, noHover: false, maxTouchPoints: 10 })).toBe(false);
  });
});
