// Picks the shot for each line like a camera operator would (DS-11 to DS-14). Pure: time comes in as an argument and the
// move goes out through `go`, so the rules are tested without a scene.
import type { Shot } from '../lib/direction';
import type { Emotion } from '../lib/schema';

export const MIN_HOLD_MS = 2500;
// A shot that has run this long is swapped for a neighbouring one even if the rules would keep it.
export const LONG_HOLD_MS = 7000;
const MOVE_MIN_MS = 600;
const MOVE_MAX_MS = 1200;
const CUT_MS = 1;

/** How wide each shot is, 0 closest. Wider moves take longer, and only the tight shots get handheld drift. */
const SCALE: Record<Shot, number> = {
  face_closeup: 0, teacher_close: 1, object_closeup: 1, ots_board: 1, ots_tool: 1,
  front: 2, hero_angle: 2, lab_bench: 2, board_focus: 2,
  table: 3, board: 3, two_shot: 3, orbit_360: 3,
  student_pov: 4, wide: 4, overview: 5,
};

// Framings next to each other: same subject, small change of angle or size. The operator moves along these edges.
const NEXT_TO: Record<Shot, readonly Shot[]> = {
  wide: ['overview', 'two_shot', 'front', 'hero_angle'],
  overview: ['wide', 'two_shot', 'front'],
  two_shot: ['front', 'wide', 'overview', 'board_focus', 'ots_board', 'hero_angle', 'lab_bench'],
  front: ['two_shot', 'hero_angle', 'teacher_close', 'wide', 'face_closeup'],
  hero_angle: ['front', 'teacher_close', 'two_shot'],
  teacher_close: ['front', 'face_closeup', 'hero_angle', 'ots_board'],
  face_closeup: ['teacher_close', 'front'],
  board_focus: ['board', 'ots_board', 'two_shot'],
  board: ['board_focus', 'ots_board', 'two_shot'],
  ots_board: ['board_focus', 'board', 'teacher_close', 'two_shot'],
  table: ['lab_bench', 'ots_tool', 'object_closeup', 'two_shot'],
  lab_bench: ['table', 'object_closeup', 'ots_tool', 'two_shot'],
  ots_tool: ['table', 'lab_bench', 'object_closeup', 'teacher_close'],
  object_closeup: ['lab_bench', 'table', 'ots_tool'],
  student_pov: ['wide', 'front'],
  orbit_360: [],
};

// Where to cut when a shot has run long. A board shot gives way to the two-shot (teacher and board together), a teacher shot to
// the other angle on her, so the picture changes the way an operator would change it instead of swapping two board crops.
const RELIEF: Partial<Record<Shot, Shot>> = {
  board_focus: 'two_shot', ots_board: 'two_shot', board: 'two_shot', lab_bench: 'two_shot',
  front: 'hero_angle', hero_angle: 'front', teacher_close: 'front',
};

const STRONG_EMOTIONS: ReadonlySet<Emotion> = new Set(['amazed', 'enthusiastic', 'empathetic', 'warm_welcome', 'serious']);
const TEACHER_FACING: ReadonlySet<Shot> = new Set(['front', 'hero_angle', 'teacher_close', 'face_closeup']);

/** Steps between two framings along `NEXT_TO`, 0 for the same shot. */
export function shotDistance(from: Shot, to: Shot): number {
  if (from === to) return 0;
  const seen = new Set<Shot>([from]);
  let frontier: Shot[] = [from];
  for (let d = 1; frontier.length; d++) {
    const next: Shot[] = [];
    for (const s of frontier) {
      for (const n of NEXT_TO[s]) {
        if (n === to) return d;
        if (!seen.has(n)) {
          seen.add(n);
          next.push(n);
        }
      }
    }
    frontier = next;
  }
  return 9;
}

/** Seconds are not exposed on purpose: the scene's move is in milliseconds. */
export function moveMs(from: Shot, to: Shot): number {
  const wide = Math.abs(SCALE[from] - SCALE[to]) * 150;
  const far = shotDistance(from, to) > 1 ? 200 : 0;
  return Math.min(MOVE_MAX_MS, Math.max(MOVE_MIN_MS, MOVE_MIN_MS + wide + far));
}

/** Slight handheld drift on close shots only. */
export const hasDrift = (shot: Shot): boolean => SCALE[shot] <= 2 && shot !== 'lab_bench' && shot !== 'board_focus';
/** The teacher turns to the lens in these shots when she talks to the student. */
export const facesCamera = (shot: Shot): boolean => TEACHER_FACING.has(shot);

