// Plays a directed beat on the scene and the teacher (DS-15): lighting and board at the beat start, the face emotion and
// the look at the line start, the gesture and the equipment cues at their place in the line, the camera through the operator.
import type { Line, LightingPreset, Shot } from '../lib/direction';
import type { Emotion, Slide, Zone } from '../lib/schema';
import type { BoardApi, CameraApi, EquipmentApi } from '../scene/api';
import type { LookTarget, TeacherController } from '../teacher/controller';
import type { CameraOperator } from './camera-operator';
import type { PlannedBeat } from './plan';
import { stem } from '../teacher/perform';
import { sentenceStartsMs, type TimedCue, type TimedLine } from './timeline';

export interface PerformerScene {
  board: Pick<BoardApi, 'show' | 'highlight' | 'setImage'>;
  equipment: Pick<EquipmentApi, 'showById' | 'current' | 'highlight' | 'explode' | 'rotate' | 'reset'> & Partial<Pick<EquipmentApi, 'act' | 'actions' | 'parts'>>;
  cameraDirector: Pick<CameraApi, 'go'> & Partial<Pick<CameraApi, 'setHandheld'>>;
  setMood(emotion: Emotion): void;
  /** Someone else adds this to the scene. Until it exists the preset is not applied. */
  setLighting?(preset: LightingPreset): void;
}

export type PerformerTeacher = Pick<TeacherController, 'setEmotion' | 'gesture' | 'walkTo' | 'lookAt' | 'glance' | 'perform'>;

export interface PerformerDeps {
  scene: PerformerScene;
  teacher: PerformerTeacher;
  camera: CameraOperator;
  /** Monotonic milliseconds, the clock the camera operator holds its shots on. */
  now(): number;
  /** How often cues are checked while a line plays. */
  tickMs?: number;
}

export interface LineHandle {
  /** Set when the line starts a walk. Resolves when she has arrived (or the walk was replaced or failed). */
  walk?: Promise<void>;
  /** The voice (or the timer fallback) began. Cues on the speech clock start counting from here. */
  started(): void;
  stop(): void;
}

export interface BeatStart {
  /** First beat of the lesson, so the camera opens with a two-shot. */
  first: boolean;
}

export interface LineStart {
  /** The speech clock in milliseconds since the first word. */
  clock(): number;
  /** The camera cuts on this line (first line of a beat or of an answer). */
  cut: boolean;
  intensity?: number;
}

const OBJECT_SHOTS: ReadonlySet<Shot> = new Set(['table', 'lab_bench', 'ots_tool', 'object_closeup']);
const COMMON_ACTIONS: ReadonlySet<string> = new Set(['highlight', 'isolate', 'explode', 'assemble', 'rotate', 'reset', 'label']);
const COMPLEX_PARTS = 6;
const DEFAULT_TICK_MS = 50;
/** A glance at the board lasts about as long as it takes to read a bullet. */
const GLANCE_MS = 1100;
/** A line up to this long is a bridging line she may speak while walking. A longer one waits for her to arrive. */
export const WALK_AND_TALK_CHARS = 70;
/** How long a line waits for a walk that does not finish. */
export const WALK_WAIT_MAX_MS = 6000;

/**
 * A board-only beat takes the object off the table, unless its first line still works with it: the line carries an
 * equipment cue or names the object ("so the heart ..."). The next beat that does not talk about it clears the table.
 */
export function firstLineKeepsObject(first: Pick<Line, 'text' | 'equipment'> | undefined, shown: { id: string; name?: string }): boolean {
  if (!first) return false;
  if (first.equipment.length > 0) return true;
  const names = new Set([...shown.id.split('_'), ...(shown.name ? shown.name.split(/\s+/) : [])].map(stem).filter((t) => t.length > 2));
  return first.text.split(/\s+/).some((w) => names.has(stem(w)));
}

/** She stands still for an explanation: only a short line is spoken on the move. */
export const speaksWhileWalking = (text: string): boolean => text.length <= WALK_AND_TALK_CHARS;

export interface Performer {
  beginBeat(plan: PlannedBeat, opts: BeatStart): void;
  beginLine(line: TimedLine, opts: LineStart): LineHandle;
  /** Stops cue timers. What is on the board and the table stays. */
  cancel(): void;
}

export function creditLine(image: { author: string; provider: 'unsplash' | 'wikimedia' }): string {
  return `Photo by ${image.author} on ${image.provider === 'unsplash' ? 'Unsplash' : 'Wikimedia Commons'}`;
}

function slideFor(plan: PlannedBeat): Slide {
  const slide = plan.direction.slide;
  // A photo turns a plain slide into an image slide, and an image slide without a photo falls back to bullets.
  if (plan.image && slide.layout === 'bullets') return { ...slide, layout: 'image' };
  if (!plan.image && slide.layout === 'image') return { ...slide, layout: 'bullets' };
  return slide;
}

