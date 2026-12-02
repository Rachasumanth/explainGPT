import { describe, expect, it } from 'vitest';
import {
  boardCanvasSize, bodyBox, containRect, diagramLayers, ellipsize, fitLine, fitText, headerBox, highlightRect, layoutBullets, layoutChart,
  layoutCompare, layoutDiagram, layoutFormula, layoutImageSlide, layoutTable, niceTicks, parseFormula, rectEdge, wrapText, type Measure, type Rect,
} from './layout';

// 0.5 em per character, deterministic and close enough to a sans font.
const measure: Measure = (text, px) => text.length * px * 0.5;
const box: Rect = { x: 100, y: 200, w: 1600, h: 700 };

describe('text fitting', () => {
  it('wraps on words and keeps every line inside the width', () => {
    const lines = wrapText('the quick brown fox jumps over the lazy dog', 200, 20, measure);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(measure(l, 20)).toBeLessThanOrEqual(200);
    expect(lines.join(' ')).toBe('the quick brown fox jumps over the lazy dog');
  });

  it('cuts a word that is wider than the box', () => {
    const lines = wrapText('supercalifragilisticexpialidocious', 100, 20, measure);
    for (const l of lines) expect(measure(l, 20)).toBeLessThanOrEqual(100);
    expect(lines.join('')).toBe('supercalifragilisticexpialidocious');
  });

  it('picks the largest size that fits and shrinks for long text', () => {
    const short = fitText('Photosynthesis', box, measure, 120, 20);
    const long = fitText('Photosynthesis '.repeat(40), box, measure, 120, 20);
    expect(short.px).toBe(120);
    expect(long.px).toBeLessThan(short.px);
    expect(long.lines.length * long.px * 1.28).toBeLessThanOrEqual(box.h);
  });

  it('ellipsizes only at the minimum size', () => {
    const r = fitLine('a'.repeat(200), 300, measure, 40, 16);
    expect(r.px).toBe(16);
    expect(r.text.endsWith('...')).toBe(true);
    expect(measure(r.text, 16)).toBeLessThanOrEqual(300);
    expect(ellipsize('short', 300, 16, measure)).toBe('short');
  });
});

describe('bullets', () => {
  it('stacks items top to bottom without leaving the box', () => {
    const l = layoutBullets(['one', 'two two two', 'three'], box, measure, 80);
    expect(l.items).toHaveLength(3);
    for (let i = 1; i < l.items.length; i++) {
      const prev = l.items[i - 1]!;
      expect(l.items[i]!.y).toBeGreaterThan(prev.y + prev.h - 0.001);
    }
    const last = l.items[2]!;
    expect(last.y + last.h).toBeLessThanOrEqual(box.y + box.h + 0.001);
  });

  it('shrinks the font when eight long bullets would overflow', () => {
    const many = Array.from({ length: 8 }, () => 'a fairly long bullet that needs a couple of lines to fit on the board');
    const few = layoutBullets(many.slice(0, 2), box, measure, 80);
    const full = layoutBullets(many, box, measure, 80);
    expect(full.px).toBeLessThan(few.px);
    const last = full.items[7]!;
    expect(last.y + last.h).toBeLessThanOrEqual(box.y + box.h + 0.001);
  });

  it('handles an empty list', () => {
    expect(layoutBullets([], box, measure, 80).items).toEqual([]);
  });
});

describe('formula', () => {
  it('parses superscripts and subscripts', () => {
    expect(parseFormula('E = mc^2')).toEqual([
      { text: 'E = mc', style: 'normal' },
      { text: '2', style: 'sup' },
    ]);
    expect(parseFormula('H_2O')).toEqual([
      { text: 'H', style: 'normal' },
      { text: '2', style: 'sub' },
      { text: 'O', style: 'normal' },
    ]);
    expect(parseFormula('x^{n+1} + y^-1')).toEqual([
      { text: 'x', style: 'normal' },
      { text: 'n+1', style: 'sup' },
      { text: ' + y', style: 'normal' },
      { text: '-1', style: 'sup' },
    ]);
  });

  it('leaves a trailing caret alone', () => {
    expect(parseFormula('a^')).toEqual([{ text: 'a^', style: 'normal' }]);
  });

  it('centres the formula and keeps it inside the box', () => {
    const l = layoutFormula('6CO_2 + 6H_2O -> C_6H_12O_6 + 6O_2', box, measure, 300);
    const first = l.runs[0]!;
    const last = l.runs[l.runs.length - 1]!;
    expect(first.x).toBeGreaterThanOrEqual(box.x);
    expect(last.x + measure(last.text, last.px)).toBeLessThanOrEqual(box.x + box.w + 0.001);
    expect(first.x - box.x).toBeCloseTo(box.x + box.w - (first.x + l.width), 5);
  });
});

