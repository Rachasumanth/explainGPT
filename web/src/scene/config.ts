// Turns classroom.layout.json into the positions the rest of the scene uses.
// The json is the one place that says where things stand, the offsets below only spread zones around its anchors.
import { Vector3 } from 'three';
import type { SceneAnchors, SlotName, StageSpot, Zone } from './api';

type V3 = readonly [number, number, number];

export interface ClassroomLayout {
  room: { halfW: number; halfD: number; height: number };
  anchors: {
    smartboard: { position: V3; size: readonly [number, number] };
    demoTable: { position: V3; primarySlot: V3; secondarySlot: V3 };
    teacher: { position: V3; facing: string };
    student: { position: V3 };
    window: { position: V3; direction: V3 };
    zones: { board: V3; table: V3; center: V3; door: V3 };
  };
}

const v = (a: V3) => new Vector3(a[0], a[1], a[2]);

/** Gap between the edge of the board and the teacher standing beside it, so she does not cover the slide. */
const BOARD_SIDE_GAP = 0.4;
/** Offset of table_left / table_right from table_center. */
const TABLE_SPREAD = 0.55;

export function buildAnchors(layout: ClassroomLayout): SceneAnchors {
  const a = layout.anchors;
  return {
    smartboard: { position: v(a.smartboard.position), size: [a.smartboard.size[0], a.smartboard.size[1]] },
    demoTable: v(a.demoTable.position),
    slots: { primary: v(a.demoTable.primarySlot), secondary: v(a.demoTable.secondarySlot) } satisfies Record<SlotName, Vector3>,
    teacher: v(a.teacher.position),
    student: v(a.student.position),
    window: v(a.window.position),
  };
}

/** Heading about +Y that makes a +Z facing model look from `from` toward `to`. */
export function yawToward(from: Vector3, to: Vector3): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

export function buildZones(layout: ClassroomLayout): Record<Zone, StageSpot> {
  const z = layout.anchors.zones;
  const student = v(layout.anchors.student.position);
  const spot = (x: number, zz: number): StageSpot => {
    const position = new Vector3(x, 0, zz);
    // Standing spots face the class, with a slight turn toward the middle so nobody faces a wall.
    return { position, yaw: yawToward(position, new Vector3(student.x * 0.5, 0, student.z)) };
  };
  const boardX = layout.anchors.smartboard.position[0];
  const boardReach = layout.anchors.smartboard.size[0] / 2 + BOARD_SIDE_GAP;
  const tableX = z.table[0];
  return {
    home: { position: v(layout.anchors.teacher.position), yaw: yawToward(v(layout.anchors.teacher.position), student) },
    board_left: spot(boardX - boardReach, z.board[2]),
    board_center: spot(boardX, z.board[2]),
    board_right: spot(boardX + boardReach, z.board[2]),
    table_left: spot(tableX - TABLE_SPREAD, z.table[2]),
    table_center: spot(tableX, z.table[2]),
    table_right: spot(tableX + TABLE_SPREAD, z.table[2]),
    present_close: spot(z.center[0], z.center[2]),
  };
}
