// Picks the shot for each line like a camera operator would (DS-11 to DS-14, DS-18 to DS-20). Pure: time comes in as an
// argument, chance comes in as `random`, and the move goes out through `go`, so the rules are tested without a scene.
import type { Shot } from '../lib/direction';
import type { Emotion } from '../lib/schema';

export const MIN_HOLD_MS = 2500;
const MOVE_MIN_MS = 600;
const MOVE_MAX_MS = 1200;
// Moving in on the same subject is slow enough to read as a push-in, not as a change of shot.
export const PUSH_IN_MIN_MS = 1800;
export const PUSH_IN_MAX_MS = 3200;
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

// What a shot is about. Changing the subject is a change of picture and may cut. Staying on the subject is a move of the
// same picture, and an operator pushes in or lets it drift instead of cutting.
export type Subject = 'teacher' | 'board' | 'object' | 'room' | 'student';
const SUBJECT: Record<Shot, Subject> = {
  front: 'teacher', hero_angle: 'teacher', teacher_close: 'teacher', face_closeup: 'teacher',
  board_focus: 'board', ots_board: 'board', board: 'board',
  table: 'object', lab_bench: 'object', ots_tool: 'object', object_closeup: 'object',
  two_shot: 'room', wide: 'room', overview: 'room', orbit_360: 'room',
  student_pov: 'student',
};
export const subjectOf = (shot: Shot): Subject => SUBJECT[shot];

// Where a long board or table shot gives way to: the two-shot, teacher and board together. Teacher shots do not use this
// table, they vary by `nextOnTeacher` so two framings of her never swap back and forth.
const RELIEF: Partial<Record<Shot, Shot>> = { board_focus: 'two_shot', ots_board: 'two_shot', board: 'two_shot', lab_bench: 'two_shot' };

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

/** A slow move toward a tighter framing of the same subject. Wider steps take longer. */
export function pushInMs(from: Shot, to: Shot): number {
  const steps = Math.max(0, SCALE[from] - SCALE[to]);
  return Math.min(PUSH_IN_MAX_MS, PUSH_IN_MIN_MS + steps * 450);
}

/** How long the camera takes from one shot to another when it does not cut. */
export function travelMs(from: Shot, to: Shot): number {
  if (SUBJECT[from] === SUBJECT[to]) return SCALE[to] < SCALE[from] ? pushInMs(from, to) : Math.max(1000, moveMs(from, to));
  return moveMs(from, to);
}

export interface HoldPlan {
  /** The shot stays at least this long unless the picture has to change. */
  holdMs: number;
  /** ... and at least this many lines. */
  holdLines: number;
}

/**
 * How long the next shot is held. An ordinary shot runs 3 to 5 s and one line in three or four holds across two or
 * three lines, so the cuts do not fall on a beat. A key moment holds longer.
 */
export function planHold(key: boolean, random: () => number): HoldPlan {
  if (key) return { holdMs: 6000 + random() * 3000, holdLines: random() < 0.4 ? 3 : 2 };
  const r = random();
  return { holdMs: 3000 + random() * 2000, holdLines: r < 0.55 ? 1 : r < 0.9 ? 2 : 3 };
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
  /** The line is about the board: she points at it or a bullet is highlighted. */
  pointsAtBoard: boolean;
  /** She turns her back to the class to face the board (point_board gesture or look: board). Otherwise the board shot is square on. */
  turnsToBoard?: boolean;
  /** The line runs equipment cues. `leans` means she leans toward the table (point_equipment gesture or look: equipment). */
  equipment?: { partCue: boolean; complex: boolean; leans?: boolean };
  /** The teacher changes zone on this line. */
  walking: boolean;
}

/**
 * The shot that stands in for `shot` while she is still walking. A shoulder or object shot is built on where she stands, so
 * it swings and crops her mid-stride. The bench and the square-on board see the subject wherever she is. Other shots stay.
 */
export function whileWalking(shot: Shot): Shot {
  if (shot === 'ots_tool' || shot === 'object_closeup') return 'lab_bench';
  if (shot === 'ots_board') return 'board_focus';
  return shot;
}

/** The shots the rules allow for a line, best first. Information beats mood: a demonstration is never framed on her face. */
export function candidates(ctx: LineShotContext): Shot[] {
  const list = ruleShots(ctx);
  return ctx.walking ? [...new Set(list.map(whileWalking))] : list;
}

