// Board layout math. Everything here is pure: positions and font sizes in canvas pixels,
// text measuring is passed in, so vitest can run it without a canvas.

export interface Rect { x: number; y: number; w: number; h: number }
export interface Pt { x: number; y: number }
/** Width in pixels of `text` set at `px` pixels. */
export type Measure = (text: string, px: number) => number;

export const LINE_HEIGHT = 1.28;

export function boardCanvasSize(aspect: number, width = 2048): { w: number; h: number } {
  return { w: width, h: Math.round(width / aspect) };
}

export function headerBox(w: number, h: number): Rect {
  return { x: w * 0.05, y: h * 0.04, w: w * 0.9, h: h * 0.16 };
}

export function bodyBox(w: number, h: number): Rect {
  return { x: w * 0.05, y: h * 0.24, w: w * 0.9, h: h * 0.7 };
}

export function inset(r: Rect, dx: number, dy = dx): Rect {
  return { x: r.x + dx, y: r.y + dy, w: Math.max(0, r.w - 2 * dx), h: Math.max(0, r.h - 2 * dy) };
}

export function wrapText(text: string, maxW: number, px: number, measure: Measure): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  const push = (s: string) => { if (s) lines.push(s); };
  for (const word of words) {
    let w = word;
    // A single word wider than the box (long formula, url) is cut by characters.
    while (measure(w, px) > maxW && w.length > 1) {
      let n = w.length - 1;
      while (n > 1 && measure(w.slice(0, n), px) > maxW) n--;
      push(line);
      line = '';
      push(w.slice(0, n));
      w = w.slice(n);
    }
    const next = line ? `${line} ${w}` : w;
    if (line && measure(next, px) > maxW) {
      push(line);
      line = w;
    } else {
      line = next;
    }
  }
  push(line);
  return lines;
}

export interface FittedText { px: number; lines: string[] }

/** Largest font size in [minPx, maxPx] where the wrapped text fits in the box, else the smallest, with lines cut to fit. */
export function fitText(text: string, box: Rect, measure: Measure, maxPx: number, minPx: number, maxLines = 99): FittedText {
  for (let px = Math.floor(maxPx); px >= minPx; px -= 2) {
    const lines = wrapText(text, box.w, px, measure);
    if (lines.length <= maxLines && lines.length * px * LINE_HEIGHT <= box.h) return { px, lines };
  }
  const px = minPx;
  const cap = Math.max(1, Math.min(maxLines, Math.floor(box.h / (px * LINE_HEIGHT))));
  const lines = wrapText(text, box.w, px, measure);
  if (lines.length > cap) {
    const kept = lines.slice(0, cap);
    kept[cap - 1] = ellipsize(kept[cap - 1] ?? '', box.w, px, measure, true);
    return { px, lines: kept };
  }
  return { px, lines };
}

export function ellipsize(text: string, maxW: number, px: number, measure: Measure, force = false): string {
  if (!force && measure(text, px) <= maxW) return text;
  let s = text;
  while (s.length > 1 && measure(`${s}...`, px) > maxW) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}

/** One line, shrunk first and cut with an ellipsis only at the minimum size. */
export function fitLine(text: string, maxW: number, measure: Measure, maxPx: number, minPx: number): { px: number; text: string } {
  for (let px = Math.floor(maxPx); px >= minPx; px -= 2) {
    if (measure(text, px) <= maxW) return { px, text };
  }
  return { px: minPx, text: ellipsize(text, maxW, minPx, measure) };
}

// ---- bullets

export interface BulletItem { index: number; lines: string[]; y: number; h: number }
export interface BulletsLayout { px: number; markerX: number; textX: number; items: BulletItem[] }

