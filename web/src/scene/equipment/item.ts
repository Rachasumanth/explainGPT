import {
  AnimationClip, AnimationMixer, Box3, Group, Material, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3,
} from 'three';
import type { CatalogEntry, SlotName } from '../api';

export interface Effect {
  update(dt: number, time: number): void;
  dispose(): void;
}

interface MatState { material: Material; opacity: number; transparent: boolean; depthWrite: boolean }

/** One piece of equipment standing in a slot. Effects and the manager read and write this directly. */
export interface EquipItem {
  slot: SlotName;
  entry: CatalogEntry;
  /** Positioned and scaled for the slot, spun by `rotate`. Everything else hangs off `model`. */
  holder: Group;
  /** The glTF scene. Local space is metres at the original scale, so effects can use `bounds` directly. */
  model: Object3D;
  parts: Map<string, Object3D>;
  bounds: Box3;
  partBounds: Map<string, Box3>;
  /** Largest side of `bounds`. */
  size: number;
  effects: Map<string, Effect>;
  spin: { on: boolean; speed: number };
  explode: { current: number; target: number };
  /** Scale that fits the slot. `holder.scale` is this times the intro animation. */
  fit: number;
  intro: number;
  matStates: Map<Material, MatState>;
  /** Authored animations of the glb by name (`act_<id>`), played by the action runner. */
  clips: Map<string, AnimationClip>;
  mixer: AnimationMixer;
  /** Rest transform of every node a clip drives, so a reset can put them back. */
  rest: Map<Object3D, { p: Vector3; q: Quaternion; s: Vector3 }>;
}

export function targetsByName(item: EquipItem, pattern: RegExp): Object3D[] {
  const out: Object3D[] = [];
  for (const [name, obj] of item.parts) if (pattern.test(name)) out.push(obj);
  return out;
}

/** Local-space box of a part, or of the whole model when `part` is undefined. */
export function boxOf(item: EquipItem, part?: Object3D | null): Box3 {
  if (!part) return item.bounds;
  return item.partBounds.get(part.name) ?? item.bounds;
}

export function meshesOf(obj: Object3D): Mesh[] {
  const out: Mesh[] = [];
  obj.traverse((o) => { if ((o as Mesh).isMesh) out.push(o as Mesh); });
  return out;
}

export function materialsOf(obj: Object3D): Material[] {
  const set = new Set<Material>();
  for (const m of meshesOf(obj)) for (const mat of Array.isArray(m.material) ? m.material : [m.material]) set.add(mat);
  return [...set];
}

export function isStandard(m: Material): m is MeshStandardMaterial {
  return (m as MeshStandardMaterial).isMeshStandardMaterial === true;
}

/** Slot footprint in metres. The demo table is ~1.6 m wide and the slots are 0.6 m apart. */
export const SLOT_FIT = { footprint: 0.5, height: 0.65 };

export function fitScale(size: Vector3): number {
  const foot = Math.max(size.x, size.z, 1e-4);
  return Math.min(SLOT_FIT.footprint / foot, SLOT_FIT.height / Math.max(size.y, 1e-4));
}

export function createItem(slot: SlotName, entry: CatalogEntry, source: Object3D, at: Vector3, animations: readonly AnimationClip[] = []): EquipItem {
  const model = source.clone(true);
  // Materials are shared between clones of one glb. Effects tint and fade them, so each item gets its own.
  const cloned = new Map<Material, Material>();
  model.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const swap = (m: Material) => {
      let c = cloned.get(m);
      if (!c) { c = m.clone(); cloned.set(m, c); }
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });

  const parts = new Map<string, Object3D>();
  model.traverse((o) => { if (o.name.startsWith('part_')) parts.set(o.name, o); });

  model.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(model);
  const partBounds = new Map<string, Box3>();
  for (const [name, obj] of parts) {
    // A part that starts collapsed (a flame that only exists after ignition) is measured at full size, so effects have a box to work with.
    const collapsed: { n: Object3D; s: Vector3 }[] = [];
    for (let n: Object3D | null = obj; n && n !== model; n = n.parent) if (Math.min(n.scale.x, n.scale.y, n.scale.z) < 0.01) collapsed.push({ n, s: n.scale.clone() });
    for (const c of collapsed) c.n.scale.set(1, 1, 1);
    if (collapsed.length) model.updateMatrixWorld(true);
    partBounds.set(name, new Box3().setFromObject(obj));
    for (const c of collapsed) c.n.scale.copy(c.s);
    if (collapsed.length) model.updateMatrixWorld(true);
  }
  const dims = bounds.getSize(new Vector3());

  const holder = new Group();
  holder.name = `equipment_${slot}`;
  holder.add(model);
  holder.position.copy(at);
  // The catalog states the factor for real-size models (a rocket, a cell). Without it the item is fitted to the slot.
  const fit = entry.displayScale && entry.displayScale > 0 ? entry.displayScale : fitScale(dims);
  holder.scale.setScalar(fit * 0.01);

  const matStates = new Map<Material, MatState>();
  for (const m of cloned.values()) matStates.set(m, { material: m, opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite });

  const clips = new Map(animations.map((c) => [c.name, c]));
  const rest = new Map<Object3D, { p: Vector3; q: Quaternion; s: Vector3 }>();
  for (const clip of clips.values()) {
    for (const track of clip.tracks) {
      const node = model.getObjectByName(track.name.slice(0, track.name.lastIndexOf('.')));
      if (node && !rest.has(node)) rest.set(node, { p: node.position.clone(), q: node.quaternion.clone(), s: node.scale.clone() });
    }
  }

  return {
    slot, entry, holder, model, parts, bounds, partBounds,
    size: Math.max(dims.x, dims.y, dims.z),
    effects: new Map(),
    spin: { on: false, speed: 0.9 },
    explode: { current: 0, target: 0 },
    fit,
    intro: 0,
    matStates,
    clips,
    mixer: new AnimationMixer(model),
    rest,
  };
}

export function disposeItem(item: EquipItem) {
  for (const e of item.effects.values()) e.dispose();
  item.effects.clear();
  item.mixer.stopAllAction();
  item.mixer.uncacheRoot(item.model);
  item.holder.removeFromParent();
  // Geometry is shared with the cached glb, only the cloned materials are ours.
  for (const m of item.matStates.keys()) m.dispose();
}