export function createPerformer(deps: PerformerDeps): Performer {
  const { scene, teacher, camera } = deps;
  let stopLine: (() => void) | undefined;
  let firstBeat = false;
  let zone: Zone = 'home';
  let objectId: string | undefined;
  let beatTicket = 0;
  // The object of this beat while its glb loads. A cue that comes due before it is on the table waits for it.
  let loading: Promise<unknown> | undefined;
  /** The walk that is still going, so a long line after a short one waits for her too. */
  let pendingWalk: Promise<void> | undefined;

  // Staging must never stop a lesson: a call that throws or rejects is dropped.
  const guard = (work: () => unknown) => {
    try {
      void Promise.resolve(work()).catch(() => undefined);
    } catch {
      // A scene call that throws is dropped like one that rejects.
    }
  };

  function hasObject(): boolean {
    return !!scene.equipment.current('primary');
  }

  function partCount(): number {
    const listed = scene.equipment.parts?.('primary');
    return listed ? listed.length : (scene.equipment.current('primary')?.entry.nodes.length ?? 0);
  }

  async function runEquipment(cue: TimedCue & { action: { kind: 'equipment' } }) {
    const { cue: c } = cue.action;
    const eq = scene.equipment;
    if (loading) await loading;
    // No object means board only. A cue for something that is not on the table does nothing.
    const shown = eq.current('primary');
    if (!shown) return;
    try {
      if (eq.act) {
        const known = eq.actions?.('primary');
        if (known && !COMMON_ACTIONS.has(c.action) && !known.some((a) => a.id === c.action)) return;
        await eq.act('primary', c.action, { part: c.part, params: c.params });
        return;
      }
      // Catalog v1 has no action manifest, so only the common actions have a meaning.
      const node = c.part ? [c.part, `part_${c.part}`].find((n) => shown.entry.nodes.includes(n)) : undefined;
      switch (c.action) {
        case 'highlight':
        case 'isolate':
        case 'label':
          eq.highlight(true, { slot: 'primary', node });
          break;
        case 'explode':
          eq.explode(1, { slot: 'primary' });
          break;
        case 'assemble':
          eq.explode(0, { slot: 'primary' });
          break;
        case 'rotate':
          eq.rotate(true, { slot: 'primary', speed: typeof c.params?.speed === 'number' ? c.params.speed : undefined });
          break;
        case 'reset':
          eq.explode(0, { slot: 'primary' });
          eq.rotate(false, { slot: 'primary' });
          eq.highlight(false, { slot: 'primary' });
          break;
      }
    } catch {
      // A failing action must not stop the lesson (EC2-11).
    }
  }

  function fire(line: TimedLine, cue: TimedCue, intensity: number | undefined, glanceAtBoard: boolean) {
    const a = cue.action;
    switch (a.kind) {
      case 'gesture':
        if (a.bodyQuery) guard(() => teacher.perform({ bodyQuery: a.bodyQuery, gesture: a.gesture, intensity, timeline: line.lip }));
        else teacher.gesture(a.gesture, { intensity, timeline: line.lip });
        break;
      case 'highlight':
        scene.board.highlight(a.index);
        // A bullet lights up and she glances at it, then looks back at the student. Her body stays with the class.
        if (glanceAtBoard) guard(() => teacher.glance('board', GLANCE_MS));
        break;
      case 'equipment':
        guard(() => runEquipment({ ...cue, action: a }));
        break;
    }
  }

  return {
    beginBeat(plan, opts) {
      const ticket = ++beatTicket;
      firstBeat = opts.first;
      const d = plan.direction;
      if (plan.answer) {
        // An answer keeps the lighting and the object of the beat it interrupts.
        if (!plan.answer.keepSlide) guard(() => scene.board.show(d.slide));
        return;
      }
      scene.setLighting?.(d.lighting);
      objectId = undefined;
      loading = undefined;
      const slide = slideFor(plan);
      guard(() => scene.board.show(slide));
      if (slide.layout === 'image' && plan.image) {
        scene.board.setImage(plan.image.url, { caption: d.image?.caption || plan.image.alt || undefined, credit: creditLine(plan.image) });
      } else {
        scene.board.setImage(undefined);
      }
      const want = d.objectId ?? undefined;
      objectId = want;
      if (!want) {
        // Board only: whatever the last beat left on the table goes away.
        const shown = scene.equipment.current('primary');
        if (shown && !firstLineKeepsObject(d.lines[0], { id: shown.entry.id, name: (shown.entry as { name?: string }).name })) scene.equipment.reset();
        return;
      }
      if (scene.equipment.current('primary')?.entry.id === want) return;
      let started: Promise<unknown>;
      try {
        started = Promise.resolve(scene.equipment.showById(want, 'primary'));
      } catch {
        // A scene that throws on load is the same as an object that is not there: the beat goes on with the board.
        started = Promise.resolve(null);
      }
      const load = started
        .then((shown) => {
          if (!shown && ticket === beatTicket) objectId = undefined;
        })
        .catch(() => {
          // A rejected load means nothing is on the table, so the camera must not plan for an object.
          if (ticket === beatTicket) objectId = undefined;
        });
      loading = load;
      void load.then(() => {
        if (loading === load) loading = undefined;
      });
    },

    beginLine(line, opts) {
      stopLine?.();
      const now = deps.now();
      const onset = line.onset;
      const cues = line.cues;
      const wantsEquipment = cues.some((c) => c.action.kind === 'equipment');
      const hasHighlight = cues.some((c) => c.action.kind === 'highlight');
      const gestureCue = cues.find((c) => c.action.kind === 'gesture')?.action;
      // The chosen object may still be loading on the first line of its beat. The camera and the eyes plan for it anyway.
      const objectOn = hasObject() || !!objectId;

      teacher.setEmotion(onset.emotion);
      scene.setMood(onset.emotion);

      let walking = false;
      // A walk begun by an earlier short line may still be going: a long line has to wait for it as well.
      let walk: Promise<void> | undefined = pendingWalk;
      const toZone = onset.zone ?? (line.index === 0 && objectId && objectOn ? 'table_center' : undefined);
      if (toZone && toZone !== zone) {
        zone = toZone;
        walking = true;
        walk = new Promise<void>((resolve) => {
          const done = (arrived: unknown) => {
            // A walk that was replaced by a new one resolves false. The camera waits for the walk that finishes.
            if (arrived !== false) camera.arrived(deps.now());
            resolve();
          };
          try {
            void Promise.resolve(teacher.walkTo(toZone)).then(done, () => resolve());
          } catch {
            // A walk that cannot start counts as finished, so a line never waits for it.
            resolve();
          }
        });
        const mine = walk;
        pendingWalk = mine;
        void mine.then(() => { if (pendingWalk === mine) pendingWalk = undefined; });
      }

      // A shot of an empty table is never what the beat director meant. A 360 orbit is the student's tab, not a shot.
      const explicit = onset.shot && onset.shot !== 'orbit_360' && (objectOn || !OBJECT_SHOTS.has(onset.shot)) ? onset.shot : undefined;
      const gesture = gestureCue?.kind === 'gesture' ? gestureCue.gesture : undefined;
      // A highlighted bullet is a glance (see `fire`), not a look: held at the board her head would sit far round to the side. Only
      // a line that is about the board (look: board, point_board) holds the look, and then her body turns with it.
      const asked = onset.look ?? (wantsEquipment && objectOn ? 'equipment' : 'student');
      const look = gesture === 'point_board' && asked !== 'equipment' ? 'board' : asked;
      // She turns to the board, and leans toward the table for the object. The camera follows how she stands.
      const turnsToBoard = look === 'board';
      const leans = look === 'equipment' || gesture === 'point_equipment';
      camera.line(
        {
          first: line.index === 0 && firstBeat,
          cut: opts.cut,
          explicit,
          emotion: onset.emotion,
          pointsAtBoard: turnsToBoard || hasHighlight,
          turnsToBoard,
          // A line she aims at the object ("look at this") is about it even when it carries no cue.
          equipment: (wantsEquipment || leans) && objectOn
            ? { partCue: cues.some((c) => c.action.kind === 'equipment' && !!c.action.cue.part), complex: partCount() >= COMPLEX_PARTS, leans }
            : undefined,
          walking,
        },
        now,
      );
      const target: LookTarget = look === 'equipment' && !objectOn ? 'student' : look === 'student' && camera.looksAtCamera() ? 'camera' : look;
      teacher.lookAt(target);

      let begun = false;
      let next = 0;
      const due = () => {
        const est = opts.clock();
        while (next < cues.length && cues[next]!.atMs <= est) fire(line, cues[next++]!, opts.intensity, look !== 'board');
      };
      // The camera moves where a sentence of the line starts. Before the voice begins nothing has started yet.
      const sentenceStarts = sentenceStartsMs(line.text, line.lip);
      let lastEst = -1;
      const tick = () => {
        const est = opts.clock();
        const sentenceStart = begun && sentenceStarts.some((ms) => ms > lastEst && ms <= est);
        if (begun) lastEst = est;
        camera.update(deps.now(), sentenceStart);
        if (begun) due();
      };
      const timer = setInterval(tick, deps.tickMs ?? DEFAULT_TICK_MS);
      const stop = () => {
        clearInterval(timer);
        if (stopLine === stop) stopLine = undefined;
      };
      stopLine = stop;

      return {
        walk,
        started() {
          // A second start means the real audio replaced the timer fallback. The clock restarts, cues already fired stay fired.
          begun = true;
          due();
        },
        stop,
      };
    },

    cancel() {
      stopLine?.();
    },
  };
}
