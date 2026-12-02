import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { applyOrbit, clampOrbit, easeInOutCubic, ORBIT_LIMITS, ORBIT_SPEED, PRESETS, presetPose, SHOTS } from './camera';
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

  it('every shot of the shot menu stays inside the room, looks ahead and follows the teacher where it should', () => {
    expect(SHOTS).toHaveLength(8);
    for (const teacher of [anchors.teacher, new Vector3(-2.2, 0, -3.6), new Vector3(1.4, 0, -3.1)]) {
      for (const p of SHOTS) {
        const pose = presetPose(p, { anchors, teacher });
        expect(Math.abs(pose.position.x), `${p} x`).toBeLessThan(4);
        expect(pose.position.z, `${p} z`).toBeLessThan(4.5);
        expect(pose.position.z, `${p} z`).toBeGreaterThan(-4.4);
        expect(pose.position.y).toBeGreaterThan(0.5);
        expect(pose.position.y).toBeLessThan(3);
        expect(pose.target.distanceTo(pose.position)).toBeGreaterThan(1);
      }
    }
    const a = presetPose('face_closeup', { anchors, teacher: new Vector3(0, 0, -3) });
    const b = presetPose('face_closeup', { anchors, teacher: new Vector3(1, 0, -3) });
    expect(b.target.x - a.target.x).toBeCloseTo(1);
  });

  it('face_closeup is tighter than teacher_close', () => {
    const ctx = { anchors, teacher: anchors.teacher };
    expect(presetPose('face_closeup', ctx).fov).toBeLessThan(presetPose('teacher_close', ctx).fov);
    expect(presetPose('face_closeup', ctx).position.distanceTo(anchors.teacher)).toBeLessThan(presetPose('teacher_close', ctx).position.distanceTo(anchors.teacher));
  });

  it('orbit_360 circles the teacher over time without leaving the room', () => {
    const at = (t: number) => presetPose('orbit_360', { anchors, teacher: anchors.teacher, time: t });
    const seen = new Set<string>();
    for (let t = 0; t < (2 * Math.PI) / ORBIT_SPEED; t += 0.5) {
      const pose = at(t);
      seen.add(pose.position.toArray().map((n) => n.toFixed(1)).join());
      expect(Math.abs(pose.position.x)).toBeLessThan(4);
      expect(pose.position.z).toBeGreaterThan(-4.4);
      expect(pose.position.z).toBeLessThan(4.5);
      expect(pose.target.x).toBeCloseTo(anchors.teacher.x);
    }
    expect(seen.size).toBeGreaterThan(8);
    expect(at(0).position.z).toBeGreaterThan(anchors.teacher.z);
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

describe('director shots', () => {
  it('front and object_closeup stay inside the room and look at the teacher and the primary slot', () => {
    for (const teacher of [anchors.teacher, new Vector3(-2.2, 0, -3.6), new Vector3(1.4, 0, -3.1)]) {
      const front = presetPose('front', { anchors, teacher });
      expect(Math.abs(front.position.x)).toBeLessThan(4);
      expect(front.position.z).toBeLessThan(4.5);
      expect(front.target.x).toBeCloseTo(teacher.x);
      expect(front.position.x).toBeCloseTo(teacher.x);
    }
    const close = presetPose('object_closeup', { anchors, teacher: anchors.teacher });
    expect(close.target.x).toBeCloseTo(anchors.slots.primary.x);
    expect(close.position.distanceTo(close.target)).toBeGreaterThan(0.9);
    expect(close.position.distanceTo(close.target)).toBeLessThan(1.6);
    expect(close.position.y).toBeGreaterThan(anchors.slots.primary.y);
  });
});

describe('over the shoulder shots (DS-20)', () => {
  const horizontalAngle = (from: Vector3, aim: Vector3, at: Vector3) => {
    const a = Math.atan2(aim.x - from.x, -(aim.z - from.z));
    const b = Math.atan2(at.x - from.x, -(at.z - from.z));
    return ((b - a) * 180) / Math.PI;
  };

  it('keeps her inside the frame, behind the camera line to the board or table, wherever she stands', () => {
    for (const x of [-2.2, -0.9, 0, 1.4, 2.2]) {
      const teacher = new Vector3(x, 0, -3.6);
      for (const shot of ['ots_board', 'ots_tool'] as const) {
        const pose = presetPose(shot, { anchors, teacher });
        expect(Math.abs(horizontalAngle(pose.position, pose.target, teacher)), `${shot} at ${x}`).toBeLessThan(24);
        const away = Math.hypot(pose.position.x - teacher.x, pose.position.z - teacher.z);
        expect(away, `${shot} is close behind her`).toBeLessThan(2.8);
        expect(away, `${shot} is not on top of her`).toBeGreaterThan(0.5);
        expect(Math.abs(pose.position.x)).toBeLessThan(4);
      }
    }
  });

  it('looks at the board for the board shot and at the table for the tool shot', () => {
    const board = presetPose('ots_board', { anchors, teacher: anchors.teacher });
    expect(board.target.z).toBeCloseTo(anchors.smartboard.position.z);
    const tool = presetPose('ots_tool', { anchors, teacher: anchors.teacher });
    // Between her and the item in the primary slot.
    expect(tool.target.x).toBeGreaterThan(anchors.teacher.x);
    expect(tool.target.x).toBeLessThan(anchors.slots.primary.x);
  });

  it('mirrors with the side she stands on', () => {
    const left = presetPose('ots_board', { anchors, teacher: new Vector3(-1.5, 0, -3.6) });
    const right = presetPose('ots_board', { anchors, teacher: new Vector3(1.5, 0, -3.6) });
    expect(left.position.x - -1.5).toBeCloseTo(-(right.position.x - 1.5));
    // Past the table she is on its other side, and the camera follows her there.
    const beyond = presetPose('ots_tool', { anchors, teacher: new Vector3(2.4, 0, -3.2) });
    const before = presetPose('ots_tool', { anchors, teacher: new Vector3(0.4, 0, -3.2) });
    expect(beyond.position.x).toBeGreaterThan(2.4);
    expect(before.position.x).toBeLessThan(0.4);
  });
});