describe('compare', () => {
  it('puts the columns side by side with a divider between them', () => {
    const l = layoutCompare({ heading: 'Plants', items: ['a', 'b'] }, { heading: 'Animals', items: ['c'] }, box, measure, 60);
    const [a, b] = l.columns;
    expect(a.rect.x + a.rect.w).toBeLessThan(l.dividerX);
    expect(l.dividerX).toBeLessThan(b.rect.x);
    expect(a.list.items).toHaveLength(2);
    expect(b.list.items).toHaveLength(1);
    expect(b.rect.x + b.rect.w).toBeLessThanOrEqual(box.x + box.w + 0.001);
  });
});

describe('table', () => {
  const headers = ['Planet', 'Moons', 'Day length'];
  const rows = [['Earth', '1', '24 h'], ['Mars', '2', '24.6 h'], ['Jupiter', '95', '9.9 h']];

  it('makes one cell per column per row plus the header', () => {
    const t = layoutTable(headers, rows, box, measure);
    expect(t.cells).toHaveLength(3 * 4);
    expect(t.cells.filter((c) => c.header)).toHaveLength(3);
  });

  it('keeps cells inside the box and columns ordered', () => {
    const t = layoutTable(headers, rows, box, measure);
    for (const c of t.cells) {
      expect(c.rect.x).toBeGreaterThanOrEqual(box.x - 0.001);
      expect(c.rect.x + c.rect.w).toBeLessThanOrEqual(box.x + box.w + 0.001);
      expect(c.rect.y + c.rect.h).toBeLessThanOrEqual(box.y + box.h + 0.001);
    }
    expect([...t.colX].sort((a, b) => a - b)).toEqual(t.colX);
  });

  it('copes with ragged rows and no headers', () => {
    const t = layoutTable([], [['a'], ['b', 'c']], box, measure);
    expect(t.cells).toHaveLength(4);
    expect(t.cells.every((c) => !c.header)).toBe(true);
  });
});

describe('chart', () => {
  it('produces nice tick values', () => {
    expect(niceTicks(0, 87)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(-3, 8)).toEqual([-5, 0, 5, 10]);
    expect(niceTicks(0, 0).length).toBeGreaterThan(1);
  });

  it('draws bars from the baseline, taller for bigger values', () => {
    const l = layoutChart([{ label: 'a', value: 10 }, { label: 'b', value: 40 }, { label: 'c', value: 25 }], 'bar', box);
    expect(l.bars).toHaveLength(3);
    const [a, b, c] = l.bars;
    expect(b!.rect.h).toBeGreaterThan(c!.rect.h);
    expect(c!.rect.h).toBeGreaterThan(a!.rect.h);
    for (const bar of l.bars) expect(bar.rect.y + bar.rect.h).toBeCloseTo(l.zeroY, 5);
    expect(l.bars[0]!.rect.x).toBeLessThan(l.bars[1]!.rect.x);
  });

  it('puts negative bars below the zero line', () => {
    const l = layoutChart([{ label: 'a', value: -5 }, { label: 'b', value: 10 }], 'bar', box);
    expect(l.bars[0]!.rect.y).toBeCloseTo(l.zeroY, 5);
    expect(l.bars[1]!.rect.y + l.bars[1]!.rect.h).toBeCloseTo(l.zeroY, 5);
  });

  it('gives line charts one point per datum, higher values higher up', () => {
    const l = layoutChart([{ label: 'a', value: 1 }, { label: 'b', value: 9 }], 'line', box);
    expect(l.points).toHaveLength(2);
    expect(l.points[1]!.y).toBeLessThan(l.points[0]!.y);
  });

  it('survives empty data', () => {
    expect(layoutChart([], 'bar', box).bars).toEqual([]);
  });
});

