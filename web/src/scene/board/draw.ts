import type { Slide } from '../api';
import { clamp01, easeOutCubic, highlightableCount, resolveLayout, stagger } from './anim';
import {
  bodyBox, center, containRect, fitLine, fitText, headerBox, highlightRect, inset, layoutBullets, layoutChart, layoutCompare, layoutDiagram,
  layoutFormula, layoutImageSlide, layoutTable, type Measure, type Rect, LINE_HEIGHT,
} from './layout';

export const THEME = {
  bg0: '#0e2230',
  bg1: '#143349',
  panel: 'rgba(255,255,255,0.07)',
  text: '#f2f7fa',
  muted: '#9db6c4',
  accent: '#ffcb47',
  accent2: '#4fd1c5',
  line: 'rgba(255,255,255,0.28)',
  bar: ['#4fd1c5', '#ffcb47', '#f78fb3', '#8fb8ff', '#a3e07a', '#ff9f68'],
};
const FONT = `'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`;
const MONO = `'Cambria Math', 'Times New Roman', Georgia, serif`;

export interface ImageState {
  image: HTMLImageElement | null;
  failed: boolean;
  /** Caption and attribution that come with a photo from the media route. Drawn as text on the canvas. */
  caption?: string;
  credit?: string;
}
export interface DrawEnv {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Seconds, drives the highlight pulse. */
  time: number;
  highlight: number | undefined;
  image: ImageState;
}

const font = (px: number, weight = 500, family = FONT) => `${weight} ${Math.round(px)}px ${family}`;

function measurer(ctx: CanvasRenderingContext2D, weight = 500, family = FONT): Measure {
  return (text, px) => {
    ctx.font = font(px, weight, family);
    return ctx.measureText(text).width;
  };
}

function roundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  const rad = Math.min(radius, r.w / 2, r.h / 2);
  ctx.beginPath();
  ctx.moveTo(r.x + rad, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, rad);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, rad);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, rad);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, rad);
  ctx.closePath();
}

export function drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, THEME.bg1);
  g.addColorStop(1, THEME.bg0);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function drawIdle(env: DrawEnv) {
  const { ctx, w, h } = env;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.font = font(h * 0.09, 700);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('explainGPT', w / 2, h / 2);
  ctx.textAlign = 'left';
}

/** Draws one slide. `reveal` goes 0..1 while it animates in. */
export function drawSlide(drawEnv: DrawEnv, slide: Slide, reveal: number) {
  const layout = resolveLayout(slide);
  const hl = drawEnv.highlight;
  const env = hl !== undefined && (hl < 0 || hl >= highlightableCount(slide, layout)) ? { ...drawEnv, highlight: undefined } : drawEnv;
  const { ctx, w, h } = env;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  drawHeader(env, slide, reveal);
  const body = bodyBox(w, h);
  switch (layout) {
    case 'bullets': drawBullets(env, slide, body, reveal); break;
    case 'formula': drawFormula(env, slide, body, reveal); break;
    case 'diagram': drawDiagram(env, slide, body, reveal); break;
    case 'compare': drawCompare(env, slide, body, reveal); break;
    case 'table': drawTable(env, slide, body, reveal); break;
    case 'chart': drawChart(env, slide, body, reveal); break;
    case 'image': drawImage(env, slide, body, reveal); break;
  }
  ctx.restore();
}

