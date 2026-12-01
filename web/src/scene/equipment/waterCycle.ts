import type { Material, Mesh, Object3D } from 'three';
import type { EquipItem } from './item';
import { meshesOf } from './item';

export interface WaterCycleMode {
  show: string[];
  dim: string[];
  effects: { node: string; effect: string }[];
  camera: string;
  caption: string;
}
export interface WaterCycleControls {
  id: string;
  modes: Record<'sun' | 'rain' | 'all' | 'reset', WaterCycleMode>;
}

export const DIM_OPACITY = 0.18;

/** Gives every mesh of the part its own materials, so dimming one cloud does not dim the others that share a colour. */
function isolate(item: EquipItem, part: Object3D): Mesh[] {
  const meshes = meshesOf(part);
  for (const m of meshes) {
    if (m.userData.isolated) continue;
    const own = (mat: Material) => {
      const c = mat.clone();
      item.matStates.set(c, { material: c, opacity: c.opacity, transparent: c.transparent, depthWrite: c.depthWrite });
      return c;
    };
    m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material);
    m.userData.isolated = true;
  }
  return meshes;
}

function setOpacity(item: EquipItem, part: Object3D, opacity: number | null) {
  for (const m of isolate(item, part)) {
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      const orig = item.matStates.get(mat);
      if (!orig) continue;
      if (opacity === null) {
        mat.opacity = orig.opacity;
        mat.transparent = orig.transparent;
        mat.depthWrite = orig.depthWrite;
      } else {
        mat.opacity = orig.opacity * opacity;
        mat.transparent = true;
        mat.depthWrite = false;
      }
    }
  }
}

export interface WaterCycleState { dimmed: Set<Object3D>; effects: { id: string; node: string }[] }

/** Applies one button of the diorama. `startEffect` and `stopEffect` come from the manager. */
export function applyWaterCycle(
  item: EquipItem,
  mode: WaterCycleMode,
  state: WaterCycleState,
  fx: { start(id: string, node: string): void; stop(id: string, node: string): void },
) {
  for (const e of state.effects) fx.stop(e.id, e.node);
  state.effects = [];
  for (const part of state.dimmed) setOpacity(item, part, null);
  state.dimmed.clear();

  for (const name of mode.dim) {
    const part = item.parts.get(name);
    if (!part) continue;
    part.visible = true;
    setOpacity(item, part, DIM_OPACITY);
    state.dimmed.add(part);
  }
  for (const name of mode.show) {
    const part = item.parts.get(name);
    if (part) part.visible = true;
  }
  for (const e of mode.effects) {
    if (!item.parts.has(e.node)) continue;
    fx.start(e.effect, e.node);
    state.effects.push({ id: e.effect, node: e.node });
  }
}
