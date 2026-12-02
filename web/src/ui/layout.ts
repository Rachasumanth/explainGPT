import { CHAT_PCT } from './prefs';

export const WIDE_MIN_PX = 1024;
export const CHAT_MIN_PX = 380;
export const STAGE_MIN_PX = 420;

/** Chat column width in px for a stored share of the main area, as the CSS clamp resolves it. */
export function chatWidthPx(pct: number, mainWidth: number): number {
  const wanted = pct * mainWidth;
  const max = Math.max(CHAT_MIN_PX, mainWidth - STAGE_MIN_PX);
  return Math.min(Math.max(wanted, CHAT_MIN_PX), max);
}

/** New stored share while the divider is dragged. `x` is the pointer position inside the main area. */
export function pctFromDrag(x: number, mainWidth: number, side: 'right' | 'left'): number {
  if (mainWidth <= 0) return CHAT_PCT.fallback;
  const chatPx = side === 'right' ? x : mainWidth - x;
  const clampedPx = Math.min(Math.max(chatPx, CHAT_MIN_PX), Math.max(CHAT_MIN_PX, mainWidth - STAGE_MIN_PX));
  return Math.min(CHAT_PCT.max, Math.max(CHAT_PCT.min, clampedPx / mainWidth));
}

export function isWide(viewportWidth: number): boolean {
  return viewportWidth >= WIDE_MIN_PX;
}

/** Two letters for the avatar. Signed-out visitors get "G". */
export function initialsOf(email: string | undefined): string {
  const local = (email ?? '').split('@')[0] ?? '';
  const parts = local.split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  const letters = parts.length > 1 ? `${parts[0]![0]}${parts[1]![0]}` : parts[0]!.slice(0, 2);
  return letters.toUpperCase();
}