export function layoutBullets(bullets: readonly string[], box: Rect, measure: Measure, maxPx: number, minPx = 18): BulletsLayout {
  const indent = Math.min(maxPx, 56) * 0.9;
  const textW = box.w - indent;
  const base: BulletsLayout = { px: minPx, markerX: box.x, textX: box.x + indent, items: [] };
  if (bullets.length === 0) return base;
  for (let px = Math.floor(maxPx); px >= minPx; px -= 2) {
    const gap = px * 0.55;
    const wrapped = bullets.map((b) => wrapText(b, textW - px, px, measure));
    const total = wrapped.reduce((s, l) => s + l.length * px * LINE_HEIGHT, 0) + gap * (bullets.length - 1);
    if (total <= box.h || px - 2 < minPx) {
      let y = box.y;
      const items = wrapped.map((lines, index) => {
        const h = lines.length * px * LINE_HEIGHT;
        const it = { index, lines, y, h };
        y += h + gap;
        return it;
      });
      return { px, markerX: box.x, textX: box.x + indent, items };
    }
  }
  return base;
}

// ---- formula

export interface FormulaRun { text: string; style: 'normal' | 'sup' | 'sub' }

/** Splits `E = mc^2`, `H_2O`, `x^{n+1}` into runs. Plain text and unicode pass through. */
export function parseFormula(src: string): FormulaRun[] {
  const runs: FormulaRun[] = [];
  let buf = '';
  const flush = () => { if (buf) { runs.push({ text: buf, style: 'normal' }); buf = ''; } };
  for (let i = 0; i < src.length; i++) {
    const c = src[i] ?? '';
    if ((c === '^' || c === '_') && i + 1 < src.length) {
      const style = c === '^' ? 'sup' : 'sub';
      let arg = '';
      if (src[i + 1] === '{') {
        const end = src.indexOf('}', i + 2);
        if (end > 0) { arg = src.slice(i + 2, end); i = end; }
      } else {
        // Unbraced: take a digit run or a single letter, plus a leading sign (x^-1).
        const m = /^[+-]?(\d+|[A-Za-z])/.exec(src.slice(i + 1));
        if (m) { arg = m[0]; i += m[0].length; }
      }
      if (arg) { flush(); runs.push({ text: arg, style }); continue; }
    }
    buf += c;
  }
  flush();
  return runs;
}

export const SCRIPT_SCALE = 0.62;

export interface PlacedRun { text: string; x: number; dy: number; px: number; style: FormulaRun['style'] }
export interface FormulaLayout { px: number; width: number; runs: PlacedRun[]; baselineY: number }

export function layoutFormula(src: string, box: Rect, measure: Measure, maxPx: number, minPx = 24): FormulaLayout {
  const runs = parseFormula(src);
  const widthAt = (px: number) => runs.reduce((s, r) => s + measure(r.text, r.style === 'normal' ? px : px * SCRIPT_SCALE), 0);
  let px = Math.floor(maxPx);
  while (px > minPx && widthAt(px) > box.w * 0.94) px -= 2;
  const width = widthAt(px);
  let x = box.x + (box.w - width) / 2;
  const placed = runs.map((r): PlacedRun => {
    const rpx = r.style === 'normal' ? px : px * SCRIPT_SCALE;
    const dy = r.style === 'sup' ? -px * 0.38 : r.style === 'sub' ? px * 0.22 : 0;
    const run = { text: r.text, x, dy, px: rpx, style: r.style };
    x += measure(r.text, rpx);
    return run;
  });
  return { px, width, runs: placed, baselineY: box.y + box.h / 2 + px * 0.3 };
}

// ---- compare

export interface CompareColumn { rect: Rect; heading: FittedText; headingY: number; list: BulletsLayout }
export interface CompareLayout { columns: [CompareColumn, CompareColumn]; dividerX: number }

export function layoutCompare(
  left: { heading: string; items: readonly string[] },
  right: { heading: string; items: readonly string[] },
  box: Rect,
  measure: Measure,
  maxPx: number,
): CompareLayout {
  const gap = box.w * 0.05;
  const colW = (box.w - gap) / 2;
  const make = (side: { heading: string; items: readonly string[] }, x: number): CompareColumn => {
    const rect: Rect = { x, y: box.y, w: colW, h: box.h };
    const pad = colW * 0.05;
    const headH = box.h * 0.16;
    const heading = fitText(side.heading, { x: x + pad, y: box.y, w: colW - 2 * pad, h: headH }, measure, headH * 0.6, 20, 2);
    const listBox: Rect = { x: x + pad, y: box.y + headH + box.h * 0.04, w: colW - 2 * pad, h: box.h - headH - box.h * 0.06 };
    return { rect, heading, headingY: box.y + headH / 2, list: layoutBullets(side.items, listBox, measure, maxPx) };
  };
  return { columns: [make(left, box.x), make(right, box.x + colW + gap)], dividerX: box.x + colW + gap / 2 };
}

