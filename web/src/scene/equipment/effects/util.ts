import { Box3, CanvasTexture, Object3D, SRGBColorSpace, Texture, Vector3 } from 'three';
import type { EquipItem } from '../item';
import { boxOf, targetsByName } from '../item';

export interface EffectCtx {
  item: EquipItem;
  node: string | undefined;
  /** Matching parts. Empty means the effect works on the whole model. */
  targets: Object3D[];
  /** Local-space box of the targets, or of the whole model. */
  box: Box3;
  /** Options from the catalog action that started the effect. `scale` multiplies particle sizes and speeds, `down` points a flame downwards. */
  params: Record<string, unknown>;
}

export interface EffectDef {
  /** Part names this effect looks for when the caller names no node. */
  pattern?: RegExp;
  /** Needs at least one matching part, otherwise `effect()` returns false. Most effects fall back to the whole model. */
  create(ctx: EffectCtx): { update(dt: number, time: number): void; dispose(): void };
}

export function resolveCtx(item: EquipItem, node: string | undefined, pattern: RegExp | undefined, params: Record<string, unknown> = {}): EffectCtx | null {
  let targets: Object3D[] = [];
  if (node) {
    const named = item.parts.get(node);
    if (!named) return null;
    targets = [named];
  } else if (pattern) {
    targets = targetsByName(item, pattern);
  }
  const box = new Box3();
  if (targets.length === 0) box.copy(item.bounds);
  else for (const t of targets) box.union(boxOf(item, t));
  return { item, node, targets, box, params };
}

/** Size of the thing an effect plays on, scaled by the action's `scale` param. */
export function effectSize(ctx: EffectCtx): number {
  const k = ctx.params.scale;
  return ctx.item.size * (typeof k === 'number' && k > 0 ? k : 1);
}

export function randomIn(box: Box3, out: Vector3): Vector3 {
  return out.set(
    box.min.x + Math.random() * (box.max.x - box.min.x),
    box.min.y + Math.random() * (box.max.y - box.min.y),
    box.min.z + Math.random() * (box.max.z - box.min.z),
  );
}

let soft: Texture | null = null;
/** Round, soft-edged dot used by the line-based effects. */
export function softTexture(): Texture {
  if (soft) return soft;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  soft = new CanvasTexture(c);
  soft.colorSpace = SRGBColorSpace;
  return soft;
}

export const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.min(1, Math.max(0, t));
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

export const ACCENT = '#ffcb47';

/** Saves and restores the transform of the things an effect animates. */
export function snapshotTransforms(objs: Object3D[]) {
  const saved = objs.map((o) => ({ o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }));
  return {
    saved,
    restore() {
      for (const s of saved) { s.o.position.copy(s.p); s.o.rotation.copy(s.r); s.o.scale.copy(s.s); }
    },
  };
}
