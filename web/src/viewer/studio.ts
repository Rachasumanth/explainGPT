import {
  Box3, Color, DirectionalLight, PerspectiveCamera, PMREMGenerator, Scene, Sphere, Vector3, type Object3D, type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const STAGE_BG = '#1e1f20';

/** Neutral studio light: the room environment for fill and reflections, one key light for shape. */
export function lightStudio(scene: Scene, renderer: WebGLRenderer): () => void {
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.background = new Color(STAGE_BG);
  const key = new DirectionalLight(0xffffff, 1.4);
  key.position.set(1.5, 3, 2);
  scene.add(key);
  pmrem.dispose();
  return () => env.dispose();
}

/** Direction the camera looks from, a three-quarter view from the front and slightly above. */
export const VIEW_DIR = new Vector3(0.9, 0.65, 1.25).normalize();

/** Puts the camera on `dir` far enough that the bounding sphere of `box` fits the vertical and horizontal field of view. */
export function frameBox(camera: PerspectiveCamera, box: Box3, dir: Vector3 = VIEW_DIR, margin = 1.15): Vector3 {
  const sphere = box.getBoundingSphere(new Sphere());
  const vFov = (camera.fov * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const dist = (sphere.radius * margin) / Math.sin(Math.min(vFov, hFov) / 2);
  camera.position.copy(sphere.center).addScaledVector(dir, dist);
  camera.near = Math.max(dist / 100, 0.001);
  camera.far = dist * 20;
  camera.lookAt(sphere.center);
  camera.updateProjectionMatrix();
  return sphere.center;
}

export interface LoadedGlb { scene: Object3D; bytes: number }

/** Same fetch and parse path the check-all run uses, so the byte count is the real file size. */
export async function loadGlb(url: string, loader: GLTFLoader): Promise<LoadedGlb> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const gltf = await loader.parseAsync(buf, url.slice(0, url.lastIndexOf('/') + 1));
  return { scene: gltf.scene, bytes: buf.byteLength };
}
