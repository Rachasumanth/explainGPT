/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { ZONES } from '../lib/schema';
import { buildAnchors, buildZones, yawToward, type ClassroomLayout } from './config';
import { Vector3 } from 'three';
import { readFileSync } from 'node:fs';

const layout = JSON.parse(readFileSync(new URL('../../public/models/classroom/classroom.layout.json', import.meta.url), 'utf8')) as ClassroomLayout;

describe('zones', () => {
  const zones = buildZones(layout);

  it('has a spot for every schema zone', () => {
    for (const z of ZONES) expect(zones[z]).toBeDefined();
  });

  it('keeps every spot inside the room, on the floor', () => {
    for (const z of ZONES) {
      const p = zones[z].position;
      expect(p.y).toBe(0);
      expect(Math.abs(p.x)).toBeLessThan(layout.room.halfW);
      expect(Math.abs(p.z)).toBeLessThan(layout.room.halfD);
    }
  });

  it('orders left, centre and right along x', () => {
    expect(zones.board_left.position.x).toBeLessThan(zones.board_center.position.x);
    expect(zones.board_center.position.x).toBeLessThan(zones.board_right.position.x);
    expect(zones.table_left.position.x).toBeLessThan(zones.table_right.position.x);
  });

  it('home is the teacher anchor and faces the students (+z)', () => {
    expect(zones.home.position.toArray()).toEqual(layout.anchors.teacher.position);
    expect(Math.cos(zones.home.yaw)).toBeGreaterThan(0.9);
  });

  it('builds anchors as vectors', () => {
    const a = buildAnchors(layout);
    expect(a.slots.primary.x).toBeLessThan(a.slots.secondary.x);
    expect(a.smartboard.size).toEqual([3.6, 2]);
  });

  it('yaw 0 looks toward +z', () => {
    expect(yawToward(new Vector3(0, 0, 0), new Vector3(0, 0, 5))).toBe(0);
    expect(yawToward(new Vector3(0, 0, 0), new Vector3(5, 0, 0))).toBeCloseTo(Math.PI / 2);
  });
});