describe('diagram', () => {
  const nodes = [{ id: 'sun', label: 'Sun' }, { id: 'ocean', label: 'Ocean' }, { id: 'cloud', label: 'Cloud' }, { id: 'rain', label: 'Rain' }];

  it('assigns columns by distance from the start', () => {
    const edges = [{ from: 'sun', to: 'ocean' }, { from: 'ocean', to: 'cloud' }, { from: 'cloud', to: 'rain' }];
    expect(diagramLayers(nodes, edges)).toEqual([0, 1, 2, 3]);
  });

  it('does not loop forever on a cycle', () => {
    const edges = [{ from: 'sun', to: 'ocean' }, { from: 'ocean', to: 'cloud' }, { from: 'cloud', to: 'rain' }, { from: 'rain', to: 'sun' }];
    expect(diagramLayers(nodes, edges)).toEqual([0, 1, 2, 3]);
  });

  it('puts unconnected nodes in the first column', () => {
    expect(diagramLayers(nodes, [])).toEqual([0, 0, 0, 0]);
  });

  it('keeps node boxes inside the area and non-overlapping', () => {
    const edges = [{ from: 'sun', to: 'ocean' }, { from: 'ocean', to: 'cloud' }];
    const l = layoutDiagram(nodes, edges, box);
    for (const n of l.nodes) {
      expect(n.rect.x).toBeGreaterThanOrEqual(box.x - 0.001);
      expect(n.rect.x + n.rect.w).toBeLessThanOrEqual(box.x + box.w + 0.001);
      expect(n.rect.y).toBeGreaterThanOrEqual(box.y - 0.001);
      expect(n.rect.y + n.rect.h).toBeLessThanOrEqual(box.y + box.h + 0.001);
    }
    for (let i = 0; i < l.nodes.length; i++) {
      for (let j = i + 1; j < l.nodes.length; j++) {
        const a = l.nodes[i]!.rect;
        const b = l.nodes[j]!.rect;
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap).toBe(false);
      }
    }
  });

  it('wraps long chains into a second band', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, label: `Step ${i}` }));
    const edges = many.slice(1).map((n, i) => ({ from: `n${i}`, to: n.id }));
    const l = layoutDiagram(many, edges, box);
    const ys = new Set(l.nodes.map((n) => Math.round(n.rect.y)));
    expect(ys.size).toBe(2);
    expect(l.edges).toHaveLength(7);
  });

  it.each([3, 4, 5, 6])('fits %i nodes with long labels and keeps edge labels clear of the boxes', (count) => {
    const long = ['Liquid hydrogen and liquid oxygen', 'Combustion in the chamber', 'Liquid H2', 'Hot gas expands through the nozzle', 'Thrust pushes the rocket up', 'Orbit insertion burn'];
    const many = long.slice(0, count).map((label, i) => ({ id: `n${i}`, label }));
    const edges = many.slice(1).map((n, i) => ({ from: `n${i}`, to: n.id, label: i % 2 ? 'produces hot gas' : 'makes a much longer thing' }));
    const px = 22;
    const l = layoutDiagram(many, edges, box, { measure, px });
    const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const inside = (r: Rect) => r.x >= box.x - 0.001 && r.y >= box.y - 0.001 && r.x + r.w <= box.x + box.w + 0.001 && r.y + r.h <= box.y + box.h + 0.001;
    expect(l.nodes).toHaveLength(count);
    for (const n of l.nodes) expect(inside(n.rect)).toBe(true);
    expect(l.edges).toHaveLength(count - 1);
    for (const e of l.edges) {
      expect(e.labelRect && inside(e.labelRect)).toBe(true);
      for (const line of e.labelLines ?? []) expect(measure(line, px)).toBeLessThanOrEqual(e.labelRect!.w + 0.001);
      expect((e.labelLines ?? []).join(' ')).toBe(e.label);
      for (const n of l.nodes) expect(hit(e.labelRect!, n.rect)).toBe(false);
    }
  });

  it('starts edges on the node borders, not at the centres', () => {
    const l = layoutDiagram(nodes.slice(0, 2), [{ from: 'sun', to: 'ocean' }], box);
    const e = l.edges[0]!;
    const a = l.nodes[0]!.rect;
    expect(e.a.x).toBeCloseTo(a.x + a.w, 5);
  });

  it('computes rect edge intersections', () => {
    const r: Rect = { x: 0, y: 0, w: 100, h: 50 };
    expect(rectEdge(r, { x: 200, y: 25 })).toEqual({ x: 100, y: 25 });
    expect(rectEdge(r, { x: 50, y: 200 })).toEqual({ x: 50, y: 50 });
  });

  it('returns nothing for an empty diagram', () => {
    expect(layoutDiagram([], [], box)).toEqual({ nodes: [], edges: [] });
  });
});

