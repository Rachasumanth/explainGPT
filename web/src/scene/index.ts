import {
  Box3, NeutralToneMapping, Clock, Color, Fog, type Mesh, Object3D, PerspectiveCamera, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { ClassroomScene, CreateSceneOptions, FrameInfo, PickEvent } from './api';
import { createBoard } from './board/board';
import { createCameraDirector, objectFrame } from './camera';
import { buildAnchors, buildZones, type ClassroomLayout } from './config';
import { createEquipment } from './equipment/manager';
import { createContactShadows } from './contact-shadows';
import { loadEnvironment, type Environment } from './environment';
import { createLighting, type FocusTarget } from './lighting';
import { isLightingPreset } from './lighting-presets';
import { tuneClassroomMaterials, tuneEquipmentMaterial, tuneTeacherMaterials } from './materials';
import { createPost, type Post } from './post';
import { defaultLimits, featuresOf, initialTier, stepTier, tierLabel } from './quality';
import { wallClockDt } from './frame-time';
import { profileFor, readDevice } from './device-profile';
import { createLoadProgress } from './load-progress';
import { loadTeacher } from './teacher';

export type { ClassroomScene, CreateSceneOptions } from './api';

const ENV_URL = '/env/small_empty_room_1_1k.hdr';
// Khronos PBR Neutral leaves base colours alone below about 0.8. ACES crushed the board's dark blue once the post chain
// tone mapped it (the board material opts out of tone mapping when rendering directly), and AgX washed the room out.
const TONE_MAPPING = NeutralToneMapping;

export async function createClassroomScene(opts: CreateSceneOptions): Promise<ClassroomScene> {
  const modelsUrl = opts.modelsUrl ?? '/models';
  const animUrl = opts.animUrl ?? '/anim';
  const { container } = opts;

  // Start-up progress for the loading note. The two glb files are most of the bytes (RS-10).
  const progress = createLoadProgress({ layout: 0.02, classroom: 0.42, teacher: 0.4, env: 0.12, post: 0.04 }, (f) => opts.onProgress?.(f));
  const layout = (await (await fetch(`${modelsUrl}/classroom/classroom.layout.json`)).json()) as ClassroomLayout;
  progress.done('layout');
  const anchors = buildAnchors(layout);
  const zones = buildZones(layout);

  // Edges are anti-aliased by the multisampled post target and SMAA, the canvas itself does not need MSAA.
  const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = TONE_MAPPING;
  renderer.toneMappingExposure = 1.0;
  // Cutaways clip the skin of an object with a plane on its materials.
  renderer.localClippingEnabled = true;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';

  // RS-8: a phone or a weak tablet starts in the low tier. The adaptive steps still run from there, down and up.
  const profile = profileFor(readDevice());
  const limits = { ...defaultLimits(window.devicePixelRatio || 1), max: profile.maxPixelRatio };
  const params = new URLSearchParams(location.search);
  const forcedRatio = Number(params.get('pr'));
  const forcedTier = params.has('tier') ? Number(params.get('tier')) : NaN;
  // Screenshots and tests pin the quality, so what they show does not depend on how fast the machine is.
  const forced = forcedRatio > 0 || Number.isFinite(forcedTier);
  let quality = { ...initialTier(limits, Number.isFinite(forcedTier) ? forcedTier : profile.startLevel), pixelRatio: profile.startPixelRatio };
  if (forcedRatio > 0) quality = { ...quality, pixelRatio: forcedRatio };
  const stats = { fps: 60, pixelRatio: quality.pixelRatio, tier: tierLabel(quality, limits) };

  const scene = new Scene();
  scene.background = new Color('#cfd8e3');
  scene.fog = new Fog('#cfd8e3', 14, 30);

  const camera = new PerspectiveCamera(50, 1, 0.05, 60);

  let post: Post | null = null;
  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(quality.pixelRatio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    post?.setSize(w, h, quality.pixelRatio);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // Equipment glbs are meshopt compressed, the teacher and classroom are not.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const loadAsync = loader.loadAsync.bind(loader);
  loader.loadAsync = (url, onProgress) =>
    loadAsync(url, (e) => {
      const file = /classroom\.glb/.test(url) ? 'classroom' : /teacher\.glb/.test(url) ? 'teacher' : '';
      if (file) progress.report(file, e.loaded, e.total);
      onProgress?.(e);
    });

  // Where the camera looks decides what the rig lights. Positions are read live, the teacher walks.
  const chest = new Vector3();
  const focusTargets: FocusTarget[] = [];
  const lights = createLighting(scene, renderer, () => focusTargets);

  // From the room centre toward the window, in the angle convention of the equirect lookup.
  const windowAzimuth = Math.atan2(anchors.window.z, anchors.window.x);
  // A missing HDRI must not stop the lesson: the scene falls back to flat ambient light and the status says so.
  const envPromise: Promise<Environment | null> = loadEnvironment(renderer, `${ENV_URL}`, windowAzimuth)
    .catch((e) => {
      console.warn('environment failed to load', e instanceof Error ? e.message : e);
      return null;
    })
    .finally(() => progress.done('env'));

  const [classroom, teacher, env] = await Promise.all([
    loader.loadAsync(`${modelsUrl}/classroom/classroom.glb`).then((g) => (progress.done('classroom'), g)),
    loadTeacher(loader, modelsUrl, animUrl, zones.home).then((t) => (progress.done('teacher'), t)),
    envPromise,
  ]);
  if (env) {
    scene.environment = env.texture;
    scene.environmentRotation.y = env.rotationY;
    scene.environmentIntensity = 1;
  } else {
    lights.setFallbackAmbient(0.9);
  }
  lights.setWindowMaterials(tuneClassroomMaterials(classroom.scene));
  tuneTeacherMaterials(teacher.root);
  // The key lamp sits outside the room, so a shell that casts shadows would black the room out and leak light along its seams.
  // Walls, floor, ceiling, doors and windows (pack prefix A) only receive. Furniture and props cast.
  classroom.scene.traverse((o: Object3D) => {
    if ((o as { isMesh?: boolean }).isMesh) { o.castShadow = !/^A\d/.test(o.name); o.receiveShadow = true; }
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

  focusTargets.push(
    { point: chest, radius: 1.3 },
    { point: new Vector3(anchors.demoTable.x, anchors.demoTable.y + 0.3, anchors.demoTable.z), radius: 0.9 },
    { point: anchors.smartboard.position, radius: 2.4 },
  );

  const contact = createContactShadows(scene, [
    { size: 2.2, reach: 0.55, darkness: 1.6, opacity: 0.75, active: () => true, centre: (o) => { o.x = teacher.root.position.x; o.y = teacher.root.position.y; o.z = teacher.root.position.z; } },
    {
      size: 1.7, reach: 0.6, darkness: 1.6, opacity: 0.7,
      active: () => equipment.group.children.some((c) => c.visible),
      centre: (o) => { o.x = anchors.demoTable.x; o.y = anchors.demoTable.y; o.z = anchors.demoTable.z; },
    },
  ], featuresOf(quality.level).contactSize);
  const casters = [teacher.root, equipment.group];

  // Items bring their own cloned materials, so tune each one the first time it shows up under the group.
  const tuned = new WeakSet<object>();
  let seenItems = '';
  const tuneNewEquipment = () => {
    const sig = equipment.group.children.map((c) => c.id).join(',');
    if (sig === seenItems) return;
    seenItems = sig;
    equipment.group.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!tuned.has(m)) { tuned.add(m); tuneEquipmentMaterial(m); }
      }
    });
  };

  try {
    // `?post=0` renders straight to the canvas, to tell post-processing problems from lighting problems.
    if (params.get('post') === '0') throw new Error('post disabled by url');
    post = createPost(renderer, scene, camera, Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), quality.pixelRatio);
  } catch (e) {
    // Plain rendering still works without the chain, only with less depth and no anti-aliasing.
    console.warn('post processing unavailable', e instanceof Error ? e.message : e);
    post = null;
  }
  progress.done('post');
  const applyTier = () => {
    const f = featuresOf(quality.level);
    post?.setFeatures(f);
    lights.setShadowSize(f.shadowSize);
    contact.setResolution(f.contactSize);
    stats.tier = tierLabel(quality, limits);
  };
  applyTier();

  const frameCbs = new Set<(f: FrameInfo) => void>();
  const pickCbs = new Set<(e: PickEvent) => void>();

  const clock = new Clock();
  let time = 0;
  let sampleFrames = 0;
  let sampleTime = 0;
  let raf = 0;
  let frameFailures = 0;
  const guarded = (step: () => void) => {
    try {
      step();
    } catch (e) {
      // Named once in a while, not on every frame, so a broken step does not bury the console.
      if (frameFailures++ % 300 === 0) console.error('frame step failed', e instanceof Error ? e.name : 'error');
    }
  };
  const tick = () => {
    raf = requestAnimationFrame(tick);
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.1);
    // Board wipes, camera moves, object actions and her walk last their wall-clock time. The clamped dt would stretch them several times over at a low frame rate.
    const wallDt = wallClockDt(rawDt);
    time += dt;
    sampleFrames++;
    sampleTime += dt;
    if (sampleTime >= 1) {
      stats.fps = sampleFrames / sampleTime;
      sampleFrames = 0;
      sampleTime = 0;
      if (!forced && document.visibilityState === 'visible' && time > 4) {
        const next = stepTier(quality, stats.fps, limits);
        const ratioChanged = next.pixelRatio !== quality.pixelRatio;
        const levelChanged = next.level !== quality.level;
        quality = next;
        if (ratioChanged) resize();
        if (levelChanged) applyTier();
      }
      stats.pixelRatio = quality.pixelRatio;
      stats.tier = tierLabel(quality, limits);
    }
    // One update that throws must not skip the draw below, or the stage freezes on its last picture for good (PR-7).
    guarded(() => director.update(wallDt));
    guarded(() => teacher.update(wallDt));
    guarded(() => board.update(wallDt));
    guarded(() => equipment.update(wallDt, time));
    for (const cb of frameCbs) guarded(() => cb({ dt: wallDt, time }));
    chest.set(teacher.root.position.x, teacher.root.position.y + 1.3, teacher.root.position.z);
    // A collapsed or hidden stage has no size, so drawing would only cost battery.
    if (container.clientHeight < 8 || container.clientWidth < 8) return;
    tuneNewEquipment();
    lights.update(dt, camera);
    contact.update(renderer, scene, casters);
    if (post) post.render(dt);
    else renderer.render(scene, camera);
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
    objectFrame: () => {
      const box = new Box3();
      for (const c of equipment.group.children) if (c.visible) box.expandByObject(c);
      return box.isEmpty() ? null : objectFrame(camera, box, teacher.root.position);
    },
    setMood: (e) => lights.setMood(e),
    setLighting: (p) => { if (isLightingPreset(p)) lights.setPreset(p); },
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
      post?.dispose();
      contact.dispose();
      lights.dispose();
      env?.dispose();
      equipment.dispose();
      board.dispose();
      renderer.dispose();
      dom.remove();
    },
  };
}