// ---- table

export interface TableCell { row: number; col: number; rect: Rect; text: string; px: number; header: boolean }
export interface TableLayout { cells: TableCell[]; colX: number[]; rowH: number; rect: Rect }

export function layoutTable(headers: readonly string[], rows: readonly (readonly string[])[], box: Rect, measure: Measure): TableLayout {
  const cols = Math.max(headers.length, ...rows.map((r) => r.length), 1);
  const weights = Array.from({ length: cols }, (_, c) => {
    const lens = [headers[c] ?? '', ...rows.map((r) => r[c] ?? '')].map((s) => s.length);
    return Math.min(22, Math.max(5, ...lens));
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  const colW = weights.map((wt) => (wt / sum) * box.w);
  const colX: number[] = [];
  let x = box.x;
  for (const w of colW) { colX.push(x); x += w; }

  const hasHeader = headers.length > 0;
  const lines = rows.length + (hasHeader ? 1 : 0);
  const rowH = Math.min(box.h / Math.max(lines, 1), box.h * 0.2);
  const maxPx = rowH * 0.46;
  const cells: TableCell[] = [];
  const addRow = (cellsText: readonly string[], row: number, header: boolean, top: number) => {
    for (let c = 0; c < cols; c++) {
      const rect: Rect = { x: colX[c] ?? box.x, y: top, w: colW[c] ?? 0, h: rowH };
      const fit = fitLine(cellsText[c] ?? '', rect.w - rowH * 0.5, measure, maxPx, 16);
      cells.push({ row, col: c, rect, text: fit.text, px: fit.px, header });
    }
  };
  let y = box.y;
  if (hasHeader) { addRow(headers, -1, true, y); y += rowH; }
  rows.forEach((r, i) => { addRow(r, i, false, y); y += rowH; });
  // One size for the header and one for the body, so a single long cell does not make its column look different.
  for (const header of [true, false]) {
    const group = cells.filter((c) => c.header === header);
    const px = Math.min(...group.map((c) => c.px));
    for (const c of group) c.px = px;
  }
  return { cells, colX, rowH, rect: { x: box.x, y: box.y, w: box.w, h: rowH * lines } };
}

// ---- chart

export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!(max > min)) max = min + 1;
  const raw = (max - min) / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step * 1e-6; v += step) out.push(Math.round(v / step * 1e6) / 1e6 * step);
  return out;
}

export interface ChartBar { index: number; rect: Rect; value: number; label: string }
export interface ChartLayout {
  plot: Rect;
  ticks: { value: number; y: number }[];
  zeroY: number;
  bars: ChartBar[];
  points: (Pt & { index: number; value: number; label: string })[];
  labelY: number;
}

export function layoutChart(data: readonly { label: string; value: number }[], type: 'bar' | 'line', box: Rect): ChartLayout {
  const plot: Rect = { x: box.x + box.w * 0.08, y: box.y + box.h * 0.04, w: box.w * 0.9, h: box.h * 0.78 };
  const values = data.map((d) => d.value);
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0, ...values));
  const lo = ticks[0] ?? 0;
  const hi = ticks[ticks.length - 1] ?? 1;
  const yOf = (v: number) => plot.y + plot.h - ((v - lo) / (hi - lo)) * plot.h;
  const n = Math.max(data.length, 1);
  const slot = plot.w / n;
  const zeroY = yOf(0);
  const bars: ChartBar[] = [];
  const points: ChartLayout['points'] = [];
  data.forEach((d, i) => {
    const cx = plot.x + slot * (i + 0.5);
    const y = yOf(d.value);
    if (type === 'bar') {
      const w = slot * 0.58;
      bars.push({ index: i, rect: { x: cx - w / 2, y: Math.min(y, zeroY), w, h: Math.abs(zeroY - y) }, value: d.value, label: d.label });
    } else {
      points.push({ x: cx, y, index: i, value: d.value, label: d.label });
    }
  });
  return { plot, ticks: ticks.map((value) => ({ value, y: yOf(value) })), zeroY, bars, points, labelY: plot.y + plot.h + box.h * 0.1 };
}

