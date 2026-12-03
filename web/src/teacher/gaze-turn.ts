// How a turn toward a look target is shared out over the body, the spine, the neck, the head and the eyes. Pure: angles in,
// angles out, so the limits are tested without a skeleton. Yaw is in radians, positive toward +x like the controller's own.

/** `face` looks at the student, the camera or the table. `glance` is a short look at the board while she keeps facing the class.
 * `board` is a held look: her body turns into an open stance and the rest of the turn is shared out. */
export type GazeMode = 'face' | 'glance' | 'board';

export interface GazeSplit {
  spine03: number;
  spine05: number;
  neck: number;
  head: number;
  /** What no bone can take. The eyes cover it, so the sum of all five fields is the turn that was asked for. */
  eyes: number;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Share of a turn each bone takes while the turn is small. The head leads, the spine follows a little. */
export const SHARES = { spine03: 0.15, spine05: 0.15, neck: 0.25, head: 0.45 } as const;

interface Limits {
  spine03: number;
  spine05: number;
  neck: number;
  head: number;
  /** Neck and head together, the angle of the head against the chest. */
  headOnChest: number;
}

// A held look keeps the head within 25 degrees of the chest and lets the spine twist for the rest. The limit here is 22: the
// layer turns about the vertical axis and a leaning chest reads a couple of degrees more against its own axis. A glance may
// swing the head further because it is over in a second and the spine stays put.
const LIMITS: Record<GazeMode, Limits> = {
  face: { spine03: rad(28), spine05: rad(28), neck: rad(22), head: rad(40), headOnChest: rad(22) },
  board: { spine03: rad(28), spine05: rad(28), neck: rad(22), head: rad(40), headOnChest: rad(22) },
  glance: { spine03: rad(8), spine05: rad(8), neck: rad(25), head: rad(40), headOnChest: rad(40) },
};

export const limitsOf = (mode: GazeMode): Readonly<Limits> => LIMITS[mode];

/** The open stance: her body turns toward the board this far, the chest still partly to the class. */
export const OPEN_STANCE_MAX = rad(65);
/** A target this far off her front is still reached without turning the body. */
const BODY_FREE_YAW = rad(30);

/** How far the body turns for a look `wanted` radians off the way she faces. Only a held board look turns it. */
export function bodyTurn(wanted: number, mode: GazeMode): number {
  if (mode !== 'board') return 0;
  return Math.sign(wanted) * Math.min(OPEN_STANCE_MAX, Math.max(0, Math.abs(wanted) - BODY_FREE_YAW));
}

/** Adds `amount` to the bones, equally, each up to its room. Returns what did not fit. */
function fill(values: number[], rooms: number[], amount: number): number {
  let left = amount;
  for (let pass = 0; pass < values.length && left > 1e-12; pass++) {
    const open = rooms.map((r, i) => (r - values[i]! > 1e-12 ? i : -1)).filter((i) => i >= 0);
    if (open.length === 0) break;
    const each = left / open.length;
    for (const i of open) {
      const add = Math.min(each, rooms[i]! - values[i]!);
      values[i]! += add;
      left -= add;
    }
  }
  return Math.max(0, left);
}

/**
 * Shares `rest` (what is left after the body turn) over the bones. The sum of the result is `rest`. `headRoom` is how much the
 * head may still turn against the chest, when the animation has already turned it some: it can only lower the mode's limit.
 */
export function splitTurn(rest: number, mode: GazeMode, headRoom = Infinity): GazeSplit {
  const sign = rest < 0 ? -1 : 1;
  const a = Math.abs(rest);
  const lim = { ...LIMITS[mode], headOnChest: Math.min(LIMITS[mode].headOnChest, Math.max(0, headRoom)) };
  let neck = Math.min(SHARES.neck * a, lim.neck);
  let head = Math.min(SHARES.head * a, lim.head);
  if (neck + head > lim.headOnChest) {
    const k = lim.headOnChest / (neck + head);
    neck *= k;
    head *= k;
  }
  const spines = [Math.min(SHARES.spine03 * a, lim.spine03), Math.min(SHARES.spine05 * a, lim.spine05)];
  let left = a - neck - head - spines[0]! - spines[1]!;
  // What the shares did not place goes to the spine first, then to the head and neck while they have room on the chest.
  left = fill(spines, [lim.spine03, lim.spine05], left);
  if (left > 1e-12) {
    const room = lim.headOnChest - neck - head;
    const pair = [head, neck];
    const extra = Math.min(left, Math.max(0, room));
    const rest2 = fill(pair, [lim.head, lim.neck], extra);
    head = pair[0]!;
    neck = pair[1]!;
    left = left - extra + rest2;
  }
  const split = { spine03: spines[0]!, spine05: spines[1]!, neck, head, eyes: Math.max(0, left) };
  return {
    spine03: sign * split.spine03,
    spine05: sign * split.spine05,
    neck: sign * split.neck,
    head: sign * split.head,
    eyes: sign * split.eyes,
  };
}

/**
 * The split for a turn when the animation has already turned the head `clipTwist` against the chest. The head never ends up
 * further than the limit from the chest: past it, the head is brought back toward the chest and the spine turns for it.
 */
export function splitWithClip(rest: number, mode: GazeMode, clipTwist: number): GazeSplit {
  const cap = LIMITS[mode].headOnChest;
  const excess = Math.abs(clipTwist) - cap;
  const pull = excess > 0 ? -Math.sign(clipTwist) * excess : 0;
  const after = clipTwist + pull;
  const need = rest - pull;
  const split = splitTurn(need, mode, cap - Math.sign(need) * after);
  // The head leads when it is brought back, like it does when it turns.
  const neckShare = SHARES.neck / (SHARES.neck + SHARES.head);
  return { ...split, neck: split.neck + pull * neckShare, head: split.head + pull * (1 - neckShare) };
}

export interface GazePlan {
  /** Yaw the body turns toward the target, on top of the way she faces. */
  body: number;
  split: GazeSplit;
}

/** `wanted` is the yaw of the target against the way she faces when the body has not turned. */
export function planGaze(wanted: number, mode: GazeMode): GazePlan {
  const body = bodyTurn(wanted, mode);
  return { body, split: splitTurn(wanted - body, mode) };
}

export const splitSum = (s: GazeSplit): number => s.spine03 + s.spine05 + s.neck + s.head + s.eyes;
/** The angle of the head against the chest. */
export const headOnChest = (s: GazeSplit): number => s.neck + s.head;

/** A target within this of straight behind her has no clear side. She keeps the side she was turning to. */
const BEHIND = rad(140);

/**
 * Turning toward something almost straight behind her would flip between left and right with every small change of the angle.
 * `side` is the last side (-1, 0 or 1). A target well to one side sets it, and a target near behind keeps it.
 */
export function latchSide(wanted: number, side: number): { wanted: number; side: number } {
  if (Math.abs(wanted) < BEHIND || side === 0) return { wanted, side: Math.sign(wanted) || side };
  return { wanted: side * Math.abs(wanted), side };
}