export interface LineShotContext {
  /** First line of the lesson. */
  first: boolean;
  /** First line of a beat or of an answer. The camera cuts here instead of moving. */
  cut: boolean;
  /** A shot the beat director asked for. */
  explicit?: Shot;
  emotion: Emotion;
  pointsAtBoard: boolean;
  /** The line runs equipment cues. */
  equipment?: { partCue: boolean; complex: boolean };
  /** The teacher changes zone on this line. */
  walking: boolean;
}

/** The shots the rules allow for a line, best first. Information beats mood: a demonstration is never framed on her face. */
export function candidates(ctx: LineShotContext): Shot[] {
  if (ctx.first) return ['two_shot', 'front'];
  if (ctx.equipment) {
    if (ctx.equipment.complex) return ['lab_bench', 'ots_tool'];
    return ctx.equipment.partCue ? ['ots_tool', 'object_closeup'] : ['object_closeup', 'lab_bench'];
  }
  if (ctx.pointsAtBoard) return ['board_focus', 'ots_board'];
  if (STRONG_EMOTIONS.has(ctx.emotion)) return ['teacher_close', 'face_closeup'];
  if (ctx.walking) return ['wide'];
  return ['front', 'hero_angle'];
}

export interface CameraOperatorDeps {
  go(shot: Shot, opts: { durationMs: number; drift: boolean }): void;
  /** False while the student holds a camera tab. The operator then does nothing (DS-13). */
  auto(): boolean;
}

export interface CameraOperator {
  /** Decide the shot for a line. `nowMs` is any monotonic clock, the same one `update` gets. */
  line(ctx: LineShotContext, nowMs: number): void;
  /** Applies a shot that had to wait for the minimum hold, and swaps a shot that has run too long. */
  update(nowMs: number): void;
  /** Auto was chosen again or Reframe was pressed: move to the shot the last line calls for. */
  reframe(nowMs: number): void;
  current(): Shot | undefined;
  /** The teacher should look into the lens. */
  looksAtCamera(): boolean;
  /** Forget the current shot, so the next line starts clean (new lesson). */
  reset(): void;
}

export function createCameraOperator(deps: CameraOperatorDeps): CameraOperator {
  let current: Shot | undefined;
  let since = 0;
  let pending: Shot | undefined;
  let lastCtx: LineShotContext | undefined;

  function move(shot: Shot, nowMs: number, cut: boolean) {
    const durationMs = cut || !current ? CUT_MS : moveMs(current, shot);
    current = shot;
    since = nowMs;
    pending = undefined;
    deps.go(shot, { durationMs, drift: hasDrift(shot) });
  }

  /** Stay when the current shot is still right, otherwise the nearest framing among the choices. */
  function choose(list: Shot[], nowMs: number): Shot {
    if (!current) return list[0]!;
    if (list.includes(current) && nowMs - since < LONG_HOLD_MS) return current;
    const others = list.filter((s) => s !== current);
    // Nothing else fits the line: a long hold is broken with a neighbouring framing so the picture does not sit still.
    if (others.length === 0) return NEXT_TO[current][0] ?? current;
    return others.reduce((best, s) => (shotDistance(current!, s) < shotDistance(current!, best) ? s : best), others[0]!);
  }

  function apply(shot: Shot, nowMs: number, cut: boolean) {
    if (shot === current) {
      pending = undefined;
      return;
    }
    if (cut || !current || nowMs - since >= MIN_HOLD_MS) move(shot, nowMs, cut);
    else pending = shot;
  }

  return {
    line(ctx, nowMs) {
      lastCtx = ctx;
      if (!deps.auto()) return;
      const shot = ctx.explicit ?? choose(candidates(ctx), nowMs);
      apply(shot, nowMs, ctx.cut);
    },

    update(nowMs) {
      if (!deps.auto() || !current) return;
      if (pending && nowMs - since >= MIN_HOLD_MS) {
        move(pending, nowMs, false);
        return;
      }
      // Only a rule choice is swapped on a long hold. A shot the director asked for stays as asked.
      if (!pending && lastCtx && !lastCtx.explicit && nowMs - since >= LONG_HOLD_MS) {
        const next = RELIEF[current] ?? choose(candidates(lastCtx), nowMs);
        if (next !== current) move(next, nowMs, false);
        else since = nowMs;
      }
    },

    reframe(nowMs) {
      if (!deps.auto()) return;
      const ctx = lastCtx;
      const shot = ctx ? (ctx.explicit ?? candidates({ ...ctx, first: false })[0]!) : 'two_shot';
      move(shot, nowMs, false);
    },

    current: () => current,
    looksAtCamera: () => (current ? facesCamera(current) : false),
    reset() {
      current = undefined;
      pending = undefined;
      lastCtx = undefined;
    },
  };
}
