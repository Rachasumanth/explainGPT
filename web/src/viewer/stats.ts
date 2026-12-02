import { Box3, Vector3, type Mesh, type Object3D } from 'three';
import { factsFromScene } from './checkall';

export interface ItemStats {
  bytes: number;
  triangles: number;
  vertices: number;
  /** Bounding box in metres at the glb's own scale. */
  bounds: Box3;
  size: [number, number, number];
  partNames: string[];
}

export function statsOf(scene: Object3D, bytes: number): ItemStats {
  let triangles = 0;
  let vertices = 0;
  scene.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const pos = m.geometry.getAttribute('position');
    vertices += pos?.count ?? 0;
    triangles += Math.floor((m.geometry.index?.count ?? pos?.count ?? 0) / 3);
  });
  const facts = factsFromScene(scene, bytes);
  const bounds = new Box3().setFromObject(scene);
  const size = bounds.isEmpty() ? [0, 0, 0] as [number, number, number] : (bounds.getSize(new Vector3()).toArray() as [number, number, number]);
  return { bytes, triangles, vertices, bounds, size, partNames: facts.partNames };
}

export function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function formatSize(size: readonly number[]): string {
  return `${size.map((d) => d.toFixed(3)).join(' x ')} m`;
}
