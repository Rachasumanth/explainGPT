import {
  Box3, Box3Helper, Color, GridHelper, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Mesh,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { h } from '../ui/dom';
import type { CatalogEntry, EffectId, SceneAnchors } from '../scene/api';
import { createEquipment, type EquipmentRuntime } from '../scene/equipment/manager';
import { fitScale } from '../scene/equipment/item';
import { createPanel } from './panel';
import { frameBox, lightStudio, loadGlb } from './studio';
import { statsOf, type ItemStats } from './stats';

const WATER_CYCLE = 'water_cycle-showcase';
const SLOT = 'primary' as const;

export interface Detail {
  el: HTMLElement;
  isOpen(): boolean;
  open(entry: CatalogEntry, position: { index: number; total: number }): Promise<void>;
  close(): void;
  dispose(): void;
}

interface Opts {
  modelsUrl: string;
  loader: GLTFLoader;
  onClose(): void;
  onStep(delta: 1 | -1): void;
}

/** Only `slots` is read by the equipment runtime. The viewer puts the item at the origin of its own scene. */
function origin(): SceneAnchors {
  const zero = new Vector3();
  return { smartboard: { position: zero, size: [1, 1] }, demoTable: zero, slots: { primary: zero.clone(), secondary: zero.clone() }, teacher: zero, student: zero, window: zero };
}

export function createDetail(o: Opts): Detail {
  const title = h('div', { class: 'detail-title' });
  const counter = h('span', { class: 'detail-count' });
  const canvas = h('canvas', { class: 'detail-canvas' });
  const status = h('div', { class: 'stage-status' });
  const waterBar = h('div', { class: 'water-bar', hidden: true });
  const toolbar = h('div', { class: 'toolbar' });
  const stage = h('div', { class: 'stage' }, canvas, waterBar, status, toolbar);

  const back = h('button', { class: 'btn', type: 'button', title: 'Back to the grid (Esc)' }, 'Grid');
  const prev = h('button', { class: 'btn icon', type: 'button', title: 'Previous (Left arrow)', 'aria-label': 'Previous item' }, '<');
  const next = h('button', { class: 'btn icon', type: 'button', title: 'Next (Right arrow)', 'aria-label': 'Next item' }, '>');
  back.addEventListener('click', o.onClose);
  prev.addEventListener('click', () => o.onStep(-1));
  next.addEventListener('click', () => o.onStep(1));

  const state = { wire: false, bounds: false, spin: false, explode: false };
  let current: CatalogEntry | null = null;
  let hovered: string | null = null;
  let picked: string | null = null;
  let ticket = 0;
  let opened = false;
  let gl: { renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera; controls: OrbitControls; runtime: EquipmentRuntime; free(): void } | null = null;
  let boundsHelper: Box3Helper | null = null;
  let raf = 0;

  const syncNode = () => {
    const runtime = gl?.runtime;
    if (!runtime) return;
    runtime.highlight(false, { slot: SLOT });
    // Pointer hover wins over the pinned node while it lasts.
    const node = hovered ?? picked;
    if (node) runtime.highlight(true, { slot: SLOT, node });
  };

  const panel = createPanel({
    onHoverNode(name) { hovered = name; syncNode(); },
    onPickNode(name, on) { picked = on ? name : null; syncNode(); },
    async onAction(id, off) {
      if (!gl) return false;
      const ok = (await gl.runtime.act?.(SLOT, id, { part: picked ?? undefined, params: off ? { off: true } : undefined })) ?? false;
      // Reset and assemble undo the toolbar toggles too.
      if (ok && (id === 'reset' || id === 'assemble')) { state.explode = false; press(explodeBtn, false); panel.setEffect('explode_parts', false); }
      return ok;
    },
    onToggleEffect(id, on) {
      if (!gl) return false;
      if (id === 'explode_parts') { setExplode(on, false); return true; }
      return gl.runtime.effect(id as EffectId, { slot: SLOT, on });
    },
  });

  const body = h('div', { class: 'detail-body' }, stage, panel.el);
  const el = h('div', { class: 'detail', hidden: true },
    h('div', { class: 'detail-head' }, back, title, counter, prev, next),
    body,
  );

  const btn = (label: string, tip: string, onClick: (b: HTMLButtonElement) => void, toggle = true) => {
    const b = h('button', { class: 'btn', type: 'button', title: tip, ...(toggle ? { 'aria-pressed': 'false' } : {}) }, label);
    b.addEventListener('click', () => onClick(b));
    toolbar.append(b);
    return b;
  };
  const press = (b: HTMLButtonElement, on: boolean) => b.setAttribute('aria-pressed', String(on));

  // Parts fly out to about half the item size, so pull the camera back to keep them in frame.
  const EXPLODE_DOLLY = 1.8;

  function setExplode(on: boolean, fromToolbar = true) {
    if (gl && on !== state.explode) {
      const { camera, controls } = gl;
      camera.position.sub(controls.target).multiplyScalar(on ? EXPLODE_DOLLY : 1 / EXPLODE_DOLLY).add(controls.target);
    }
    state.explode = on;
    press(explodeBtn, on);
    if (!gl || !current) return;
    if (current.effects.includes('explode_parts')) gl.runtime.effect('explode_parts', { slot: SLOT, on });
    else gl.runtime.explode(on ? 1 : 0, { slot: SLOT });
    if (fromToolbar) panel.setEffect('explode_parts', on);
  }

  function applyWire() {
    gl?.runtime.group.traverse((n) => {
      const m = n as Mesh;
      // Effect meshes (outline shells, labels) keep their look, only the model itself goes to wireframe.
      if (!m.isMesh || m.userData.noPick) return;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) (mat as { wireframe?: boolean }).wireframe = state.wire;
    });
  }

  function applyBounds(bounds: Box3 | null) {
    boundsHelper?.removeFromParent();
    boundsHelper?.dispose();
    boundsHelper = null;
    const holder = gl?.runtime.group.getObjectByName(`equipment_${SLOT}`);
    if (!state.bounds || !holder || !bounds) return;
    // Parented to the item so it follows scale, spin and the intro animation.
    boundsHelper = new Box3Helper(bounds, new Color('#a8c7fa'));
    holder.add(boundsHelper);
  }

  function setSpin(on: boolean) {
    state.spin = on;
    press(spinBtn, on);
    gl?.runtime.rotate(on, { slot: SLOT });
  }

  const explodeBtn = btn('Explode', 'Explode the parts', (b) => setExplode(b.getAttribute('aria-pressed') !== 'true'));
  const spinBtn = btn('Rotate', 'Spin the item', (b) => setSpin(b.getAttribute('aria-pressed') !== 'true'));
  const wireBtn = btn('Wireframe', 'Show wireframe', (b) => { state.wire = b.getAttribute('aria-pressed') !== 'true'; press(b, state.wire); applyWire(); });
  const boundsBtn = btn('Bounds', 'Show the bounding box', (b) => { state.bounds = b.getAttribute('aria-pressed') !== 'true'; press(b, state.bounds); applyBounds(lastBounds); });
  btn('Reset', 'Reset item, camera and toggles', () => { void reset(); }, false);
  let lastBounds: Box3 | null = null;

  function ensureGl() {
    if (gl) return gl;
    const renderer = new WebGLRenderer({ canvas, antialias: true });
    renderer.localClippingEnabled = true;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new Scene();
    const free = lightStudio(scene, renderer);
    const grid = new GridHelper(1.2, 24, 0x5f6368, 0x3c4043);
    scene.add(grid);
    const camera = new PerspectiveCamera(35, 1, 0.01, 20);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.52;
    const runtime = createEquipment({ anchors: origin(), modelsUrl: o.modelsUrl, loader: o.loader, goCamera() {} });
    scene.add(runtime.group);
    gl = { renderer, scene, camera, controls, runtime, free };
    // Handle for headless checks, like window.__explain in the classroom.
    if (import.meta.env.DEV) (window as unknown as { __viewer?: unknown }).__viewer = { runtime, camera, controls, renderer };
    new ResizeObserver(resize).observe(stage);
    return gl;
  }

  function resize() {
    if (!gl) return;
    const w = stage.clientWidth;
    const hgt = stage.clientHeight;
    if (!w || !hgt) return;
    gl.renderer.setSize(w, hgt, false);
    gl.camera.aspect = w / hgt;
    gl.camera.updateProjectionMatrix();
  }

  let last = 0;
  let time = 0;
  function loop() {
    raf = requestAnimationFrame(loop);
    if (!gl) return;
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    time += dt;
    gl.runtime.update(dt, time);
    gl.controls.update();
    gl.renderer.render(gl.scene, gl.camera);
  }

  function showWater(entry: CatalogEntry) {
    waterBar.replaceChildren();
    waterBar.hidden = entry.id !== WATER_CYCLE;
    if (waterBar.hidden) return;
    for (const [label, mode] of [['Sun', 'sun'], ['Rain', 'rain'], ['Cycle', 'all'], ['Reset', 'reset']] as const) {
      const b = h('button', { class: 'btn', type: 'button' }, label);
      b.addEventListener('click', () => gl?.runtime.waterCycle(mode));
      waterBar.append(b);
    }
  }

  async function reset() {
    state.wire = state.bounds = state.spin = state.explode = false;
    for (const b of [wireBtn, boundsBtn, spinBtn, explodeBtn]) press(b, false);
    if (current) await load(current);
  }

  async function load(entry: CatalogEntry) {
    const mine = ++ticket;
    const g = ensureGl();
    hovered = picked = null;
    state.explode = false;
    press(explodeBtn, false);
    g.runtime.reset();
    applyBounds(null);
    status.textContent = 'Loading...';
    status.hidden = false;
    showWater(entry);
    panel.show(entry, null);
    resize();

    let stats: ItemStats | null = null;
    let failure: string | undefined;
    try {
      const parsed = await loadGlb(`${o.modelsUrl}/equipment/${encodeURIComponent(entry.id)}.glb`, o.loader);
      stats = statsOf(parsed.scene, parsed.bytes);
    } catch (e) {
      failure = `Could not load ${entry.id}.glb: ${e instanceof Error ? e.message : String(e)}`;
    }
    if (mine !== ticket) return;
    panel.show(entry, stats, failure);
    if (!stats) { status.textContent = failure ?? 'Could not load'; return; }

    const shown = await g.runtime.showById(entry.id, SLOT);
    if (mine !== ticket) return;
    if (!shown) { status.textContent = 'The classroom loader could not show this item'; return; }
    status.hidden = true;
    panel.setActions(g.runtime.actions?.(SLOT) ?? []);

    // The classroom scales every item to fit its slot, so frame the scaled box.
    const fit = entry.displayScale ?? fitScale(stats.bounds.getSize(new Vector3()));
    const scaled = new Box3(stats.bounds.min.clone().multiplyScalar(fit), stats.bounds.max.clone().multiplyScalar(fit));
    g.camera.aspect = stage.clientWidth / Math.max(1, stage.clientHeight);
    const centre = frameBox(g.camera, scaled);
    g.controls.target.copy(centre);
    g.controls.minDistance = g.camera.position.distanceTo(centre) * 0.3;
    g.controls.maxDistance = g.camera.position.distanceTo(centre) * 4;
    g.controls.update();

    lastBounds = stats.bounds;
    applyBounds(lastBounds);
    g.runtime.rotate(state.spin, { slot: SLOT });
    applyWire();
  }

  return {
    el,
    isOpen: () => opened,
    async open(entry, pos) {
      opened = true;
      current = entry;
      el.hidden = false;
      title.textContent = entry.name;
      counter.textContent = `${pos.index >= 0 ? pos.index + 1 : '-'} / ${pos.total}`;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
      await load(entry);
    },
    close() {
      opened = false;
      ticket++;
      el.hidden = true;
      cancelAnimationFrame(raf);
      raf = 0;
      gl?.runtime.reset();
    },
    dispose() {
      cancelAnimationFrame(raf);
      if (!gl) return;
      gl.runtime.dispose();
      gl.controls.dispose();
      gl.free();
      gl.renderer.dispose();
    },
  };
}
