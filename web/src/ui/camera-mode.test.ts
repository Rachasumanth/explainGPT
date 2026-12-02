import { describe, expect, it } from 'vitest';
import { CAMERA_SHOTS } from '../lib/schema';
import { AUTO, SHOT_MENU, TABS, isShotPreset, modeForShot, modeForTab, presetFor, shotLabel, tabOf } from './camera-mode';

describe('camera modes', () => {
  it('maps the tabs to the presets of the spec and 360 to the orbit', () => {
    expect(TABS).toEqual(['auto', 'front', 'face', 'board', 'tools', '360']);
    expect(presetFor(modeForTab('front'))).toBe('wide');
    expect(presetFor(modeForTab('face'))).toBe('teacher_close');
    expect(presetFor(modeForTab('board'))).toBe('board');
    expect(presetFor(modeForTab('tools'))).toBe('table');
    expect(presetFor(modeForTab('360'))).toBe('orbit_360');
  });

  it('leaves the camera to the director only in Auto', () => {
    expect(presetFor(AUTO)).toBeUndefined();
    expect(modeForTab('auto')).toEqual(AUTO);
    for (const tab of TABS.filter((t) => t !== 'auto')) expect(presetFor(modeForTab(tab))).toBeDefined();
    expect(presetFor(modeForShot('lab_bench'))).toBe('lab_bench');
  });

  it('lists the eight shots of the menu in the spec order and covers every shot the chat route can return', () => {
    expect(SHOT_MENU.map((s) => s.label)).toEqual([
      'Overview', 'Two-shot', 'Hero angle', 'Face closeup', 'Board focus', 'Over-the-shoulder board', 'Over-the-shoulder tool', 'Lab bench',
    ]);
    for (const shot of CAMERA_SHOTS) expect(isShotPreset(shot)).toBe(true);
    expect(isShotPreset('wide')).toBe(false);
  });

  it('highlights a tab or a shot, never both', () => {
    expect(tabOf(modeForTab('board'))).toBe('board');
    expect(tabOf(modeForShot('two_shot'))).toBeUndefined();
    expect(shotLabel(modeForShot('two_shot'))).toBe('Two-shot');
    expect(shotLabel(modeForTab('board'))).toBeUndefined();
  });
});
