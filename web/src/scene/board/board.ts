import {
  BoxGeometry, CanvasTexture, Group, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3,
} from 'three';
import { isAllowedImageUrl } from '../../lib/image-hosts';
import type { BoardApi, BoardShowOptions, SceneAnchors, Slide } from '../api';
import { easeInOutQuad } from './anim';
import { drawBackground, drawIdle, drawSlide, THEME, type DrawEnv, type ImageState } from './draw';
import { boardCanvasSize } from './layout';

export interface BoardRuntime extends BoardApi {
  object: Group;
  update(dt: number): void;
  dispose(): void;
}

interface Transition {
  kind: 'wipe' | 'fade';
  elapsed: number;
  duration: number;
  from: Slide | null;
  resolve: () => void;
}

export function createBoard(anchors: SceneAnchors, maxAnisotropy: number): BoardRuntime {
  const [bw, bh] = anchors.smartboard.size;
  const { w, h } = boardCanvasSize(bw / bh);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx2d = canvas.getContext('2d');
  if (!ctx2d) throw new Error('2d canvas not available');
  const ctx: CanvasRenderingContext2D = ctx2d;

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;

  const object = new Group();
  object.name = 'smartboard';
  const p = anchors.smartboard.position;
  const frame = new Mesh(
    new BoxGeometry(bw + 0.14, bh + 0.14, 0.08),
    new MeshStandardMaterial({ color: '#2b3036', roughness: 0.6, metalness: 0.3 }),
  );
  frame.position.set(p.x, p.y, p.z - 0.04);
  const screen = new Mesh(new PlaneGeometry(bw, bh), new MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.position.set(p.x, p.y, p.z + 0.002);
  screen.name = 'smartboard_screen';
  const tray = new Mesh(new BoxGeometry(bw * 0.7, 0.04, 0.1), new MeshStandardMaterial({ color: '#3b4148', roughness: 0.5, metalness: 0.4 }));
  tray.position.set(p.x, p.y - bh / 2 - 0.1, p.z + 0.04);
  object.add(frame, screen, tray);

  const image: ImageState = { image: null, failed: false };
  // A photo that arrives after the slide or the photo was replaced is dropped.
  let imageTicket = 0;
  // The photo that is still downloading. A replaced one is detached so the browser stops waiting on it and can free it.
  let pending: HTMLImageElement | null = null;
  const dropPending = () => {
    if (!pending) return;
    pending.onload = pending.onerror = null;
    pending.removeAttribute('src');
    pending = null;
  };
  let current: Slide | null = null;
  let highlight: number | undefined;
  let trans: Transition | null = null;
  let dirty = true;
  let time = 0;
  let sincePulse = 0;

  const env = (): DrawEnv => ({ ctx, w, h, time, highlight, image });
  // The outgoing slide has its own item indices, so the new slide's highlight must not frame anything on it.
  const outgoingEnv = (): DrawEnv => ({ ...env(), highlight: undefined, image: { image: null, failed: false } });

  function paint() {
    const e = env();
    drawBackground(ctx, w, h);
    if (trans) {
      const k = easeInOutQuad(trans.elapsed / trans.duration);
      if (trans.kind === 'wipe') {
        if (trans.from) drawSlide(outgoingEnv(), trans.from, 1); else drawIdle(e);
        const edge = k * (w + 40);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, edge, h);
        ctx.clip();
        drawBackground(ctx, w, h);
        if (current) drawSlide(e, current, k);
        ctx.restore();
        if (k < 1) {
          ctx.fillStyle = THEME.accent;
          ctx.globalAlpha = 0.9 * (1 - k);
          ctx.fillRect(edge - 6, 0, 6, h);
          ctx.globalAlpha = 1;
        }
      } else {
        if (trans.from) drawSlide(outgoingEnv(), trans.from, 1); else drawIdle(e);
        ctx.globalAlpha = k;
        drawBackground(ctx, w, h);
        if (current) drawSlide(e, current, k);
        ctx.globalAlpha = 1;
      }
    } else if (current) {
      drawSlide(e, current, 1);
    } else {
      drawIdle(e);
    }
    texture.needsUpdate = true;
    dirty = false;
  }

  function finish() {
    const t = trans;
    trans = null;
    dirty = true;
    t?.resolve();
  }

  return {
    object,
    center: new Vector3(p.x, p.y, p.z),
    show(slide, opts: BoardShowOptions = {}) {
      const kind = opts.transition ?? 'wipe';
      const from = current;
      if (trans) finish();
      current = slide;
      highlight = slide.highlightIndex;
      image.image = null;
      image.failed = false;
      image.caption = undefined;
      image.credit = undefined;
      imageTicket++;
      dropPending();
      dirty = true;
      if (kind === 'none') return Promise.resolve();
      return new Promise<void>((resolve) => {
        trans = { kind, elapsed: 0, duration: Math.max(0.05, (opts.durationMs ?? 1000) / 1000), from, resolve };
      });
    },
    highlight(index) {
      highlight = index;
      dirty = true;
    },
    clear() {
      if (trans) finish();
      current = null;
      highlight = undefined;
      dirty = true;
    },
    setImage(url, info) {
      image.image = null;
      image.failed = false;
      image.caption = info?.caption || undefined;
      image.credit = info?.credit || undefined;
      const ticket = ++imageTicket;
      dropPending();
      dirty = true;
      const sameOrigin = !!url && url.startsWith('/') && !url.startsWith('//');
      if (!url || !(sameOrigin || isAllowedImageUrl(url))) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => { if (ticket === imageTicket) { image.image = img; dirty = true; } pending = pending === img ? null : pending; };
      img.onerror = () => { if (ticket === imageTicket) { image.failed = true; dirty = true; } pending = pending === img ? null : pending; };
      pending = img;
      img.src = url;
    },
    update(dt) {
      time += dt;
      if (trans) {
        trans.elapsed += dt;
        dirty = true;
        if (trans.elapsed >= trans.duration) { trans.elapsed = trans.duration; paint(); finish(); }
      } else if (highlight !== undefined) {
        // The pulse needs a redraw, 20 per second is smooth enough and cheap.
        sincePulse += dt;
        if (sincePulse > 0.05) { sincePulse = 0; dirty = true; }
      }
      if (dirty) paint();
    },
    dispose() {
      dropPending();
      image.image = null;
      texture.dispose();
      for (const o of [frame, screen, tray]) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); }
    },
  };
}
