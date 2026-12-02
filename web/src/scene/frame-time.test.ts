import { describe, expect, it } from 'vitest';
import { WALL_DT_MAX, wallClockDt } from './frame-time';

describe('wallClockDt', () => {
  it('passes a slow frame through, so a 1 s wipe lasts 1 s at 2 fps', () => {
    expect(wallClockDt(0.5)).toBe(0.5);
    expect(wallClockDt(0.5) * 2).toBe(1);
  });
  it('cuts a stall at the maximum', () => {
    expect(wallClockDt(60)).toBe(WALL_DT_MAX);
  });
  it('never goes negative', () => {
    expect(wallClockDt(-1)).toBe(0);
  });
});