describe('misc', () => {
  it('derives canvas height from the board aspect', () => {
    expect(boardCanvasSize(1.8)).toEqual({ w: 2048, h: 1138 });
  });

  it('keeps the body below the header', () => {
    const b = bodyBox(2048, 1138);
    expect(b.y).toBeGreaterThan(1138 * 0.2);
    expect(b.y + b.h).toBeLessThanOrEqual(1138);
  });

  it('letterboxes images', () => {
    const r = containRect(1000, 500, { x: 0, y: 0, w: 400, h: 400 });
    expect(r).toEqual({ x: 0, y: 100, w: 400, h: 200 });
  });
});

const W = 2048;
const H = 1152;
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w - 0.001 && b.x < a.x + a.w - 0.001 && a.y < b.y + b.h - 0.001 && b.y < a.y + a.h - 0.001;
const within = (inner: Rect, outer: Rect) =>
  inner.x >= outer.x - 0.001 && inner.y >= outer.y - 0.001 && inner.x + inner.w <= outer.x + outer.w + 0.001 && inner.y + inner.h <= outer.y + outer.h + 0.001;

describe('image slide layout', () => {
  const body = bodyBox(W, H);
  const aspects = [0.5, 1, 1.5, 16 / 10, 3, 6];
  for (const side of [false, true]) {
    for (const caption of [false, true]) {
      for (const credit of [false, true]) {
        it(`keeps photo, captions and content apart (side=${side} caption=${caption} credit=${credit})`, () => {
          for (const aspect of aspects) {
            const l = layoutImageSlide(body, { side, caption, credit }, aspect);
            const parts = [l.photo, l.caption, l.credit, l.content].filter((r): r is Rect => !!r);
            for (const r of parts) expect(within(r, body)).toBe(true);
            for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) expect(overlaps(parts[i]!, parts[j]!)).toBe(false);
            expect(!!l.content).toBe(side);
          }
        });
      }
    }
  }

  it('keeps a diagram laid out in the content column clear of the photo', () => {
    const l = layoutImageSlide(body, { side: true, caption: true, credit: true }, 1.5);
    const d = layoutDiagram(
      [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }],
      [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }],
      l.content!,
    );
    for (const n of d.nodes) {
      expect(within(n.rect, l.content!)).toBe(true);
      expect(overlaps(n.rect, l.photo)).toBe(false);
    }
  });
});

describe('title safe area', () => {
  const header = headerBox(W, H);
  const titles = ['Rocket Parts', 'How a Rocket Engine Converts Chemical Energy into Thrust and Why It Matters', 'Pneumonoultramicroscopicsilicovolcanoconiosis'.repeat(2)];
  for (const t of titles) {
    it(`keeps every line inside the header: ${t.slice(0, 20)}`, () => {
      const r = fitText(t, header, measure, H * 0.08, 28, 2);
      expect(r.lines.length).toBeLessThanOrEqual(2);
      for (const l of r.lines) expect(measure(l, r.px)).toBeLessThanOrEqual(header.w + 0.001);
      expect(r.lines.length * r.px * 1.28).toBeLessThanOrEqual(header.h + 0.001);
    });
  }
});

describe('highlight frame', () => {
  const bounds: Rect = { x: 100, y: 100, w: 800, h: 600 };
  it('contains its target and stays inside the bounds', () => {
    const target: Rect = { x: 100, y: 100, w: 700, h: 80 };
    const r = highlightRect(target, bounds, 20)!;
    expect(within(target, r)).toBe(true);
    expect(within(r, bounds)).toBe(true);
  });
  it('does not reach a neighbouring item when the pad is smaller than the gap', () => {
    const l = layoutBullets(['one', 'two', 'three'], bounds, measure, 60);
    const [a, b] = l.items;
    const r = highlightRect({ x: bounds.x, y: b!.y, w: bounds.w, h: b!.h }, bounds, 60 * 0.12)!;
    expect(overlaps(r, { x: bounds.x, y: a!.y, w: bounds.w, h: a!.h })).toBe(false);
  });
  it('is dropped when the target is missing or empty', () => {
    expect(highlightRect(undefined, bounds, 10)).toBeUndefined();
    expect(highlightRect({ x: 0, y: 0, w: 0, h: 10 }, bounds, 10)).toBeUndefined();
    expect(highlightRect({ x: 2000, y: 2000, w: 50, h: 50 }, bounds, 10)).toBeUndefined();
  });
});
