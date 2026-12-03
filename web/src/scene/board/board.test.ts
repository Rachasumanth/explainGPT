import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import type { SceneAnchors } from '../api';
import { createBoard } from './board';

// A canvas context that accepts every call, so the board can paint without a DOM.
const anything = (): unknown => new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : anything()), apply: () => anything(), set: () => true });
const fakeCanvas = () => ({ width: 0, height: 0, getContext: () => anything() });

class FakeImage {
  static all: FakeImage[] = [];
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  crossOrigin = '';
  private url: string | null = null;
  constructor() {
    FakeImage.all.push(this);
  }
  set src(v: string) {
    this.url = v;
  }
  get src() {
    return this.url ?? '';
  }
  removeAttribute(name: string) {
    if (name === 'src') this.url = null;
  }
  get loading() {
    return this.url !== null;
  }
}

const anchors = { smartboard: { size: [3, 1.5], position: new Vector3(0, 1.5, -2) } } as unknown as SceneAnchors;
const slide = { layout: 'bullets' as const, title: 'T', bullets: ['a'], diagramNodes: [], diagramEdges: [], tableHeaders: [], tableRows: [], chartData: [] };

beforeEach(() => {
  FakeImage.all = [];
  vi.stubGlobal('document', { createElement: fakeCanvas });
  vi.stubGlobal('Image', FakeImage);
});
afterEach(() => vi.unstubAllGlobals());

describe('board photos', () => {
  const photo = (n: number) => `https://images.unsplash.com/photo-${n}`;

  it('stops waiting for a photo that the next slide replaced', () => {
    const board = createBoard(anchors, 1);
    board.setImage(photo(1));
    const first = FakeImage.all[0]!;
    expect(first.loading).toBe(true);
    void board.show(slide, { transition: 'none' });
    expect(first.loading).toBe(false);
    expect(first.onload).toBeNull();
  });

  it('stops waiting for the old photo when a new one is asked for, and keeps the new one', () => {
    const board = createBoard(anchors, 1);
    board.setImage(photo(1));
    board.setImage(photo(2));
    const [first, second] = FakeImage.all;
    expect(first!.loading).toBe(false);
    expect(second!.loading).toBe(true);
  });

  it('lets go of the photo on dispose', () => {
    const board = createBoard(anchors, 1);
    board.setImage(photo(1));
    board.dispose();
    expect(FakeImage.all[0]!.loading).toBe(false);
  });

  it('refuses a host that is not on the allow list', () => {
    const board = createBoard(anchors, 1);
    board.setImage('https://example.com/x.png');
    expect(FakeImage.all).toHaveLength(0);
  });
});
