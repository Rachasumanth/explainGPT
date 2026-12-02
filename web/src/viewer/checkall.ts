import { Box3, Mesh, Object3D, Vector3 } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CatalogEntry } from '../scene/api';
import { buildReport, failedLoad, resultFor, type FileFacts, type ItemResult, type Report } from './report';

export function factsFromScene(scene: Object3D, bytes: number): FileFacts {
  scene.updateMatrixWorld(true);
  const partNames: string[] = [];
  const meshVertexCounts: number[] = [];
  scene.traverse((o) => {
    if (o.name.startsWith('part_')) partNames.push(o.name);
    const m = o as Mesh;
    if (m.isMesh) meshVertexCounts.push(m.geometry.getAttribute('position')?.count ?? 0);
  });
  const box = new Box3().setFromObject(scene);
  const size = box.isEmpty() ? null : box.getSize(new Vector3()).toArray() as [number, number, number];
  return { bytes, partNames, meshVertexCounts, size };
}

function disposeScene(scene: Object3D) {
  scene.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose();
  });
}

export async function checkOne(entry: CatalogEntry, modelsUrl: string, loader: GLTFLoader, signal?: AbortSignal): Promise<ItemResult> {
  try {
    const res = await fetch(`${modelsUrl}/equipment/${encodeURIComponent(entry.id)}.glb`, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    // A missing file can come back as the dev server's index.html with status 200, which the loader rejects with a parse error.
    const gltf = await loader.parseAsync(buf, `${modelsUrl}/equipment/`).catch((e: unknown) => {
      throw new Error(`not a readable glb: ${e instanceof Error ? e.message : String(e)}`);
    });
    const result = resultFor(entry, factsFromScene(gltf.scene, buf.byteLength));
    disposeScene(gltf.scene);
    return result;
  } catch (e) {
    if (signal?.aborted) throw e;
    return failedLoad(entry.id, e);
  }
}

export interface CheckProgress { done: number; total: number; failures: number }

/** Loads each item with a small worker pool. Resolves with a report, or rejects with an AbortError when cancelled. */
export async function checkAll(
  entries: readonly CatalogEntry[],
  o: { modelsUrl: string; loader: GLTFLoader; concurrency?: number; signal?: AbortSignal; onProgress?(p: CheckProgress, last: ItemResult): void },
): Promise<{ report: Report; results: ItemResult[] }> {
  const results: ItemResult[] = new Array(entries.length);
  let next = 0;
  let done = 0;
  let failures = 0;
  const worker = async () => {
    while (next < entries.length) {
      const i = next++;
      const r = await checkOne(entries[i] as CatalogEntry, o.modelsUrl, o.loader, o.signal);
      results[i] = r;
      done++;
      if (!r.ok) failures++;
      o.onProgress?.({ done, total: entries.length, failures }, r);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, o.concurrency ?? 4) }, worker));
  return { report: buildReport(results), results };
}