function ruleShots(ctx: LineShotContext): Shot[] {
  if (ctx.first) return ['two_shot', 'front'];
  if (ctx.equipment) {
    // Over her shoulder only while she leans toward the table. Facing the class she is not in the picture.
    if (ctx.equipment.leans) return ctx.equipment.complex ? ['ots_tool', 'lab_bench'] : ['ots_tool', 'object_closeup'];
    return ctx.equipment.complex ? ['lab_bench', 'object_closeup'] : ['object_closeup', 'lab_bench'];
  }
  // Behind her shoulder when she has turned to the board, square on to the board when she faces the class.
  // Over her shoulder only while her body is turned to the board. A highlight she only glances at is framed square on.
  if (ctx.pointsAtBoard) return ctx.turnsToBoard ? ['ots_board', 'board_focus'] : ['board_focus'];
  if (STRONG_EMOTIONS.has(ctx.emotion)) return ['teacher_close', 'face_closeup'];
  if (ctx.walking) return ['wide'];
  return ['front', 'hero_angle'];
}

/**
 * The shot the beat director asked for, adjusted to how she stands. Over her shoulder needs her turned to the board, and a close
 * framing of her face never starts while she is turned away from it.
 */
export function explicitFor(ctx: Pick<LineShotContext, 'explicit' | 'turnsToBoard'>): Shot | undefined {
  const shot = ctx.explicit;
  if (shot === 'ots_board' && !ctx.turnsToBoard) return 'board_focus';
  if (ctx.turnsToBoard && (shot === 'teacher_close' || shot === 'face_closeup')) return 'ots_board';
  return shot;
}

export interface CameraOperatorDeps {
  go(shot: Shot, opts: { durationMs: number; drift: boolean }): void;
  /** False while the student holds a camera tab. The operator then does nothing (DS-13). */
  auto(): boolean;
  /** Chance for the hold lengths. Default Math.random. Tests pass a seeded one. */
  random?(): number;
}

export interface CameraOperator {
  /** Decide the shot for a line. `nowMs` is any monotonic clock, the same one `update` gets. A line start is a sentence start. */
  line(ctx: LineShotContext, nowMs: number): void;
  /**
   * Applies a shot that had to wait for the minimum hold, and varies a shot that has run long. `sentenceStart` says that a
   * sentence of the running line begins now. The camera only moves then, never in the middle of a word. Default true.
   */
  update(nowMs: number, sentenceStart?: boolean): void;
  /** She has reached her zone: the shot held back while she walked is applied now. */
  arrived(nowMs: number): void;
  /** Auto was chosen again or Reframe was pressed: move to the shot the last line calls for. */
  reframe(nowMs: number): void;
  current(): Shot | undefined;
  /** The teacher should look into the lens. */
  looksAtCamera(): boolean;
  /** Forget the current shot, so the next line starts clean (new lesson). */
  reset(): void;
}

/** Moments the lesson leans on: the opening, and a beat that starts on surprise or weight. */
export function isKeyMoment(ctx: LineShotContext): boolean {
  return ctx.first || ctx.emotion === 'amazed' || ctx.emotion === 'serious' || (ctx.cut && STRONG_EMOTIONS.has(ctx.emotion));
}

/**
 * The next framing of the same subject when the teacher shots have been held long enough: tighter first (a push-in), else a
 * different angle. Never the shot before this one, so two framings of her do not swap back and forth.
 */
function nextOnTeacher(current: Shot, previous: Shot | undefined, allowed: readonly Shot[]): Shot | undefined {
  const pool = NEXT_TO[current].filter((s) => SUBJECT[s] === 'teacher' && s !== previous && ((s !== 'face_closeup' && s !== 'ots_board') || allowed.includes(s)));
  return pool.find((s) => SCALE[s] < SCALE[current]) ?? pool[0];
}

