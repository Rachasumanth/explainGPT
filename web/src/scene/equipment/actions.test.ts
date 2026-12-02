import { AnimationClip, BoxGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Object3D, QuaternionKeyframeTrack, Quaternion, Vector3, VectorKeyframeTrack } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { CatalogEntry, ObjectAction } from '../api';
import { COMMON_ACTIONS, createActionRunner, resolvePart, type ActionHost } from './actions';
import { createItem } from './item';

const own: ObjectAction[] = [
  { id: 'open', label: 'Open', description: 'Opens the lid.', parts: ['part_lid'], params: {}, durationSec: 1, loop: false, reversible: true },
  { id: 'burn', label: 'Burn', description: 'Starts a flame.', parts: ['part_body'], params: {}, durationSec: 0.5, loop: true, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_body' }, { id: 'glow_pulse', part: 'part_missing' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Clips the shell.', parts: ['part_shell'], params: { shell: ['part_shell'], axis: 'z' }, durationSec: 1, loop: false, reversible: true },
];

function fixture() {
  const model = new Group();
  const mk = (name: string, x: number) => {
    const part = new Group();
    part.name = name;
    part.position.set(x, 0, 0);
    part.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial()));
    return part;
  };
  const pivot = new Group();
  pivot.name = 'pivot_lid';
  pivot.position.set(0, 1, 0);
  const lid = mk('part_lid', 0);
  pivot.add(lid);
  model.add(mk('part_body', -2), mk('part_shell', 2), pivot);
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 1.2);
  const clip = new AnimationClip('act_open', 1, [
    new QuaternionKeyframeTrack('pivot_lid.quaternion', [0, 1], [0, 0, 0, 1, q.x, q.y, q.z, q.w]),
    new VectorKeyframeTrack('pivot_lid.position', [0, 1], [0, 1, 0, 0, 2, 0]),
  ]);
  const entry = { id: 'box', name: 'Box', family: 'box', tags: [], subjects: [], gradeBand: '3-5', nodes: ['part_body', 'part_shell', 'part_lid'], effects: [], parts: [{ id: 'part_body', label: 'Main body', description: '' }, { id: 'part_shell', label: 'Shell', description: '' }, { id: 'part_lid', label: 'Lid', description: '' }], actions: own } as CatalogEntry;
  const item = createItem('primary', entry, model, new Vector3(), [clip]);
  const started: string[] = [];
  const stopped: string[] = [];
  const host: ActionHost = {
    startEffect: (id, node) => { started.push(`${id}:${node ?? ''}`); return true; },
    stopEffects: (prefix, node) => { stopped.push(`${prefix}:${node ?? ''}`); return true; },
    stopAllEffects: () => { stopped.push('all'); },
  };
  return { item, runner: createActionRunner(item, host), started, stopped };
}

describe('resolvePart', () => {
  it('accepts a node name, a bare name and a label, and reports unknown ones', () => {
    const { item } = fixture();
    expect(resolvePart(item, 'part_lid')).toBe('part_lid');
    expect(resolvePart(item, 'lid')).toBe('part_lid');
    expect(resolvePart(item, 'Main body')).toBe('part_body');
    expect(resolvePart(item, undefined)).toBeUndefined();
    expect(resolvePart(item, 'wing')).toBeNull();
  });
});

