import { describe, expect, it } from 'vitest';
import { SlideSchema } from '../../lib/schema';
import { highlightableCount, resolveLayout, stagger } from './anim';

const slide = (o: object) => SlideSchema.parse({ title: 't', ...o });

describe('stagger', () => {
  it('starts at 0, ends at 1, and later items lag earlier ones', () => {
    expect(stagger(0, 0, 4)).toBe(0);
    for (let i = 0; i < 4; i++) expect(stagger(1, i, 4)).toBe(1);
    expect(stagger(0.3, 0, 4)).toBeGreaterThan(stagger(0.3, 3, 4));
  });
  it('a single item needs no delay', () => {
    expect(stagger(0.2, 0, 1)).toBeGreaterThan(0);
  });
});

describe('resolveLayout', () => {
  it('keeps the requested layout when it has content', () => {
    expect(resolveLayout(slide({ layout: 'formula', formula: 'E=mc^2' }))).toBe('formula');
    expect(resolveLayout(slide({ layout: 'diagram', diagramNodes: ['a', 'b'] }))).toBe('diagram');
    expect(resolveLayout(slide({ layout: 'chart', chartData: [{ label: 'a', value: 1 }] }))).toBe('chart');
  });
  it('falls back to bullets when a diagram has no nodes', () => {
    expect(resolveLayout(slide({ layout: 'diagram', bullets: ['x'] }))).toBe('bullets');
  });
  it('falls back to the first layout that has data', () => {
    expect(resolveLayout(slide({ layout: 'chart', tableRows: [['a', 'b']] }))).toBe('table');
  });
  it('image slides never fall back, they have a placeholder', () => {
    expect(resolveLayout(slide({ layout: 'image', imageKeyword: 'volcano' }))).toBe('image');
  });
  it('empty slide is bullets', () => {
    expect(resolveLayout(slide({ layout: 'table' }))).toBe('bullets');
  });
});

describe('highlightableCount', () => {
  it('counts the items of the layout that is really drawn', () => {
    expect(highlightableCount(slide({ layout: 'bullets', bullets: ['a', 'b'] }))).toBe(2);
    expect(highlightableCount(slide({ layout: 'diagram', diagramNodes: [{ id: 'a', label: 'A' }] }))).toBe(1);
    // An empty diagram falls back to bullets, so the highlight counts bullets.
    expect(highlightableCount(slide({ layout: 'diagram', bullets: ['x', 'y', 'z'] }))).toBe(3);
    expect(highlightableCount(slide({ layout: 'bullets' }))).toBe(0);
  });
});
