import { Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { measurePose } from './pose-metrics';
import { createRelaxedHands, MAX_BEND_DEG, MIN_BEND_DEG } from './relaxed-hands';

/** A root with one arm and four three-bone fingers per hand, every segment 3 cm long, pointing down the local y axis. */
function makeHands(midBendDeg: number) {
  const root = new Object3D();
  const add = (parent: Object3D, name: string, y: number) => {
    const o = new Object3D();
    o.name = name;
    o.position.set(0, y, 0);
    parent.add(o);
    return o;
  };
  for (const side of ['l', 'r']) {
    const upper = add(root, `upperarm_${side}`, 1.4);
    const lower = add(upper, `lowerarm_${side}`, -0.3);
    const hand = add(lower, `hand_${side}`, -0.25);
    for (const f of ['index', 'middle', 'ring', 'pinky']) {
      const b1 = add(hand, `${f}_01_${side}`, -0.08);
      const b2 = add(b1, `${f}_02_${side}`, -0.03);
      const b3 = add(b2, `${f}_03_${side}`, -0.03);
      b2.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), (midBendDeg * Math.PI) / 180);
      void b3;
    }
  }
  root.updateMatrixWorld(true);
  return root;
}

describe('relaxed hands', () => {
  it('curls a flat, straight hand into the relaxed range', () => {
    const root = makeHands(0);
    expect(measurePose(root).minFingerCurlDeg.l).toBeLessThan(1);
    createRelaxedHands(root).apply();
    const m = measurePose(root);
    expect(m.minFingerCurlDeg.l).toBeGreaterThan(MIN_BEND_DEG - 1);
    expect(m.minFingerCurlDeg.r).toBeGreaterThan(MIN_BEND_DEG - 1);
  });

  it('opens a closed fist to the relaxed range', () => {
    const root = makeHands(100);
    createRelaxedHands(root).apply();
    expect(measurePose(root).fingerCurlDeg.l).toBeLessThan(MAX_BEND_DEG + 1);
  });

  it('leaves a relaxed hand alone', () => {
    const root = makeHands(50);
    const before = root.getObjectByName('index_02_l')!.quaternion.clone();
    createRelaxedHands(root).apply();
    expect(root.getObjectByName('index_02_l')!.quaternion.angleTo(before)).toBeLessThan(1e-6);
  });
});

describe('pose metrics', () => {
  it('measures the upper arm against the torso', () => {
    const root = new Object3D();
    const mk = (name: string, x: number, y: number, parent: Object3D = root) => {
      const o = new Object3D();
      o.name = name;
      o.position.set(x, y, 0);
      parent.add(o);
      return o;
    };
    mk('pelvis', 0, 1);
    mk('spine_05', 0, 1.4);
    const up = mk('upperarm_l', 0.2, 1.4);
    mk('lowerarm_l', 0.3, -0.3, up); // 0.3 out, 0.3 down: 45 degrees
    root.updateMatrixWorld(true);
    expect(measurePose(root).upperArmDeg.l).toBeCloseTo(45, 3);
  });
});
