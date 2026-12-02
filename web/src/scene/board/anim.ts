import type { Slide } from '../api';

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInOutQuad = (t: number) => { const c = clamp01(t); return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2; };

/** Progress (0..1) of item `i` of `n` while the whole slide reveals from 0 to 1. Items start one after another and overlap. */
export function stagger(reveal: number, i: number, n: number): number {
  const start = n <= 1 ? 0 : (i / (n - 1)) * 0.55;
  return easeOutCubic(clamp01((reveal - start) / 0.45));
}

export type Layout = Slide['layout'];

/** The layout the board will really draw. Models often pick `diagram` and leave the nodes empty, so fall back to what has content. */
export function resolveLayout(slide: Slide): Layout {
  const hasBullets = slide.bullets.length > 0;
  const has = (l: Layout): boolean => {
    switch (l) {
      case 'bullets': return hasBullets;
      case 'formula': return !!slide.formula;
      case 'diagram': return slide.diagramNodes.length > 0;
      case 'compare': return !!(slide.leftColumn?.items.length || slide.rightColumn?.items.length);
      case 'table': return slide.tableRows.length > 0;
      case 'chart': return slide.chartData.length > 0;
      case 'image': return true;
    }
  };
  if (has(slide.layout)) return slide.layout;
  const order: Layout[] = ['bullets', 'formula', 'table', 'chart', 'diagram', 'compare'];
  return order.find(has) ?? 'bullets';
}

/** How many items of the drawn layout a highlight can point at. A highlight outside 0..count-1 has no target and must not dim anything. */
export function highlightableCount(slide: Slide, layout: Layout = resolveLayout(slide)): number {
  switch (layout) {
    case 'bullets': return slide.bullets.length;
    case 'formula': return slide.formula ? 1 : 0;
    case 'diagram': return slide.diagramNodes.length;
    case 'compare': return Math.max(slide.leftColumn?.items.length ?? 0, slide.rightColumn?.items.length ?? 0);
    case 'table': return slide.tableRows.length;
    case 'chart': return slide.chartData.length;
    case 'image': return slide.bullets.length;
  }
}