function drawHeader(env: DrawEnv, slide: Slide, reveal: number) {
  const { ctx, w, h } = env;
  const box = headerBox(w, h);
  const a = easeOutCubic(reveal / 0.35);
  ctx.globalAlpha = a;
  const subH = slide.subtitle ? box.h * 0.32 : 0;
  const titleBox = { ...box, h: box.h - subH };
  const title = fitText(slide.title || ' ', titleBox, measurer(ctx, 700), h * 0.08, 28, 2);
  ctx.fillStyle = THEME.text;
  ctx.font = font(title.px, 700);
  title.lines.forEach((l, i) => ctx.fillText(l, box.x, box.y + title.px * (0.9 + i * LINE_HEIGHT) + (titleBox.h - title.lines.length * title.px * LINE_HEIGHT) / 2));
  if (slide.subtitle) {
    const sub = fitLine(slide.subtitle, box.w, measurer(ctx, 500), h * 0.038, 18);
    ctx.fillStyle = THEME.muted;
    ctx.font = font(sub.px, 500);
    ctx.fillText(sub.text, box.x, box.y + box.h - sub.px * 0.2);
  }
  // Accent rule grows from the left as the slide reveals.
  const ruleY = box.y + box.h + h * 0.012;
  ctx.fillStyle = THEME.accent;
  ctx.fillRect(box.x, ruleY, box.w * 0.16 * a, h * 0.006);
  ctx.fillStyle = THEME.line;
  ctx.fillRect(box.x + box.w * 0.16 * a, ruleY + h * 0.0025, box.w * (1 - 0.16 * a) * a, 2);
  ctx.globalAlpha = 1;
}

const pulse = (time: number) => 0.5 + 0.5 * Math.sin(time * 4);

function highlightBand(env: DrawEnv, r: Rect, radius = 14) {
  const { ctx, time } = env;
  ctx.fillStyle = `rgba(255, 203, 71, ${0.14 + 0.1 * pulse(time)})`;
  roundRect(ctx, r, radius);
  ctx.fill();
  ctx.strokeStyle = THEME.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
}

/** Alpha for an item: dimmed when another item is highlighted. */
function itemAlpha(env: DrawEnv, index: number, p: number): number {
  const dim = env.highlight !== undefined && env.highlight !== index ? 0.5 : 1;
  return p * dim;
}

function drawBullets(env: DrawEnv, slide: Slide, body: Rect, reveal: number) {
  drawBulletList(env, slide.bullets, body, reveal, env.ctx.canvas.height * 0.062);
}

