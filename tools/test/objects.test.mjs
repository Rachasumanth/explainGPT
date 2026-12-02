import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { actionEntry, COMMON_ACTIONS, catalogEntry } from '../equipment/catalog-schema.mjs';
import { loadConcepts } from '../equipment/concepts.mjs';
import { layout } from '../equipment/font.mjs';
import { createItem } from '../equipment/kit.mjs';
import { findObjectFiles, objectsDir } from '../equipment/output.mjs';
import { buildObject, displayScaleFor } from '../generate-equipment.mjs';
import { createIO } from '../lib/gltf-io.mjs';
import { checkConcepts } from '../validate-equipment.mjs';

const concepts = loadConcepts();

describe('concepts.json', () => {
  it('has 500 concepts, 120 hero objects and no repeated ids or names', () => {
    expect(checkConcepts(concepts)).toEqual([]);
  });

  it('names every object of the template lessons', () => {
    const src = readFileSync(new URL('../../web/src/lesson/template-data.ts', import.meta.url), 'utf8');
    const queries = [...src.matchAll(/equip: '([^']+)'/g)].map((m) => m[1]);
    expect(queries.length).toBeGreaterThan(8);
    const text = (c) => [c.name, ...c.aliases, c.id.replace(/_/g, ' ')].join(' | ').toLowerCase().replace(/'/g, '');
    for (const q of new Set(queries)) {
      const words = q.split(' ');
      const head = words[words.length - 1];
      expect(concepts.some((c) => text(c).includes(head.replace(/s$/, ''))), `no concept for "${q}"`).toBe(true);
    }
  });

  it('keeps every built object module tied to a concept', () => {
    expect(() => findObjectFiles(concepts)).not.toThrow();
    expect(objectsDir).toContain('objects');
  });
});

describe('stroke font', () => {
  it('lays out text with a width that grows with the string', () => {
    expect(layout('A').segs.length).toBeGreaterThan(1);
    expect(layout('AB').width).toBeGreaterThan(layout('A').width);
    expect(layout('   ').segs).toHaveLength(0);
  });
});

describe('kit', () => {
  it('builds text, bevelled and swept geometry with normals', () => {
    const b = createItem('t');
    for (const g of [b.G.text('N2', { size: 0.1 }), b.G.rbox(1, 1, 1, 0.1), b.G.rcyl(0.5, 1), b.G.sweep([[0, 0, 0], [0, 1, 0.2], [0, 2, 0]], (t) => 0.1 + t * 0.1), b.G.blob(1, { seed: 3 })]) {
      expect(g.attributes.position.count).toBeGreaterThan(8);
      expect(g.attributes.normal).toBeDefined();
    }
  });

  it('refuses to animate a node that carries a mesh', () => {
    const b = createItem('t');
    const p = b.part('a');
    const m = b.add(p, b.G.box(1, 1, 1), 'steel');
    expect(() => b.clip('x', [{ node: m, move: [[0, [0, 0, 0]], [1, [0, 1, 0]]] }])).toThrow(/has a mesh/);
  });

  it('gives a moving part a pivot at the hinge and keeps geometry in parent coordinates', () => {
    const b = createItem('t');
    const m = b.moving('door', b.root, { at: [1, 2, 0] });
    expect(m.pivot.getTranslation()).toEqual([1, 2, 0]);
    expect(m.part.getTranslation()).toEqual([-1, -2, 0]);
    expect(m.part.getName()).toBe('part_door');
  });

  it('names clips act_<id>', () => {
    const b = createItem('t');
    const m = b.moving('lid', b.root, { at: [0, 1, 0] });
    b.clip('open', [{ node: m.pivot, rotate: [[0, [0, 0, 0]], [1, [0, 0, 1]]] }]);
    expect(b.clips).toEqual(['act_open']);
    expect(b.doc.getRoot().listAnimations()[0].getName()).toBe('act_open');
  });
});

describe('catalog schema v2', () => {
  const action = { id: 'ignite', label: 'Ignite', description: 'Lights the engines.', parts: ['part_engine'], params: {}, durationSec: 1, loop: true, reversible: true, effects: [] };
  it('accepts an action and rejects a redefined common action', () => {
    expect(actionEntry.safeParse(action).success).toBe(true);
    expect(actionEntry.safeParse({ ...action, id: 'explode' }).success).toBe(false);
  });
  it('rejects unknown effect ids and extra fields', () => {
    expect(actionEntry.safeParse({ ...action, effects: [{ id: 'sparkle' }] }).success).toBe(false);
    expect(actionEntry.safeParse({ ...action, extra: 1 }).success).toBe(false);
  });
  it('knows the same common actions as the web runtime', () => {
    const src = readFileSync(new URL('../../web/src/scene/equipment/actions.ts', import.meta.url), 'utf8');
    const ids = [...src.matchAll(/common\('([a-z]+)'/g)].map((m) => m[1]);
    expect(ids.sort()).toEqual([...COMMON_ACTIONS].sort());
  });
  it('requires a one sentence description and a part list on an entry', () => {
    expect(catalogEntry.safeParse({ id: 'x' }).success).toBe(false);
  });
});

describe('generator', () => {
  it('fits tall and tiny objects to the slot', () => {
    expect(displayScaleFor([26, 52, 26])).toBeCloseTo(0.0125, 3);
    expect(displayScaleFor([1e-5, 1e-5, 1e-5])).toBeGreaterThan(1000);
  });

  it('builds the rocket twice to the same bytes (EC-10)', async () => {
    await MeshoptEncoder.ready;
    await MeshoptDecoder.ready;
    const io = createIO().registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
    const c = concepts.find((x) => x.id === 'rocket');
    const file = findObjectFiles(concepts).get('rocket');
    const a = await buildObject(c, file, io);
    const b = await buildObject(c, file, io);
    expect(Buffer.compare(Buffer.from(a.glb), Buffer.from(b.glb))).toBe(0);
    expect(a.entry.actions.map((x) => x.id)).toEqual(expect.arrayContaining(['ignite', 'liftoff', 'separate_stage']));
  }, 60000);
});
