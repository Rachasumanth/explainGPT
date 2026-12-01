// Where each piece of the classroom pack goes. Metres, Y up. The front wall (smartboard) is at z = -4.5
// and the students look towards -z. Pieces are authored facing +z, so rotY turns them to face into the room.
export const ROOM = { halfW: 4, halfD: 4.5, height: 3 };

const FRONT = 0;
const BACK = 180;
const LEFT = 90; // wall at x = -4, faces +x
const RIGHT = -90;

// static: merged into a few draw calls. Everything else keeps its own named node.
export function buildPieces() {
  const out = [];
  const add = (piece, x, y, z, rotY = 0, extra = {}) => out.push({ piece, pos: [x, y, z], rotY, ...extra });
  const { halfW, halfD } = ROOM;

  for (let ix = 0; ix < 8; ix++) for (let iz = 0; iz < 9; iz++) add('SM_RSG_VinylFloor', -3.5 + ix, 0, -4 + iz, 0, { static: true });
  for (let ix = 0; ix < 13; ix++) for (let iz = 0; iz < 15; iz++) add('SM_RSG_CeilingTile', -3.6 + ix * 0.6, ROOM.height, -4.2 + iz * 0.6, 0, { static: true, scale: 0.6 / 0.58 });
  for (const [x, z] of [[-2, -2.4], [2, -2.4], [-2, 1.2], [2, 1.2]]) add('SM_RSG_CeilingLightSeal', x, ROOM.height - 0.01, z, 0, { static: true });

  for (const x of [-3, -1, 1, 3]) add('SM_RSG_WallPanel', x, 0, -halfD, FRONT, { static: true });
  for (const x of [-3, -1, 1]) add('SM_RSG_WallPanel', x, 0, halfD, BACK, { static: true });
  add('SM_RSG_DoorWall', 3, 0, halfD, BACK, { static: true });
  add('SM_RSG_DoorFrame_Classroom', 3, 0, halfD, BACK, { static: true });
  add('SM_RSG_DoorLeaf', 3, 0, halfD, BACK, { static: true });
  add('SM_RSG_DoorHandleFront', 2.6, 1.0, halfD - 0.06, BACK, { static: true });

  for (const z of [-3.5, 0.5]) add('SM_RSG_WallPanel', -halfW, 0, z, LEFT, { static: true });
  for (const z of [-1.5, 2.5]) {
    add('SM_RSG_WindowWall', -halfW, 0, z, LEFT, { static: true });
    add('SM_RSG_Window', -halfW, 0.86, z, LEFT, { static: true });
  }
  add('SM_RSG_WallHalfPanel', -halfW, 0, 4, LEFT, { static: true });
  for (const z of [-3.5, -1.5, 0.5, 2.5]) add('SM_RSG_WallPanel', halfW, 0, z, RIGHT, { static: true });
  add('SM_RSG_WallHalfPanel', halfW, 0, 4, RIGHT, { static: true });

  for (const [x, z] of [[-halfW + 0.15, -halfD + 0.15], [halfW - 0.15, -halfD + 0.15], [-halfW + 0.15, halfD - 0.15], [halfW - 0.15, halfD - 0.15]]) add('SM_RSG_Pilaster', x, 0, z, 0, { static: true });

  // Student desks: three columns, three rows, two chairs each, everybody faces the front wall.
  const cols = [-2.6, 0, 2.6];
  const rows = [-0.2, 1.2, 2.6];
  rows.forEach((z, r) => cols.forEach((x, c) => {
    add('SM_RSG_DoubleDesk', x, 0, z, 0, { name: `desk_r${r}c${c}` });
    [-0.3, 0.3].forEach((dx, s) => add('SM_RSG_StudentChair', x + dx, 0, z + 0.88, 180, { name: `chair_r${r}c${c}_${s}` }));
  }));

  add('SM_RSG_TeacherDesk', 1.4, 0, -2.7, 180, { name: 'demo_table' });
  add('SM_RSG_TeacherDesk', 3.0, 0, -3.8, 180, { name: 'teacher_desk' });
  add('SM_RSG_Bookshelf', 3.4, 0, -0.5, RIGHT, { name: 'bookshelf_0' });
  add('SM_RSG_Bookshelf', 3.4, 0, 0.55, RIGHT, { name: 'bookshelf_1' });
  add('SM_RSG_FilingCabinet', 3.55, 0, 2.2, RIGHT, { name: 'filing_cabinet' });
  add('SM_RSG_CubbyStorage', -3.7, 0, 3.4, LEFT, { name: 'cubbies' });
  add('SM_RSG_CorkBoard', halfW - 0.03, 1.1, 1.6, RIGHT, { name: 'corkboard' });
  add('SM_RSG_Clock', -3.2, 2.25, -halfD + 0.1, FRONT, { name: 'clock' });
  add('SM_RSG_FireExtinguisher', 3.5, 0, halfD - 0.4, BACK, { name: 'extinguisher' });
  add('SM_RSG_ExitSign', 3, 2.3, halfD - 0.06, BACK, { name: 'exit_sign' });
  add('SM_RSG_Textbooks', 1.4, 0.8, -2.55, 20, { name: 'textbooks_prop' });
  add('SM_RSG_Backpack', -2.9, 0, 3.3, 30, { name: 'backpack_prop' });
  return out;
}

// Defaults for the scene config. Positions are for the web scene to use as its starting point.
export const ANCHORS = {
  smartboard: { position: [0, 1.75, -4.38], size: [3.6, 2.0] },
  demoTable: { position: [1.4, 0.8, -2.7], primarySlot: [1.15, 0.8, -2.7], secondarySlot: [1.75, 0.8, -2.7] },
  teacher: { position: [-0.9, 0, -3.2], facing: 'student' },
  student: { position: [0, 1.15, 3.2] },
  window: { position: [-3.9, 1.8, 0], direction: [1, -0.3, 0.2] },
  zones: {
    board: [-0.9, 0, -3.6],
    table: [0.4, 0, -3.1],
    center: [-0.4, 0, -1.6],
    door: [3, 0, 3.8],
  },
};
