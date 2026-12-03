import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { SceneAnchors } from '../api';
import { createEquipment } from './manager';

const ids = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta'];
const row = (id: string) => ({
  id,
  name: `Thing ${id}`,
  parts: [1, 2, 3].map((n) => ({ id: `part_${n}`, label: `Part ${n}` })),
});

function setup() {
  const geometries = new Map<string, BoxGeometry>();
  const disposed = new Set<string>();
  const gates = new Map<string, () => void>();
  const loads: string[] = [];
  const loader = {
    async loadAsync(url: string) {
      const id = /\/([a-z]+)\.glb$/.exec(url)![1]!;
      loads.push(id);
      const gate = gates.get(id);
      if (gate) await new Promise<void>((r) => gates.set(id, r));
      const geometry = new BoxGeometry(1, 1, 1);
      geometry.addEventListener('dispose', () => disposed.add(id));
      geometries.set(id, geometry);
      const root = new Group();
      const part = new Mesh(geometry, new MeshStandardMaterial());
      part.name = 'part_1';
      root.add(part);
      return { scene: root, animations: [] };
    },
  } as unknown as GLTFLoader;
  const anchors = { slots: { primary: new Vector3(), secondary: new Vector3(1, 0, 0) } } as unknown as SceneAnchors;
  const eq = createEquipment({ anchors, modelsUrl: '/models', loader, goCamera: () => undefined });
  return { eq, disposed, loads, gates, geometries };
}

beforeEach(() => {
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ids.map(row) }));
});
afterEach(() => vi.unstubAllGlobals());

describe('equipment cache', () => {
  it('releases the geometry of the oldest objects once more than three are cached', async () => {
    const t = setup();
    await t.eq.ready;
    for (const id of ids) await t.eq.showById(id, 'primary');
    // Three objects are kept for the next time, the three before them are freed.
    expect([...t.disposed].sort()).toEqual(['alpha', 'beta', 'gamma']);
    expect(t.eq.current('primary')?.entry.id).toBe('zeta');
  });

  it('never frees the object that is on the table', async () => {
    const t = setup();
    await t.eq.ready;
    await t.eq.showById('alpha', 'primary');
    for (const id of ['beta', 'gamma', 'delta', 'epsilon']) await t.eq.showById(id, 'secondary');
    expect(t.disposed.has('alpha')).toBe(false);
    expect(t.eq.current('primary')?.entry.id).toBe('alpha');
  });

  it('loads an object again after it was freed', async () => {
    const t = setup();
    await t.eq.ready;
    for (const id of ids) await t.eq.showById(id, 'primary');
    await t.eq.showById('alpha', 'primary');
    expect(t.loads.filter((id) => id === 'alpha')).toHaveLength(2);
    expect(t.eq.current('primary')?.entry.id).toBe('alpha');
  });

  it('keeps a recently shown object cached and does not load it twice', async () => {
    const t = setup();
    await t.eq.ready;
    await t.eq.showById('alpha', 'primary');
    await t.eq.showById('beta', 'primary');
    await t.eq.showById('alpha', 'primary');
    expect(t.loads).toEqual(['alpha', 'beta']);
  });

  it('drops an object whose load finished after the table was cleared, and frees it when the cache is full', async () => {
    const t = setup();
    await t.eq.ready;
    t.gates.set('alpha', () => undefined);
    const slow = t.eq.showById('alpha', 'primary');
    // Let the load start, then clear the table: the answer for alpha is stale when it lands.
    await Promise.resolve();
    await Promise.resolve();
    t.eq.reset('primary');
    (t.gates.get('alpha') as () => void)();
    expect(await slow).toBeNull();
    expect(t.eq.current('primary')).toBeNull();
    for (const id of ['beta', 'gamma', 'delta', 'epsilon']) await t.eq.showById(id, 'primary');
    expect(t.disposed.has('alpha')).toBe(true);
  });

  it('frees the cache on dispose', async () => {
    const t = setup();
    await t.eq.ready;
    for (const id of ['alpha', 'beta']) await t.eq.showById(id, 'primary');
    t.eq.dispose();
    await Promise.resolve();
    await Promise.resolve();
    expect([...t.disposed].sort()).toEqual(['alpha', 'beta']);
  });
});