function drawBulletList(env: DrawEnv, bullets: readonly string[], box: Rect, reveal: number, maxPx: number, markerColor = THEME.accent) {
  const { ctx } = env;
  const l = layoutBullets(bullets, box, measurer(ctx), maxPx);
  const n = l.items.length;
  for (const it of l.items) {
    const p = stagger(reveal, it.index, n);
    if (p <= 0) continue;
    ctx.globalAlpha = itemAlpha(env, it.index, p);
    const dx = (1 - p) * 60;
    if (env.highlight === it.index) {
      const band = highlightRect({ x: l.markerX, y: it.y, w: box.w, h: it.h }, box, l.px * 0.12);
      if (band) highlightBand(env, band);
    }
    ctx.fillStyle = markerColor;
    ctx.beginPath();
    ctx.arc(l.markerX + dx + l.px * 0.28, it.y + l.px * 0.62, l.px * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = THEME.text;
    ctx.font = font(l.px);
    it.lines.forEach((line, k) => ctx.fillText(line, l.textX + dx, it.y + l.px * (0.95 + k * LINE_HEIGHT)));
  }
  ctx.globalAlpha = 1;
}

function drawFormula(env: DrawEnv, slide: Slide, body: Rect, reveal: number) {
  const { ctx } = env;
  const hasNotes = slide.bullets.length > 0;
  const card: Rect = { x: body.x, y: body.y, w: body.w, h: hasNotes ? body.h * 0.5 : body.h * 0.7 };
  const p = easeOutCubic(reveal / 0.6);
  ctx.globalAlpha = p;
  ctx.fillStyle = THEME.panel;
  roundRect(ctx, card, 28);
  ctx.fill();
  ctx.strokeStyle = env.highlight === 0 ? THEME.accent : THEME.line;
  ctx.lineWidth = 3;
  ctx.stroke();
  const m = measurer(ctx, 600, MONO);
  const f = layoutFormula(slide.formula ?? '', inset(card, card.w * 0.03, card.h * 0.1), m, card.h * 0.55);
  ctx.fillStyle = THEME.accent;
  const scale = 0.94 + 0.06 * p;
  ctx.save();
  ctx.translate(card.x + card.w / 2, card.y + card.h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(card.x + card.w / 2), -(card.y + card.h / 2));
  const baseline = card.y + card.h / 2 + f.px * 0.3;
  for (const r of f.runs) {
    ctx.font = `italic ${font(r.px, 600, MONO)}`;
    ctx.fillText(r.text, r.x, baseline + r.dy);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  if (hasNotes) {
    const notes: Rect = { x: body.x, y: body.y + card.h + body.h * 0.06, w: body.w, h: body.h - card.h - body.h * 0.06 };
    drawBulletList(env, slide.bullets, notes, Math.max(0, (reveal - 0.3) / 0.7), env.ctx.canvas.height * 0.045);
  }
}

function drawDiagram(env: DrawEnv, slide: Slide, body: Rect, reveal: number) {
  const { ctx } = env;
  const l = layoutDiagram(slide.diagramNodes, slide.diagramEdges, inset(body, body.w * 0.02, body.h * 0.04), { measure: measurer(ctx, 500), px: env.h * 0.028 });
  const nodeP = (i: number) => stagger(Math.min(1, reveal / 0.7), i, l.nodes.length);
  const edgeP = clamp01((reveal - 0.35) / 0.65);

  l.edges.forEach((e) => {
    const p = easeOutCubic(edgeP);
    if (p <= 0) return;
    const dim = env.highlight !== undefined ? 0.5 : 1;
    ctx.globalAlpha = dim;
    const bx = e.a.x + (e.b.x - e.a.x) * p;
    const by = e.a.y + (e.b.y - e.a.y) * p;
    ctx.strokeStyle = THEME.accent2;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(e.a.x, e.a.y);
    ctx.lineTo(bx, by);
    ctx.stroke();
    if (p > 0.98) {
      const ang = Math.atan2(e.b.y - e.a.y, e.b.x - e.a.x);
      const s = 24;
      ctx.fillStyle = THEME.accent2;
      ctx.beginPath();
      ctx.moveTo(e.b.x, e.b.y);
      ctx.lineTo(e.b.x - s * Math.cos(ang - 0.4), e.b.y - s * Math.sin(ang - 0.4));
      ctx.lineTo(e.b.x - s * Math.cos(ang + 0.4), e.b.y - s * Math.sin(ang + 0.4));
      ctx.closePath();
      ctx.fill();
      if (e.labelRect && e.labelLines) {
        const m = measurer(ctx, 500);
        const px = env.h * 0.028;
        const r = e.labelRect;
        ctx.fillStyle = THEME.bg0;
        ctx.fillRect(r.x - 6, r.y - 2, r.w + 12, r.h + 4);
        ctx.fillStyle = THEME.muted;
        ctx.font = font(px);
        e.labelLines.forEach((line, i) => ctx.fillText(line, r.x + (r.w - m(line, px)) / 2, r.y + px * (0.9 + i * LINE_HEIGHT)));
      }
    }
  });
  ctx.globalAlpha = 1;

  // One font size for all nodes, so a long label does not make one box look different from its neighbours.
  const nodePx = Math.min(
    env.h * 0.052,
    ...l.nodes.map((n) => fitLine(n.label, n.rect.w * 0.9, measurer(ctx, 600), Math.min(n.rect.h * 0.42, env.h * 0.052), 16).px),
  );
  for (const n of l.nodes) {
    const p = nodeP(n.index);
    if (p <= 0) continue;
    const r = n.rect;
    const s = 0.8 + 0.2 * p;
    const c = center(r);
    const rr: Rect = { x: c.x - (r.w * s) / 2, y: c.y - (r.h * s) / 2, w: r.w * s, h: r.h * s };
    ctx.globalAlpha = itemAlpha(env, n.index, p);
    const hot = env.highlight === n.index;
    ctx.fillStyle = hot ? 'rgba(255,203,71,0.25)' : 'rgba(79,209,197,0.16)';
    roundRect(ctx, rr, 18);
    ctx.fill();
    ctx.strokeStyle = hot ? THEME.accent : THEME.accent2;
    ctx.lineWidth = hot ? 5 : 3;
    ctx.stroke();
    const fit = fitLine(n.label, rr.w * 0.9, measurer(ctx, 600), nodePx, 16);
    ctx.fillStyle = THEME.text;
    ctx.font = font(fit.px, 600);
    const tw = ctx.measureText(fit.text).width;
    ctx.fillText(fit.text, c.x - tw / 2, c.y + fit.px * 0.34);
  }
  ctx.globalAlpha = 1;
}

function drawCompare(env: DrawEnv, slide: Slide, body: Rect, reveal: number) {
  const { ctx } = env;
  const left = slide.leftColumn ?? { heading: '', items: [] };
  const right = slide.rightColumn ?? { heading: '', items: [] };
  const l = layoutCompare(left, right, body, measurer(ctx), env.h * 0.052);
  l.columns.forEach((col, ci) => {
    const p = easeOutCubic((reveal - ci * 0.15) / 0.5);
    ctx.globalAlpha = p;
    const dx = (ci === 0 ? -1 : 1) * (1 - p) * 80;
    ctx.save();
    ctx.translate(dx, 0);
    ctx.fillStyle = THEME.panel;
    roundRect(ctx, col.rect, 24);
    ctx.fill();
    ctx.fillStyle = ci === 0 ? THEME.accent2 : THEME.accent;
    ctx.font = font(col.heading.px, 700);
    col.heading.lines.forEach((line, k) => {
      const tw = ctx.measureText(line).width;
      const y = col.headingY + col.heading.px * 0.35 + (k - (col.heading.lines.length - 1) / 2) * col.heading.px * LINE_HEIGHT;
      ctx.fillText(line, col.rect.x + col.rect.w / 2 - tw / 2, y);
    });
    ctx.restore();
    ctx.globalAlpha = 1;
    // Bullets have their own entrance, offset the same way.
    ctx.save();
    ctx.translate(dx, 0);
    const n = col.list.items.length;
    for (const it of col.list.items) {
      const ip = stagger(Math.max(0, (reveal - 0.25) / 0.75), it.index, n);
      if (ip <= 0) continue;
      ctx.globalAlpha = itemAlpha(env, it.index, ip);
      if (env.highlight === it.index) {
        const band = highlightRect({ x: col.list.markerX, y: it.y, w: col.rect.x + col.rect.w - col.list.markerX, h: it.h }, col.rect, col.list.px * 0.12);
        if (band) highlightBand(env, band);
      }
      ctx.fillStyle = ci === 0 ? THEME.accent2 : THEME.accent;
      ctx.beginPath();
      ctx.arc(col.list.markerX + col.list.px * 0.28, it.y + col.list.px * 0.62, col.list.px * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = THEME.text;
      ctx.font = font(col.list.px);
      it.lines.forEach((line, k) => ctx.fillText(line, col.list.textX, it.y + col.list.px * (0.95 + k * LINE_HEIGHT)));
    }
    ctx.restore();
  });
  ctx.globalAlpha = 1;
  const vp = easeOutCubic((reveal - 0.3) / 0.4);
  if (vp > 0) {
    const cy = body.y + body.h * 0.08;
    const r = env.h * 0.04 * vp;
    ctx.fillStyle = THEME.bg0;
    ctx.beginPath(); ctx.arc(l.dividerX, cy, r * 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = THEME.line; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = THEME.text;
    ctx.font = font(r * 0.9, 700);
    const tw = ctx.measureText('vs').width;
    ctx.fillText('vs', l.dividerX - tw / 2, cy + r * 0.3);
  }
}

function drawTable(env: DrawEnv, slide: Slide, body: Rect, reveal: number) {
  const { ctx } = env;
  const t = layoutTable(slide.tableHeaders, slide.tableRows, body, measurer(ctx, 500));
  const rowCount = new Set(t.cells.map((c) => c.row)).size;
  const rowsSorted = [...new Set(t.cells.map((c) => c.row))].sort((a, b) => a - b);
  rowsSorted.forEach((row, k) => {
    const p = stagger(reveal, k, rowCount);
    if (p <= 0) return;
    const cells = t.cells.filter((c) => c.row === row);
    const first = cells[0];
    if (!first) return;
    const y = first.rect.y;
    const header = row === -1;
    ctx.globalAlpha = header ? p : itemAlpha(env, row, p);
    const band: Rect = { x: t.rect.x, y: y + (1 - p) * 20, w: t.rect.w, h: t.rowH };
    if (header) ctx.fillStyle = 'rgba(79,209,197,0.28)';
    else ctx.fillStyle = row % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(band.x, band.y, band.w, band.h);
    if (env.highlight === row) highlightBand(env, band, 8);
    for (const c of cells) {
      ctx.fillStyle = header ? THEME.accent2 : THEME.text;
      ctx.font = font(c.px, header ? 700 : 500);
      ctx.fillText(c.text, c.rect.x + t.rowH * 0.25, band.y + t.rowH / 2 + c.px * 0.34);
    }
  });
  ctx.globalAlpha = 1;
}

function drawChart(env: DrawEnv, slide: Slide, body: Rect, reveal: number) {
  const { ctx } = env;
  const type = slide.chartType ?? 'bar';
  const c = layoutChart(slide.chartData, type, body);
  const labelPx = env.h * 0.032;
  ctx.font = font(labelPx);
  ctx.lineWidth = 2;
  for (const t of c.ticks) {
    ctx.strokeStyle = t.value === 0 ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.moveTo(c.plot.x, t.y); ctx.lineTo(c.plot.x + c.plot.w, t.y); ctx.stroke();
    ctx.fillStyle = THEME.muted;
    const s = String(Math.round(t.value * 100) / 100);
    ctx.fillText(s, c.plot.x - 12 - ctx.measureText(s).width, t.y + labelPx * 0.3);
  }
  const n = slide.chartData.length;
  const catPx = Math.min(labelPx, (c.plot.w / Math.max(n, 1)) / 6);
  const drawCat = (cx: number, label: string, dim: number) => {
    const fit = fitLine(label, c.plot.w / Math.max(n, 1) * 0.95, measurer(ctx), catPx, 14);
    ctx.font = font(fit.px);
    ctx.fillStyle = THEME.text;
    ctx.globalAlpha = dim;
    ctx.fillText(fit.text, cx - ctx.measureText(fit.text).width / 2, c.labelY);
    ctx.globalAlpha = 1;
  };
  if (type === 'bar') {
    for (const b of c.bars) {
      const p = stagger(reveal, b.index, n);
      const dim = env.highlight !== undefined && env.highlight !== b.index ? 0.5 : 1;
      const h = b.rect.h * p;
      const y = b.value >= 0 ? c.zeroY - h : c.zeroY;
      ctx.globalAlpha = dim;
      ctx.fillStyle = THEME.bar[b.index % THEME.bar.length] ?? THEME.accent;
      roundRect(ctx, { x: b.rect.x, y, w: b.rect.w, h: Math.max(h, 0) }, 8);
      ctx.fill();
      if (env.highlight === b.index) { ctx.strokeStyle = THEME.accent; ctx.lineWidth = 5; ctx.stroke(); }
      if (p > 0.6) {
        ctx.fillStyle = THEME.text;
        ctx.font = font(labelPx);
        const s = String(Math.round(b.value * 100) / 100);
        ctx.fillText(s, b.rect.x + b.rect.w / 2 - ctx.measureText(s).width / 2, (b.value >= 0 ? y : y + h) + (b.value >= 0 ? -10 : labelPx + 6));
      }
      ctx.globalAlpha = 1;
      drawCat(b.rect.x + b.rect.w / 2, b.label, dim);
    }
  } else {
    const p = easeOutCubic(reveal / 0.8);
    const shown = c.points.length > 1 ? p * (c.points.length - 1) : 0;
    ctx.strokeStyle = THEME.accent2;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    c.points.forEach((pt, i) => {
      if (i > shown + 1e-6 && i > 0) return;
      const prev = c.points[i - 1];
      let x = pt.x, y = pt.y;
      if (prev && i > shown) { const f = shown - (i - 1); x = prev.x + (pt.x - prev.x) * f; y = prev.y + (pt.y - prev.y) * f; }
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    for (const pt of c.points) {
      if (pt.index > shown + 1e-6) continue;
      const hot = env.highlight === pt.index;
      ctx.fillStyle = hot ? THEME.accent : THEME.text;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, hot ? 14 : 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = THEME.text;
      ctx.font = font(labelPx);
      const s = String(Math.round(pt.value * 100) / 100);
      ctx.fillText(s, pt.x - ctx.measureText(s).width / 2, pt.y - 20);
      drawCat(pt.x, pt.label, 1);
    }
  }
  ctx.globalAlpha = 1;
}

function drawImage(env: DrawEnv, slide: Slide, body: Rect, reveal: number) {
  const { ctx } = env;
  const { caption: photoCaption, credit } = env.image;
  const bullets = slide.bullets;
  // Key points go beside a photo that has its own caption, or when there is more than one. A lone bullet is the caption.
  const side = bullets.length >= 2 || (!!photoCaption && bullets.length >= 1);
  const caption = photoCaption || (!side ? bullets[0] : undefined);
  const img = env.image.image;
  const loaded = !!img && img.naturalWidth > 0;
  const lay = layoutImageSlide(body, { side, caption: !!caption, credit: !!credit }, loaded ? img.naturalWidth / img.naturalHeight : 16 / 10);
  const area = lay.photo;
  const p = easeOutCubic(reveal / 0.6);
  ctx.globalAlpha = p;
  const frame = area;
  if (loaded && img) {
    ctx.save();
    roundRect(ctx, frame, 24);
    ctx.clip();
    ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h);
    ctx.restore();
    roundRect(ctx, frame, 24);
    ctx.strokeStyle = THEME.line;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    ctx.fillStyle = THEME.panel;
    roundRect(ctx, frame, 24);
    ctx.fill();
    ctx.setLineDash([16, 12]);
    ctx.strokeStyle = THEME.line;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
    const label = env.image.failed ? 'image unavailable' : 'image';
    ctx.fillStyle = THEME.muted;
    ctx.font = font(env.h * 0.04);
    ctx.fillText(label, frame.x + frame.w / 2 - ctx.measureText(label).width / 2, frame.y + frame.h / 2 - env.h * 0.02);
    if (slide.imageKeyword) {
      const fit = fitLine(slide.imageKeyword, frame.w * 0.8, measurer(ctx, 700), env.h * 0.07, 20);
      ctx.fillStyle = THEME.text;
      ctx.font = font(fit.px, 700);
      ctx.fillText(fit.text, frame.x + frame.w / 2 - ctx.measureText(fit.text).width / 2, frame.y + frame.h / 2 + fit.px * 0.9);
    }
  }
  ctx.globalAlpha = 1;
  if (caption && lay.caption) {
    const cb = lay.caption;
    const fit = fitText(caption, cb, measurer(ctx), env.h * 0.045, 18, 2);
    ctx.fillStyle = THEME.text;
    ctx.globalAlpha = easeOutCubic((reveal - 0.3) / 0.5);
    ctx.font = font(fit.px);
    fit.lines.forEach((line, k) => ctx.fillText(line, cb.x + cb.w / 2 - ctx.measureText(line).width / 2, cb.y + fit.px * (0.95 + k * LINE_HEIGHT)));
    ctx.globalAlpha = 1;
  }
  if (credit && lay.credit) {
    // Unsplash asks for the photographer and the service by name next to every photo.
    const cb = lay.credit;
    const fit = fitLine(credit, cb.w, measurer(ctx, 500), Math.min(env.h * 0.028, cb.h * 0.8), 14);
    ctx.fillStyle = THEME.muted;
    ctx.globalAlpha = easeOutCubic((reveal - 0.3) / 0.5);
    ctx.font = font(fit.px, 500);
    ctx.fillText(fit.text, cb.x + cb.w / 2 - ctx.measureText(fit.text).width / 2, cb.y + fit.px * 1.0);
    ctx.globalAlpha = 1;
  }
  if (lay.content) drawBulletList(env, bullets, lay.content, reveal, env.h * 0.05);
}
