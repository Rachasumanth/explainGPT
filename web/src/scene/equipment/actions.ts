import { DoubleSide, LoopOnce, LoopRepeat, Plane, Vector3, type AnimationAction, type Material, type Object3D } from 'three';
import type { EffectId, ObjectAction } from '../api';
import { materialsOf, meshesOf, type EquipItem } from './item';

/**
 * Runs catalog v2 actions (EC2-9, EC2-10). Authored motion is the glb clip named `act_<id>`, everything else comes from
 * the data in the entry: effects from the registry, and a clipping plane for cutaways. The common actions work on
 * any object, including v1 items that have no actions of their own.
 */

const common = (id: string, label: string, description: string, o: Partial<ObjectAction> = {}): ObjectAction => ({
  id, label, description, parts: [], params: {}, durationSec: 0, loop: false, reversible: true, ...o,
});

export const COMMON_ACTIONS: readonly ObjectAction[] = [
  common('highlight', 'Highlight', 'Outline a part, or the whole object when no part is given.', { loop: true }),
  common('isolate', 'Isolate', 'Hide everything except one part.', { loop: true }),
  common('explode', 'Explode', 'Move the parts apart so each can be seen.', { durationSec: 1.2, params: { amount: 1 } }),
  common('assemble', 'Assemble', 'Bring exploded parts back together.', { durationSec: 1.2, reversible: false }),
  common('rotate', 'Rotate', 'Turn the object slowly about its vertical axis.', { loop: true, params: { speed: 0.9 } }),
  common('reset', 'Reset', 'Stop everything and return the object to its first state.', { reversible: false }),
  common('label', 'Label', 'Pop up the name of a part, or of every part when none is given.', { durationSec: 0.6, loop: true }),
];

const COMMON_IDS = new Set(COMMON_ACTIONS.map((a) => a.id));

export interface ActionHost {
  startEffect(id: EffectId, node: string | undefined, params?: Record<string, unknown>): boolean;
  /** Stops every running effect whose key starts with `prefix`. A key is `<effect id>:<node>`. */
  stopEffects(prefix: string, node?: string): boolean;
  stopAllEffects(): void;
}

export interface RunOptions {
  part?: string;
  params?: Record<string, unknown>;
}

export interface ActionRunner {
  list(): ObjectAction[];
  run(id: string, opts?: RunOptions): Promise<boolean>;
  update(dt: number): void;
  reset(): void;
  dispose(): void;
  /** Ids of the actions that are on (looping, held or running). */
  active(): string[];
}

