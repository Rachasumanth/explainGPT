import { Group, MathUtils, Object3D, Raycaster, Vector2, Vector3, type Camera, type Mesh } from 'three';
import type { AnimationClip } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CameraPreset, CatalogEntry, EffectId, EquipmentApi, ObjectAction, ObjectPart, PickEvent, SceneAnchors, ShownEquipment, SlotName } from '../api';
import { createActionRunner, type ActionRunner } from './actions';
import { createCatalogSearch, normalizeCatalog } from './entries';
import { EFFECTS, resolveCtx } from './effects';
import { createItem, disposeItem, type EquipItem } from './item';
import { easeOutBack } from './effects/util';
import { applyWaterCycle, type WaterCycleControls, type WaterCycleState } from './waterCycle';

export interface EquipmentRuntime extends EquipmentApi {
  group: Group;
  /** Resolves when the catalog index is built. `search` returns nothing before that. */
  ready: Promise<void>;
  update(dt: number, time: number): void;
  /** Ray test against what is on the table. `ndc` is pointer position in -1..1. */
  pickAt(ndc: Vector2, camera: Camera): PickEvent | null;
  dispose(): void;
}

export interface EquipmentOptions {
  anchors: SceneAnchors;
  modelsUrl: string;
  loader: GLTFLoader;
  goCamera(preset: CameraPreset): void;
}

const MAX_EFFECTS = 12;
// Loaded glbs kept for the next time an object comes up, besides the ones on the table. Their geometry and textures live
// on the GPU, so the cache is bounded and the oldest are released (PR-9).
const MAX_CACHED = 3;
const CATALOG_FILES = ['catalog.json'];
const SHOWCASES = ['water_cycle'];