export function createCameraOperator(deps: CameraOperatorDeps): CameraOperator {
  const random = deps.random ?? Math.random;
  let current: Shot | undefined;
  // The shot before `current`, so a move never goes straight back where it came from.
  let previous: Shot | undefined;
  let since = 0;
  let lines = 0;
  let plan: HoldPlan = { holdMs: MIN_HOLD_MS, holdLines: 1 };
  let pending: Shot | undefined;
  let lastCtx: LineShotContext | undefined;
  // She started a walk and has not arrived. Lines that begin on the way count as walking too.
  let walkOn = false;

  function move(shot: Shot, nowMs: number, cut: boolean) {
    // A cut is for a change of subject on a beat change. The same subject moves in, whatever the beat does.
    const hardCut = !current || (cut && SUBJECT[current] !== SUBJECT[shot]);
    const durationMs = hardCut ? CUT_MS : travelMs(current!, shot);
    if (current !== shot) previous = current;
    current = shot;
    since = nowMs;
    lines = 1;
    pending = undefined;
    plan = planHold(lastCtx ? isKeyMoment(lastCtx) : false, random);
    deps.go(shot, { durationMs, drift: hasDrift(shot) });
  }

  function apply(shot: Shot, nowMs: number, cut: boolean) {
    if (shot === current) {
      pending = undefined;
      return;
    }
    if (cut || !current || nowMs - since >= MIN_HOLD_MS) move(shot, nowMs, cut);
    else pending = shot;
  }

  /** Whether the shot on screen still serves the line. Board and table shots depend on how she stands, the others on the subject. */
  function fits(cur: Shot, list: Shot[]): boolean {
    const subject = SUBJECT[list[0]!];
    if (subject === 'board' || subject === 'object') return cur === list[0];
    return SUBJECT[cur] === subject;
  }

  /** The shot for a line the current one does not serve: the best one, else the nearest to where the camera is. */
  function pick(list: Shot[]): Shot {
    const subject = SUBJECT[list[0]!];
    if (!current || subject === 'board' || subject === 'object') return list[0]!;
    const others = list.filter((s) => s !== previous || SUBJECT[current!] !== subject);
    const from = others.length ? others : list;
    return from.reduce((best, s) => (shotDistance(current!, s) < shotDistance(current!, best) ? s : best), from[0]!);
  }

  /** The framing to vary to once a fitting shot has been held long enough. */
  function vary(cur: Shot, ctx: LineShotContext): Shot | undefined {
    if (SUBJECT[cur] === 'teacher') return nextOnTeacher(cur, previous, candidates(ctx));
    const next = RELIEF[cur];
    return next;
  }

  return {
    line(asked, nowMs) {
      const given = asked.explicit ? { ...asked, explicit: explicitFor(asked) } : asked;
      if (given.walking) walkOn = true;
      const ctx = walkOn && !given.walking ? { ...given, walking: true } : given;
      lastCtx = ctx;
      if (!deps.auto()) return;
      if (ctx.explicit) {
        apply(ctx.walking ? whileWalking(ctx.explicit) : ctx.explicit, nowMs, ctx.cut);
        return;
      }
      const list = candidates(ctx);
      if (!current) {
        move(list[0]!, nowMs, true);
        return;
      }
      lines++;
      if (!fits(current, list)) {
        apply(pick(list), nowMs, ctx.cut);
        return;
      }
      pending = undefined;
      // Strong feeling moves her in, from wider framings of her only.
      const tighter = STRONG_EMOTIONS.has(ctx.emotion) && SUBJECT[list[0]!] === 'teacher' && SCALE[current] > SCALE[list[0]!] ? pick(list) : undefined;
      if (tighter && tighter !== previous) {
        apply(tighter, nowMs, ctx.cut);
        return;
      }
      // The shot still serves the line. Keep it until its hold is spent, then vary it.
      if (lines > plan.holdLines && nowMs - since >= plan.holdMs) {
        const next = vary(current, ctx);
        if (next) apply(next, nowMs, ctx.cut);
      }
    },

    update(nowMs, sentenceStart = true) {
      if (!deps.auto() || !current || !sentenceStart) return;
      if (pending && nowMs - since >= MIN_HOLD_MS) {
        move(pending, nowMs, false);
        return;
      }
      // Only a rule choice is varied on a long line. A shot the director asked for stays as asked.
      if (!pending && lastCtx && !lastCtx.explicit && nowMs - since >= plan.holdMs + 2500) {
        const next = vary(current, lastCtx);
        if (next) move(next, nowMs, false);
        else since = nowMs;
      }
    },

    arrived(nowMs) {
      walkOn = false;
      if (!deps.auto() || !lastCtx?.walking) return;
      lastCtx = { ...lastCtx, walking: false };
      apply(lastCtx.explicit ?? candidates(lastCtx)[0]!, nowMs, false);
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
      previous = undefined;
      pending = undefined;
      lastCtx = undefined;
      walkOn = false;
    },
  };
}
