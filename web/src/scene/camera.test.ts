import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { applyOrbit, clampOrbit, easeInOutCubic, ORBIT_LIMITS, PRESETS, presetPose } from './camera';
import type { SceneAnchors } from './api';

const anchors: SceneAnchors = {
  smartboard: { position: new Vector3(0, 1.75, -4.38), size: [3.6, 2] },
  demoTable: new Vector3(1.4, 0.8, -2.7),
  slots: { primary: new Vector3(1.15, 0.8, -2.7), secondary: new Vector3(1.75, 0.8, -2.7) },
  teacher: new Vector3(-0.9, 0, -3.2),
  student: new Vector3(0, 1.15, 3.2),
  window: new Vector3(-3.9, 1.8, 0),
};

describe('camera presets', () => {
  it('every preset stays inside the room and looks at something in front of it', () => {
    for (const p of PRESETS) {
      const pose = presetPose(p, { anchors, teacher: anchors.teacher });
      expect(Math.abs(pose.position.x)).toBeLessThan(4);
      expect(Math.abs(pose.position.z)).toBeLessThan(4.5);
      expect(pose.position.y).toBeGreaterThan(0.5);
      expect(pose.position.y).toBeLessThan(3);
      expect(pose.target.distanceTo(pose.position)).toBeGreaterThan(1);
    }
  });

  it('teacher_close follows the teacher', () => {
    const a = presetPose('teacher_close', { anchors, teacher: new Vector3(0, 0, -3) });
    const b = presetPose('teacher_close', { anchors, teacher: new Vector3(1, 0, -3) });
    expect(b.target.x - a.target.x).toBeCloseTo(1);
  });

  it('student_pov sits at the student anchor', () => {
    expect(presetPose('student_pov', { anchors, teacher: anchors.teacher }).position.toArray()).toEqual([0, 1.15, 3.2]);
  });
});

describe('easing and orbit', () => {
  it('eases from 0 to 1 and is symmetric', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(0.25) + easeInOutCubic(0.75)).toBeCloseTo(1);
  });

  it('clamps the orbit', () => {
    const o = clampOrbit({ yaw: 5, pitch: -5 });
    expect(o.yaw).toBe(ORBIT_LIMITS.yaw);
    expect(o.pitch).toBe(-ORBIT_LIMITS.pitch);
  });

  it('orbit keeps the distance to the target', () => {
    const pos = new Vector3(2, 1.7, 3);
    const target = new Vector3(0, 1.2, -3);
    const out = applyOrbit(pos, target, { yaw: 0.2, pitch: 0.1 });
    expect(out.distanceTo(target)).toBeCloseTo(pos.distanceTo(target), 5);
    expect(out.equals(pos)).toBe(false);
  });

  it('zero orbit leaves the camera where it is', () => {
    const pos = new Vector3(2, 1.7, 3);
    expect(applyOrbit(pos, new Vector3(0, 1, 0), { yaw: 0, pitch: 0 }).distanceTo(pos)).toBeCloseTo(0, 8);
  });
});
