import type { CameraPreset } from '../scene/api';

export const TABS = ['auto', 'front', 'face', 'board', 'tools', '360'] as const;
export type Tab = (typeof TABS)[number];

export const TAB_LABEL: Record<Tab, string> = { auto: 'Auto', front: 'Front', face: 'Face', board: 'Board', tools: 'Tools', '360': '360' };

const TAB_PRESET: Record<Exclude<Tab, 'auto'>, CameraPreset> = {
  front: 'wide',
  face: 'teacher_close',
  board: 'board',
  tools: 'table',
  '360': 'orbit_360',
};

export const SHOT_MENU: ReadonlyArray<{ shot: CameraPreset; label: string }> = [
  { shot: 'overview', label: 'Overview' },
  { shot: 'two_shot', label: 'Two-shot' },
  { shot: 'hero_angle', label: 'Hero angle' },
  { shot: 'face_closeup', label: 'Face closeup' },
  { shot: 'board_focus', label: 'Board focus' },
  { shot: 'ots_board', label: 'Over-the-shoulder board' },
  { shot: 'ots_tool', label: 'Over-the-shoulder tool' },
  { shot: 'lab_bench', label: 'Lab bench' },
];

// `auto` hands the camera to the lesson director. The other two hold one camera until the student picks Auto (UI-15).
export type CameraMode = { kind: 'auto' } | { kind: 'tab'; tab: Exclude<Tab, 'auto'> } | { kind: 'shot'; shot: CameraPreset };

export const AUTO: CameraMode = { kind: 'auto' };

export function modeForTab(tab: Tab): CameraMode {
  return tab === 'auto' ? AUTO : { kind: 'tab', tab };
}

/** The camera a held mode points at. `undefined` for Auto. */
export function presetFor(mode: CameraMode): CameraPreset | undefined {
  if (mode.kind === 'auto') return undefined;
  return mode.kind === 'tab' ? TAB_PRESET[mode.tab] : mode.shot;
}

export function tabOf(mode: CameraMode): Tab | undefined {
  return mode.kind === 'auto' ? 'auto' : mode.kind === 'tab' ? mode.tab : undefined;
}

export function isShotPreset(p: string): p is CameraPreset {
  return SHOT_MENU.some((s) => s.shot === p);
}

/** A shot from the chat route holds the camera like the shot menu does. */
export function modeForShot(shot: CameraPreset): CameraMode {
  return { kind: 'shot', shot };
}

export function shotLabel(mode: CameraMode): string | undefined {
  return mode.kind === 'shot' ? SHOT_MENU.find((s) => s.shot === mode.shot)?.label : undefined;
}