// ---- diagram

export interface DiagramNodeBox { id: string; label: string; index: number; rect: Rect }
/** `labelLines` and `labelRect` are set with a label: the wrapped text and the box it is drawn in, clear of the node boxes. */
export interface DiagramEdgeLine { from: string; to: string; label?: string; labelLines?: string[]; labelRect?: Rect; a: Pt; b: Pt }
export interface DiagramLayout { nodes: DiagramNodeBox[]; edges: DiagramEdgeLine[] }

/** Longest prefix of nodes reachable by BFS gives each node a column. Back edges (cycles) never move a node. */
export function diagramLayers(nodes: readonly { id: string }[], edges: readonly { from: string; to: string }[]): number[] {
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const out: number[][] = nodes.map(() => []);
  const indeg = nodes.map(() => 0);
  for (const e of edges) {
    const a = index.get(e.from);
    const b = index.get(e.to);
    if (a === undefined || b === undefined || a === b) continue;
    out[a]?.push(b);
    indeg[b] = (indeg[b] ?? 0) + 1;
  }
  const layer = nodes.map(() => -1);
  const starts = nodes.map((_, i) => i).sort((a, b) => (indeg[a] ?? 0) - (indeg[b] ?? 0) || a - b);
  for (const s of starts) {
    if (layer[s] !== -1) continue;
    layer[s] = 0;
    const queue = [s];
    while (queue.length) {
      const cur = queue.shift() as number;
      for (const nx of out[cur] ?? []) {
        if (layer[nx] === -1) { layer[nx] = (layer[cur] ?? 0) + 1; queue.push(nx); }
      }
    }
  }
  return layer;
}

const PER_ROW = 4;

export function layoutDiagram(
  nodes: readonly { id: string; label: string }[],
  edges: readonly { from: string; to: string; label?: string | undefined }[],
  box: Rect,
  labels?: { measure: Measure; px: number },
): DiagramLayout {
  if (nodes.length === 0) return { nodes: [], edges: [] };
  const layers = diagramLayers(nodes, edges);
  const layerCount = Math.max(...layers) + 1;
  const bands = Math.ceil(layerCount / PER_ROW);
  const cols = Math.min(layerCount, PER_ROW);
  const colW = box.w / cols;
  const bandH = box.h / bands;
  // The gap between two boxes in a row has to hold the edge labels, wrapped to at most two lines. Boxes give way to it.
  const gapFor = (): number => {
    if (!labels) return colW * 0.2;
    let widest = 0;
    for (const e of edges) {
      if (!e.label) continue;
      const lines = wrapText(e.label, colW * 0.4, labels.px, labels.measure);
      widest = Math.max(widest, ...lines.map((l) => labels.measure(l, labels.px)));
    }
    return Math.max(colW * 0.2, Math.min(widest + labels.px, colW * 0.45));
  };
  const gap = gapFor();
  const nodeW = Math.min(colW - gap, box.w * 0.3);

  const byLayer: number[][] = Array.from({ length: layerCount }, () => []);
  layers.forEach((l, i) => byLayer[l]?.push(i));
  const boxes: DiagramNodeBox[] = [];
  byLayer.forEach((members, l) => {
    const band = Math.floor(l / PER_ROW);
    const col = l % PER_ROW;
    const nodeH = Math.min((bandH / Math.max(members.length, 1)) * 0.62, bandH * 0.5, box.h * 0.24);
    members.forEach((nodeIdx, k) => {
      const cy = box.y + band * bandH + (bandH * (k + 0.5)) / members.length;
      const cx = box.x + colW * (col + 0.5);
      const n = nodes[nodeIdx];
      if (!n) return;
      boxes.push({ id: n.id, label: n.label, index: nodeIdx, rect: { x: cx - nodeW / 2, y: cy - nodeH / 2, w: nodeW, h: nodeH } });
    });
  });
  boxes.sort((a, b) => a.index - b.index);
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const lines: DiagramEdgeLine[] = [];
  for (const e of edges) {
    const from = byId.get(e.from);
    const to = byId.get(e.to);
    if (!from || !to || from === to) continue;
    const ca = center(from.rect);
    const cb = center(to.rect);
    const a = rectEdge(from.rect, cb);
    const b = rectEdge(to.rect, ca);
    let placed: Pick<DiagramEdgeLine, 'labelLines' | 'labelRect'> = {};
    if (e.label && labels) {
      const width = Math.max(Math.abs(b.x - a.x), colW * 0.2) - labels.px * 0.5;
      const wrapped = wrapText(e.label, Math.max(width, labels.px * 3), labels.px, labels.measure).slice(0, 3);
      const w = Math.max(...wrapped.map((l) => labels.measure(l, labels.px)));
      const h = wrapped.length * labels.px * LINE_HEIGHT;
      // Above the line, so the arrow stays visible.
      placed = { labelLines: wrapped, labelRect: { x: (a.x + b.x) / 2 - w / 2, y: (a.y + b.y) / 2 - h - labels.px * 0.2, w, h } };
    }
    lines.push({ from: e.from, to: e.to, ...(e.label ? { label: e.label } : {}), ...placed, a, b });
  }
  return { nodes: boxes, edges: lines };
}

