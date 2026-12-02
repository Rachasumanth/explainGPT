import type { Slide } from '../../lib/schema';
import { drawBackground, drawSlide } from '../../scene/board/draw';
import { h } from '../dom';
import type { LayerHost } from '../layers';

// Same drawing code as the smartboard, at 1920x1067 (the board's 3.6 x 2 m proportion) and fully revealed.
const W = 1920;
const H = 1067;

export function openSlide(layers: LayerHost, opener: HTMLElement | null, slide: Slide) {
  layers.open({
    id: 'slide',
    kind: 'modal',
    wide: true,
    title: slide.title || 'Slide',
    opener,
    build(body) {
      const canvas = h('canvas', { class: 'expand-canvas', width: W, height: H, role: 'img', 'aria-label': slide.title || 'Slide' });
      const ctx = canvas.getContext('2d');
      if (ctx) {
        drawBackground(ctx, W, H);
        drawSlide({ ctx, w: W, h: H, time: 0, highlight: slide.highlightIndex, image: { image: null, failed: false } }, slide, 1);
      }
      body.append(canvas);
    },
  });
}