/** `ref` is a node name (`part_rotor`), the name without its prefix, or the label. Undefined means "the whole object", null means not found. */
export function resolvePart(item: Pick<EquipItem, 'parts' | 'entry'>, ref: string | undefined): string | null | undefined {
  if (ref === undefined || ref === '') return undefined;
  if (item.parts.has(ref)) return ref;
  const plain = ref.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (item.parts.has(`part_${plain}`)) return `part_${plain}`;
  for (const p of item.entry.parts ?? []) if (p.label.toLowerCase().replace(/[\s-]+/g, '_') === plain && item.parts.has(p.id)) return p.id;
  return null;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

interface Active {
  id: string;
  action?: AnimationAction;
  effectKeys: { id: EffectId; node: string | undefined }[];
  reversing: boolean;
  nodes: Object3D[];
}

interface Waiter { left: number; done(): void; timer: ReturnType<typeof setTimeout> | undefined }

export function createActionRunner(item: EquipItem, host: ActionHost): ActionRunner {
  const own = (item.entry.actions ?? []).filter((a) => !COMMON_IDS.has(a.id));
  const byId = new Map<string, ObjectAction>([...COMMON_ACTIONS, ...own].map((a) => [a.id, a]));
  const active = new Map<string, Active>();
  const waiters = new Set<Waiter>();

  // Cutaway: shell materials get a clipping plane that sweeps through the object.
  const plane = new Plane();
  const cut = { k: 0, target: 0, axis: new Vector3(0, 0, 1), seconds: 1.2, saved: new Map<Material, { side: number; planes: Plane[] | null }>() };
  const tmpC = new Vector3();
  const tmpA = new Vector3();

  function setCut(shell: string[], axis: string, seconds: number, on: boolean) {
    cut.target = on ? 1 : 0;
    cut.seconds = Math.max(0.1, seconds);
    cut.axis.set(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' || (axis !== 'x' && axis !== 'y') ? 1 : 0);
    if (!on) return;
    for (const name of shell) {
      const node = item.parts.get(name);
      if (!node) continue;
      for (const m of materialsOf(node)) {
        if (cut.saved.has(m)) continue;
        cut.saved.set(m, { side: m.side, planes: m.clippingPlanes });
        m.clippingPlanes = [plane];
        m.side = DoubleSide;
        m.needsUpdate = true;
      }
    }
  }

  function updateCut(dt: number) {
    if (cut.k === cut.target && cut.k === 0) return;
    cut.k += Math.sign(cut.target - cut.k) * Math.min(Math.abs(cut.target - cut.k), dt / cut.seconds);
    item.model.updateWorldMatrix(true, false);
    tmpA.copy(cut.axis).transformDirection(item.model.matrixWorld);
    item.bounds.getCenter(tmpC).applyMatrix4(item.model.matrixWorld);
    const extent = item.size * item.holder.getWorldScale(new Vector3()).x * 0.8;
    plane.normal.copy(tmpA).negate();
    plane.constant = tmpA.dot(tmpC) + extent * (1 - easeInOut(cut.k));
    if (cut.k === 0) {
      for (const [m, s] of cut.saved) { m.clippingPlanes = s.planes; m.side = s.side as Material['side']; m.needsUpdate = true; }
      cut.saved.clear();
    }
  }

  // Isolate: every mesh outside one part is hidden, and the old visibility comes back afterwards.
  const hidden = new Set<Object3D>();
  function isolate(partName: string | undefined) {
    for (const m of hidden) m.visible = true;
    hidden.clear();
    if (!partName) return;
    const target = item.parts.get(partName);
    if (!target) return;
    for (const mesh of meshesOf(item.model)) {
      let inside = false;
      for (let n: Object3D | null = mesh; n; n = n.parent) if (n === target) { inside = true; break; }
      if (!inside && mesh.visible) { mesh.visible = false; hidden.add(mesh); }
    }
  }

  function restoreRest(nodes: Iterable<Object3D>) {
    for (const n of nodes) {
      const r = item.rest.get(n);
      if (!r) continue;
      n.position.copy(r.p);
      n.quaternion.copy(r.q);
      n.scale.copy(r.s);
    }
  }

  function wait(seconds: number): Promise<boolean> {
    if (seconds <= 0) return Promise.resolve(true);
    return new Promise((resolve) => {
      const w: Waiter = { left: seconds, done: () => { clearTimeout(w.timer); waiters.delete(w); resolve(true); }, timer: undefined };
      // The render loop stops in a background tab, and a lesson must not wait on it forever.
      w.timer = setTimeout(w.done, seconds * 1000 + 750);
      waiters.add(w);
    });
  }

  function stopActive(a: Active, restore = true) {
    a.action?.stop();
    for (const e of a.effectKeys) host.stopEffects(e.id, e.node);
    if (restore) restoreRest(a.nodes);
    active.delete(a.id);
  }

  function clipNodes(clipName: string): Object3D[] {
    const clip = item.clips.get(clipName);
    if (!clip) return [];
    const out: Object3D[] = [];
    for (const t of clip.tracks) {
      const n = item.model.getObjectByName(t.name.slice(0, t.name.lastIndexOf('.')));
      if (n && !out.includes(n)) out.push(n);
    }
    return out;
  }

  function startOwn(def: ObjectAction, part: string | undefined, params: Record<string, unknown>): Promise<boolean> {
    const merged = { ...def.params, ...params };
    const prev = active.get(def.id);
    const clip = item.clips.get(`act_${def.id}`);
    // A looping action resolves once it has settled in, its clip may run for minutes.
    const seconds = clip && !def.loop ? Math.max(clip.duration, def.durationSec) : def.durationSec;

    if (merged.off === true || merged.reverse === true) {
      if (!prev) return Promise.resolve(true);
      if (Array.isArray(merged.shell) || def.params.shell) setCut([], 'z', 1, false);
      if (prev.action && def.reversible && !def.loop) {
        prev.reversing = true;
        prev.action.paused = false;
        prev.action.timeScale = -1;
        for (const e of prev.effectKeys) host.stopEffects(e.id, e.node);
        prev.effectKeys = [];
        return wait(seconds);
      }
      stopActive(prev);
      return Promise.resolve(true);
    }

    if (prev) stopActive(prev, false);
    const a: Active = { id: def.id, effectKeys: [], reversing: false, nodes: clipNodes(`act_${def.id}`) };
    active.set(def.id, a);

    const shell = Array.isArray(def.params.shell) ? (def.params.shell as unknown[]).filter((s): s is string => typeof s === 'string') : [];
    if (shell.length) setCut(shell, typeof def.params.axis === 'string' ? def.params.axis : 'z', def.durationSec || 1.2, true);

    if (clip) {
      const act = item.mixer.clipAction(clip);
      const repeat = def.loop && def.params.clipLoop !== false;
      act.reset();
      act.setLoop(repeat ? LoopRepeat : LoopOnce, Infinity);
      act.clampWhenFinished = true;
      act.timeScale = isNum(merged.speed) && merged.speed > 0 ? merged.speed : 1;
      act.play();
      a.action = act;
    }

    for (const e of def.effects ?? []) {
      const node = e.part ?? part;
      if (node && !item.parts.has(node)) continue;
      if (host.startEffect(e.id, node, e.params)) a.effectKeys.push({ id: e.id, node });
    }
    return wait(seconds);
  }

  async function run(id: string, opts: RunOptions = {}): Promise<boolean> {
    const def = byId.get(id);
    if (!def) return false;
    const part = resolvePart(item, opts.part);
    if (part === null) return false;
    const params = opts.params ?? {};
    const off = params.off === true || params.reverse === true;

    switch (id) {
      case 'highlight':
        if (off) host.stopEffects('highlight_outline', part);
        else host.startEffect('highlight_outline', part);
        return true;
      case 'label':
        if (off) host.stopEffects('label_pop', part);
        else host.startEffect('label_pop', part);
        return wait(off ? 0 : 0.6);
      case 'isolate':
        isolate(off ? undefined : part);
        return true;
      case 'explode':
        item.explode.target = off ? 0 : Math.min(1, Math.max(0, isNum(params.amount) ? params.amount : 1));
        return wait(1.2);
      case 'assemble':
        item.explode.target = 0;
        isolate(undefined);
        return wait(1.2);
      case 'rotate':
        item.spin.on = !off;
        if (isNum(params.speed)) item.spin.speed = params.speed;
        return true;
      case 'reset':
        reset();
        return true;
      default:
        return startOwn(def, part, params);
    }
  }

  function reset() {
    for (const a of [...active.values()]) stopActive(a, false);
    item.mixer.stopAllAction();
    restoreRest(item.rest.keys());
    cut.target = 0;
    cut.k = Math.min(cut.k, 0.001);
    updateCut(1000);
    isolate(undefined);
    host.stopAllEffects();
    item.explode.target = 0;
    item.spin.on = false;
    for (const w of [...waiters]) w.done();
  }

  return {
    list: () => [...byId.values()],
    run,
    active: () => [...active.keys()],
    update(dt) {
      item.mixer.update(dt);
      updateCut(dt);
      for (const a of [...active.values()]) {
        if (a.reversing && a.action && a.action.time <= 1e-3) stopActive(a);
      }
      for (const w of [...waiters]) { w.left -= dt; if (w.left <= 0) w.done(); }
    },
    reset,
    dispose() {
      for (const w of [...waiters]) w.done();
      for (const [m, s] of cut.saved) { m.clippingPlanes = s.planes; m.side = s.side as Material['side']; }
      cut.saved.clear();
      active.clear();
    },
  };
}

const easeInOut = (t: number) => t * t * (3 - 2 * t);
