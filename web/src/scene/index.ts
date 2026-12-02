import {
  ACESFilmicToneMapping, Clock, Color, Fog, Object3D, PerspectiveCamera, Scene, SRGBColorSpace, Vector2, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { ClassroomScene, CreateSceneOptions, FrameInfo, PickEvent } from './api';
import { createBoard } from './board/board';
import { createCameraDirector } from './camera';
import { buildAnchors, buildZones, type ClassroomLayout } from './config';
import { createEquipment } from './equipment/manager';
import { createLighting } from './lighting';
import { defaultLimits, initialQuality, stepQuality } from './quality';
import { loadTeacher } from './teacher';

export type { ClassroomScene, CreateSceneOptions } from './api';

export async function createClassroomScene(opts: CreateSceneOptions): Promise<ClassroomScene> {
  const modelsUrl = opts.modelsUrl ?? '/models';
  const animUrl = opts.animUrl ?? '/anim';
  const { container } = opts;

  const layout = (await (await fetch(`${modelsUrl}/classroom/classroom.layout.json`)).json()) as ClassroomLayout;
  const anchors = buildAnchors(layout);
  const zones = buildZones(layout);

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // Cutaways clip the skin of an object with a plane on its materials.
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';

  const limits = defaultLimits(window.devicePixelRatio || 1);
  const forced = Number(new URLSearchParams(location.search).get('pr'));
  let quality = initialQuality(limits);
  if (forced > 0) quality = { ...quality, pixelRatio: forced };
  const stats = { fps: 60, pixelRatio: quality.pixelRatio };

  const scene = new Scene();
  scene.background = new Color('#cfd8e3');
  scene.fog = new Fog('#cfd8e3', 14, 30);

  const camera = new PerspectiveCamera(50, 1, 0.05, 60);

  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(quality.pixelRatio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // Equipment glbs are meshopt compressed, the teacher and classroom are not.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const lights = createLighting(scene, anchors, layout.anchors.window.direction);

  const [classroom, teacher] = await Promise.all([
    loader.loadAsync(`${modelsUrl}/classroom/classroom.glb`),
    loadTeacher(loader, modelsUrl, animUrl, zones.home),
  ]);
  classroom.scene.traverse((o: Object3D) => {
    if ((o as { isMesh?: boolean }).isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  // The pack's stack of textbooks sits between the two equipment slots. The glb keeps the mesh names from the
  // pack, not the names in the layout file, so find it by name and position.
  classroom.scene.traverse((o) => {
    if (/textbook/i.test(o.name) && Math.hypot(o.position.x - anchors.demoTable.x, o.position.z - anchors.demoTable.z) < 0.6) o.visible = false;
  });
  scene.add(classroom.scene, teacher.root);

  const director = createCameraDirector(camera, renderer.domElement, { anchors, teacher: teacher.root.position }, 'wide');

  const board = createBoard(anchors, renderer.capabilities.getMaxAnisotropy());
  const equipment = createEquipment({ anchors, modelsUrl, loader, goCamera: (p) => { void director.go(p); } });
  scene.add(board.object, equipment.group);

  const frameCbs = new Set<(f: FrameInfo) => void>();
  const pickCbs = new Set<(e: PickEvent) => void>();

  const clock = new Clock();
  let time = 0;
  let sampleFrames = 0;
  let sampleTime = 0;
  let raf = 0;
  const tick = () => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.1);
    time += dt;
    sampleFrames++;
    sampleTime += dt;
    if (sampleTime >= 1) {
      stats.fps = sampleFrames / sampleTime;
      sampleFrames = 0;
      sampleTime = 0;
      if (!(forced > 0) && document.visibilityState === 'visible' && time > 4) {
        const next = stepQuality(quality, stats.fps, limits);
        if (next.pixelRatio !== quality.pixelRatio) { quality = next; resize(); }
        else quality = next;
      }
      stats.pixelRatio = quality.pixelRatio;
    }
    director.update(dt);
    teacher.update(dt);
    board.update(dt);
    equipment.update(dt, time);
    lights.update(dt);
    for (const cb of frameCbs) cb({ dt, time });
    renderer.render(scene, camera);
  };
  tick();

  // A click is a press and release that barely moved, so dragging the paused-orbit view does not pick.
  const dom = renderer.domElement;
  let down: { x: number; y: number; t: number } | null = null;
  const ndc = new Vector2();
  const toNdc = (e: PointerEvent) => {
    const r = dom.getBoundingClientRect();
    return ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e: PointerEvent) => {
    const d = down;
    down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5 || performance.now() - d.t > 700) return;
    const hit = equipment.pickAt(toNdc(e), camera);
    if (hit) for (const cb of pickCbs) cb(hit);
  };
  let lastHover = 0;
  const onHover = (e: PointerEvent) => {
    if (e.buttons || e.timeStamp - lastHover < 80) return;
    lastHover = e.timeStamp;
    dom.style.cursor = equipment.pickAt(toNdc(e), camera) ? 'pointer' : '';
  };
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointerup', onUp);
  dom.addEventListener('pointermove', onHover);

  return {
    renderer,
    scene,
    camera,
    teacher,
    anchors,
    zones,
    board,
    equipment,
    cameraDirector: director,
    setMood: (e) => lights.setMood(e),
    onFrame(cb) { frameCbs.add(cb); return () => { frameCbs.delete(cb); }; },
    onPick(cb) { pickCbs.add(cb); return () => { pickCbs.delete(cb); }; },
    stats,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointermove', onHover);
      director.dispose();
      equipment.dispose();
      board.dispose();
      renderer.dispose();
      dom.remove();
    },
  };
}