export const center = (r: Rect): Pt => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** Point where the line from the rect centre toward `toward` leaves the rect. */
export function rectEdge(r: Rect, toward: Pt): Pt {
  const c = center(r);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  if (dx === 0 && dy === 0) return c;
  const sx = dx === 0 ? Infinity : r.w / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : r.h / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: c.x + dx * s, y: c.y + dy * s };
}

// ---- image

/** Largest rect with the image's aspect that fits inside the box, centred. */
export function containRect(iw: number, ih: number, box: Rect): Rect {
  if (iw <= 0 || ih <= 0) return box;
  const s = Math.min(box.w / iw, box.h / ih);
  const w = iw * s;
  const h = ih * s;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

// ---- image slide

export interface ImageSlideLayout {
  /** Where the photo (or its placeholder) is drawn, aspect kept by containRect. */
  photo: Rect;
  /** Caption and credit lines sit under the photo column, never over the photo or the side content. */
  caption: Rect | undefined;
  credit: Rect | undefined;
  /** Key points, to the right of the photo column. Undefined when the slide has none. */
  content: Rect | undefined;
}

export function layoutImageSlide(
  body: Rect,
  opts: { side: boolean; caption: boolean; credit: boolean },
  imageAspect: number,
): ImageSlideLayout {
  const gap = body.w * 0.03;
  const column: Rect = opts.side ? { ...body, w: body.w * 0.58 } : body;
  const captionH = opts.caption ? body.h * 0.12 : 0;
  const creditH = opts.credit ? body.h * 0.06 : 0;
  const area: Rect = { ...column, h: column.h - captionH - creditH };
  const photo = containRect(imageAspect, 1, area);
  const caption = opts.caption ? { x: column.x, y: area.y + area.h, w: column.w, h: captionH } : undefined;
  const credit = opts.credit ? { x: column.x, y: area.y + area.h + captionH, w: column.w, h: creditH } : undefined;
  const content = opts.side ? { x: column.x + column.w + gap, y: body.y, w: body.w - column.w - gap, h: body.h } : undefined;
  return { photo, caption, credit, content };
}

// ---- highlight

/** The frame for a highlighted item: the item grown by `pad`, kept inside `bounds` so it never reaches neighbouring content. Undefined when there is no target. */
export function highlightRect(target: Rect | undefined, bounds: Rect, pad: number): Rect | undefined {
  if (!target || target.w <= 0 || target.h <= 0) return undefined;
  const x0 = Math.max(bounds.x, target.x - pad);
  const y0 = Math.max(bounds.y, target.y - pad);
  const x1 = Math.min(bounds.x + bounds.w, target.x + target.w + pad);
  const y1 = Math.min(bounds.y + bounds.h, target.y + target.h + pad);
  if (x1 <= x0 || y1 <= y0) return undefined;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