describe('action runner', () => {
  it('lists the common actions first and then the object actions', () => {
    const { runner } = fixture();
    expect(runner.list().map((a) => a.id)).toEqual([...COMMON_ACTIONS.map((a) => a.id), 'open', 'burn', 'cutaway']);
  });

  it('rejects unknown actions and unknown parts without throwing', async () => {
    const { runner } = fixture();
    expect(await runner.run('teleport')).toBe(false);
    expect(await runner.run('highlight', { part: 'wing' })).toBe(false);
  });

  it('runs the common actions on any object', async () => {
    const { item, runner, started, stopped } = fixture();
    expect(await runner.run('highlight', { part: 'lid' })).toBe(true);
    expect(started).toContain('highlight_outline:part_lid');
    await runner.run('highlight', { part: 'lid', params: { off: true } });
    expect(stopped).toContain('highlight_outline:part_lid');
    runner.run('explode');
    expect(item.explode.target).toBe(1);
    runner.run('assemble');
    expect(item.explode.target).toBe(0);
    await runner.run('rotate', { params: { speed: 2 } });
    expect(item.spin).toEqual({ on: true, speed: 2 });
    await runner.run('label', { part: 'shell' });
    expect(started).toContain('label_pop:part_shell');
  });

  it('isolates one part and brings the rest back', async () => {
    const { item, runner } = fixture();
    await runner.run('isolate', { part: 'lid' });
    const visible = (name: string) => (item.parts.get(name)?.children[0] as Mesh).visible;
    expect(visible('part_lid')).toBe(true);
    expect(visible('part_body')).toBe(false);
    await runner.run('isolate', { params: { off: true } });
    expect(visible('part_body')).toBe(true);
  });

  it('plays an authored clip, resolves when it ends and keeps its end pose', async () => {
    const { item, runner } = fixture();
    const pivot = item.model.getObjectByName('pivot_lid') as Object3D;
    const done = vi.fn();
    const p = runner.run('open').then(done);
    expect(runner.active()).toContain('open');
    for (let i = 0; i < 12; i++) runner.update(0.1);
    await p;
    expect(done).toHaveBeenCalled();
    expect(pivot.position.y).toBeCloseTo(2, 1);
    expect(pivot.rotation.z).toBeCloseTo(1.2, 1);
  });

  it('runs an action backwards and then rests the nodes', async () => {
    const { item, runner } = fixture();
    const pivot = item.model.getObjectByName('pivot_lid') as Object3D;
    const first = runner.run('open');
    for (let i = 0; i < 12; i++) runner.update(0.1);
    await first;
    const back = runner.run('open', { params: { off: true } });
    for (let i = 0; i < 14; i++) runner.update(0.1);
    await back;
    expect(runner.active()).not.toContain('open');
    expect(pivot.position.y).toBeCloseTo(1, 2);
    expect(pivot.rotation.z).toBeCloseTo(0, 2);
  });

  it('starts catalog effects, skips the ones whose part is missing, and stops them on off', async () => {
    const { runner, started, stopped } = fixture();
    const p = runner.run('burn');
    runner.update(0.6);
    await p;
    expect(started).toContain('flame_flicker:part_body');
    expect(started).not.toContain('glow_pulse:part_missing');
    await runner.run('burn', { params: { off: true } });
    expect(stopped).toContain('flame_flicker:part_body');
    expect(runner.active()).not.toContain('burn');
  });

  it('cuts the shell with a clipping plane and restores the materials', async () => {
    const { item, runner } = fixture();
    const mat = (item.parts.get('part_shell')?.children[0] as Mesh).material as MeshStandardMaterial;
    const p = runner.run('cutaway');
    for (let i = 0; i < 14; i++) runner.update(0.1);
    await p;
    expect(mat.clippingPlanes).toHaveLength(1);
    expect(mat.side).toBe(DoubleSide);
    const off = runner.run('cutaway', { params: { off: true } });
    for (let i = 0; i < 20; i++) runner.update(0.1);
    await off;
    expect(mat.clippingPlanes).toBeNull();
  });

  it('resets everything to the first state', async () => {
    const { item, runner, stopped } = fixture();
    const pivot = item.model.getObjectByName('pivot_lid') as Object3D;
    runner.run('open');
    for (let i = 0; i < 12; i++) runner.update(0.1);
    runner.run('explode');
    await runner.run('rotate');
    await runner.run('reset');
    expect(pivot.position.y).toBeCloseTo(1, 5);
    expect(item.explode.target).toBe(0);
    expect(item.spin.on).toBe(false);
    expect(runner.active()).toEqual([]);
    expect(stopped).toContain('all');
  });

  it('does not hang when the render loop is paused', async () => {
    vi.useFakeTimers();
    const { runner } = fixture();
    const p = runner.run('open');
    await vi.advanceTimersByTimeAsync(2000);
    await expect(p).resolves.toBe(true);
    vi.useRealTimers();
  });
});