export function createEquipment(opts: EquipmentOptions): EquipmentRuntime {
  const { anchors, modelsUrl, loader } = opts;
  const group = new Group();
  group.name = 'equipment';

  let index: ReturnType<typeof createCatalogSearch> | null = null;
  const fetchCatalog = (file: string): Promise<CatalogEntry[]> => fetch(`${modelsUrl}/equipment/${file}`)
    .then((r) => (r.ok ? r.json() : []))
    .then(normalizeCatalog)
    // A missing or broken catalog file leaves the others usable. `ready` warns when nothing at all was found.
    .catch(() => []);
  const ready = Promise.all(CATALOG_FILES.map(fetchCatalog))
    .then((lists) => {
      const seen = new Set<string>();
      const entries = lists.flat().filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
      if (!entries.length) throw new Error('no entries');
      index = createCatalogSearch(entries);
    })
    .catch((e) => { console.warn('equipment catalog unavailable:', e instanceof Error ? e.message : e); });

  const items: Partial<Record<SlotName, EquipItem>> = {};
  // Bumped on every show/reset of a slot, so a slow load that was replaced in the meantime is dropped.
  const tickets: Record<SlotName, number> = { primary: 0, secondary: 0 };
  type Source = { scene: Object3D; animations: AnimationClip[] };
  // Oldest first, a hit moves the entry to the end.
  const cache = new Map<string, Promise<Source>>();
  // Ids whose glb is still on its way, or whose item is being built from it. Those are never released.
  const busy = new Map<string, number>();
  const runners = new Map<EquipItem, ActionRunner>();
  const wcState = new Map<EquipItem, WaterCycleState>();
  let controls: Promise<WaterCycleControls | null> | null = null;

  const load = (id: string) => {
    let p = cache.get(id);
    if (p) {
      cache.delete(id);
    } else {
      p = loader.loadAsync(`${modelsUrl}/equipment/${id}.glb`).then((g) => ({ scene: g.scene, animations: g.animations }));
      const mine = p;
      // A failed load is not kept, so the next beat that wants this object tries again.
      p.catch(() => { if (cache.get(id) === mine) cache.delete(id); });
    }
    cache.set(id, p);
    return p;
  };

  /** Frees the GPU side of a cached glb: its geometry, its materials and their textures. Items hold clones of the materials only. */
  function releaseSource(source: Source) {
    source.scene.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        for (const v of Object.values(m)) if ((v as { isTexture?: boolean } | null)?.isTexture) (v as { dispose(): void }).dispose();
        m.dispose();
      }
    });
  }

  function trimCache() {
    const onTable = new Set(Object.values(items).map((i) => i?.entry.id));
    for (const [id, p] of cache) {
      if (cache.size <= MAX_CACHED) break;
      if (onTable.has(id) || busy.has(id)) continue;
      cache.delete(id);
      void p.then(releaseSource, () => undefined);
    }
  }

  const slotItem = (slot?: SlotName): EquipItem | undefined => (slot ? items[slot] : items.primary ?? items.secondary);

  function stopEffect(item: EquipItem, key: string) {
    if (key.startsWith('explode_parts:')) item.explode.target = 0;
    const e = item.effects.get(key);
    if (e) { e.dispose(); item.effects.delete(key); }
  }

  /** Stops effects whose key is `<id>:<node>`, for one node or all of them. */
  function stopMatching(item: EquipItem, id: string, node?: string): boolean {
    let any = false;
    for (const k of [...item.effects.keys()]) {
      if (k.startsWith(`${id}:`) && (!node || k.endsWith(`:${node}`))) { stopEffect(item, k); any = true; }
    }
    return any;
  }

  function startEffect(item: EquipItem, id: EffectId, node: string | undefined, params: Record<string, unknown> = {}): boolean {
    const key = `${id}:${node ?? ''}`;
    if (item.effects.has(key)) return true;
    if (id === 'explode_parts') {
      item.explode.target = 1;
      item.effects.set(key, { update() {}, dispose() { item.explode.target = 0; } });
      return true;
    }
    const def = EFFECTS[id];
    if (!def) return false;
    if (item.effects.size >= MAX_EFFECTS) return false;
    const ctx = resolveCtx(item, node, def.pattern, params);
    if (!ctx) return false;
    try {
      item.effects.set(key, def.create(ctx));
      return true;
    } catch (e) {
      console.warn(`effect ${id} failed:`, e instanceof Error ? e.message : e);
      return false;
    }
  }

  async function showEntry(entry: CatalogEntry, slot: SlotName): Promise<ShownEquipment | null> {
    const ticket = ++tickets[slot];
    // Held until the item stands on the table, so the cache never releases the glb this item is built from.
    busy.set(entry.id, (busy.get(entry.id) ?? 0) + 1);
    try {
      let source: Source;
      try {
        source = await load(entry.id);
      } catch (e) {
        console.warn(`equipment ${entry.id} failed to load:`, e instanceof Error ? e.message : e);
        return null;
      }
      if (ticket !== tickets[slot]) return null;
      removeSlot(slot);
      const item = createItem(slot, entry, source.scene, anchors.slots[slot], source.animations);
      items[slot] = item;
      runners.set(item, createActionRunner(item, {
        startEffect: (id, node, params) => startEffect(item, id, node, params),
        stopEffects: (prefix, node) => stopMatching(item, prefix, node),
        stopAllEffects: () => { for (const k of [...item.effects.keys()]) stopEffect(item, k); },
      }));
      group.add(item.holder);
      item.holder.updateWorldMatrix(true, true);
      return { slot, entry };
    } finally {
      const left = (busy.get(entry.id) ?? 1) - 1;
      if (left > 0) busy.set(entry.id, left);
      else busy.delete(entry.id);
      trimCache();
    }
  }

  function removeSlot(slot: SlotName) {
    const item = items[slot];
    if (!item) return;
    wcState.delete(item);
    runners.get(item)?.dispose();
    runners.delete(item);
    disposeItem(item);
    delete items[slot];
    trimCache();
  }

  // Explode data is built on first use because it needs the world matrices of a placed item.
  const explodeData = new WeakMap<EquipItem, { part: Object3D; rest: Vector3; offset: Vector3 }[]>();
  function explodeParts(item: EquipItem) {
    let data = explodeData.get(item);
    if (data) return data;
    item.holder.updateWorldMatrix(true, true);
    const names = [...item.parts.keys()];
    // Only top-level parts move. A part inside another part rides along with its parent.
    const top = names.filter((n) => { if (item.parts.get(n)?.userData.fixed) return false; for (let o = item.parts.get(n)?.parent; o && o !== item.model; o = o.parent) if (o.name.startsWith('part_')) return false; return true; });
    const centre = item.bounds.getCenter(new Vector3());
    const dist = item.size * 0.55;
    data = top.map((name, i) => {
      const part = item.parts.get(name) as Object3D;
      const c = (item.partBounds.get(name) ?? item.bounds).getCenter(new Vector3());
      const dir = c.clone().sub(centre);
      if (dir.length() < item.size * 0.02) dir.set(i % 2 ? 0.4 : -0.4, 1, (i >> 1) % 2 ? 0.3 : -0.3);
      dir.y += item.size * 0.12;
      dir.normalize().multiplyScalar(dist);
      // The offset is worked out in model space, but position is set in the parent's space.
      const parent = part.parent ?? item.model;
      const from = parent.worldToLocal(item.model.localToWorld(c.clone()));
      const to = parent.worldToLocal(item.model.localToWorld(c.clone().add(dir)));
      return { part, rest: part.position.clone(), offset: to.sub(from) };
    });
    explodeData.set(item, data);
    return data;
  }

  return {
    group,
    ready,
    search: (q, limit) => index?.search(q, limit ?? 5).map((c) => c.entry) ?? [],
    async show(query, slot = 'primary') {
      await ready;
      const entry = index?.search(query, 1)[0]?.entry;
      return entry ? showEntry(entry, slot) : null;
    },
    async showById(id, slot = 'primary') {
      await ready;
      const entry = index?.get(id);
      return entry ? showEntry(entry, slot) : null;
    },
    highlight(on, o = {}) {
      const item = slotItem(o.slot);
      if (!item) return;
      if (on) startEffect(item, 'highlight_outline', o.node);
      else for (const k of [...item.effects.keys()]) if (k.startsWith('highlight_outline:') && (!o.node || k.endsWith(`:${o.node}`))) stopEffect(item, k);
    },
    rotate(on, o = {}) {
      const item = slotItem(o.slot);
      if (!item) return;
      item.spin.on = on;
      if (o.speed !== undefined) item.spin.speed = o.speed;
    },
    explode(amount, o = {}) {
      const item = slotItem(o.slot);
      if (item) item.explode.target = MathUtils.clamp(amount, 0, 1);
    },
    effect(id, o = {}) {
      const item = slotItem(o.slot);
      if (!item) return false;
      if (o.on === false) {
        let any = false;
        for (const k of [...item.effects.keys()]) {
          if (k.startsWith(`${id}:`) && (!o.node || k.endsWith(`:${o.node}`))) { stopEffect(item, k); any = true; }
        }
        return any;
      }
      return startEffect(item, id, o.node);
    },
    reset(slot) {
      for (const s of slot ? [slot] : (['primary', 'secondary'] as SlotName[])) {
        tickets[s]++;
        removeSlot(s);
      }
    },
    current(slot) {
      const item = slotItem(slot);
      return item ? { slot: item.slot, entry: item.entry } : null;
    },
    parts(slot): ObjectPart[] {
      return slotItem(slot)?.entry.parts ?? [];
    },
    actions(slot): ObjectAction[] {
      const item = slotItem(slot);
      return (item && runners.get(item)?.list()) || [];
    },
    async act(slot, actionId, o = {}) {
      const item = items[slot];
      const runner = item && runners.get(item);
      if (!runner) return false;
      try {
        return await runner.run(actionId, o);
      } catch (e) {
        // A broken action must not stop the lesson (EC2-11).
        console.warn(`action ${actionId} failed:`, e instanceof Error ? e.message : e);
        return false;
      }
    },
    worldPosition(o = {}) {
      const item = slotItem(o.slot);
      if (!item) return null;
      const box = o.node ? item.partBounds.get(o.node) : item.bounds;
      if (!box) return null;
      item.holder.updateWorldMatrix(true, true);
      return item.model.localToWorld(box.getCenter(new Vector3()));
    },
    waterCycle(mode) {
      void (async () => {
        await ready;
        let item = [items.primary, items.secondary].find((i) => i && SHOWCASES.includes(i.entry.id));
        if (!item) {
          if (mode === 'reset') return;
          const entry = SHOWCASES.map((id) => index?.get(id)).find((e): e is CatalogEntry => !!e);
          if (!entry) return;
          await showEntry(entry, 'primary');
          item = items.primary;
        }
        if (!item || !SHOWCASES.includes(item.entry.id)) return;
        // A failed fetch is not remembered, the next press asks again.
        const asked = (controls ??= fetch(`${modelsUrl}/equipment/water_cycle.controls.json`).then((r) => (r.ok ? (r.json() as Promise<WaterCycleControls>) : null)).catch(() => null));
        const c = await asked;
        if (!c && controls === asked) controls = null;
        const m = c?.modes[mode];
        if (!m) return;
        const state = wcState.get(item) ?? { dimmed: new Set(), effects: [] };
        wcState.set(item, state);
        const target = item;
        applyWaterCycle(target, m, state, {
          start: (id, node) => { startEffect(target, id as EffectId, node); },
          stop: (id, node) => stopEffect(target, `${id}:${node}`),
        });
        if (m.camera === 'table') opts.goCamera('table');
      })().catch((e) => { console.warn('water cycle control failed:', e instanceof Error ? e.name : 'error'); });
    },
    update(dt, time) {
      for (const item of Object.values(items)) {
        if (!item) continue;
        if (item.intro < 1) {
          item.intro = Math.min(1, item.intro + dt / 0.55);
          item.holder.scale.setScalar(item.fit * Math.max(0.01, easeOutBack(item.intro)));
        }
        if (item.spin.on) item.holder.rotation.y += item.spin.speed * dt;
        const ex = item.explode;
        if (Math.abs(ex.current - ex.target) > 1e-3 || (ex.target > 0 && ex.current > 0)) {
          ex.current += (ex.target - ex.current) * (1 - Math.exp(-5 * dt));
          if (Math.abs(ex.current - ex.target) <= 1e-3) ex.current = ex.target;
          for (const d of explodeParts(item)) d.part.position.copy(d.rest).addScaledVector(d.offset, ex.current);
        }
        runners.get(item)?.update(dt);
        for (const e of item.effects.values()) e.update(dt, time);
      }
    },
    pickAt(ndc, camera) {
      const rc = new Raycaster();
      rc.setFromCamera(ndc, camera);
      const hits = rc.intersectObject(group, true);
      for (const h of hits) {
        const o = h.object as Mesh;
        if (!o.isMesh || o.userData.noPick) continue;
        let visible = true;
        let part: string | undefined;
        let item: EquipItem | undefined;
        for (let n: Object3D | null = o; n; n = n.parent) {
          if (!n.visible) visible = false;
          if (!part && n.name.startsWith('part_')) part = n.name;
          if (n.name.startsWith('equipment_')) { item = items[n.name.slice('equipment_'.length) as SlotName]; break; }
        }
        if (!visible || !item) continue;
        return { nodeName: part ?? item.entry.name, equipmentId: item.entry.id, slot: item.slot, point: h.point.clone() };
      }
      return null;
    },
    dispose() {
      for (const s of ['primary', 'secondary'] as SlotName[]) removeSlot(s);
      for (const p of cache.values()) void p.then(releaseSource, () => undefined);
      cache.clear();
      group.removeFromParent();
    },
  };
}
