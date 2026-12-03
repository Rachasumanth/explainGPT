import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BeatDirection, Line } from '../lib/direction';
import { createCameraOperator } from './camera-operator';
import { createPerformer, firstLineKeepsObject, speaksWhileWalking, creditLine, type PerformerScene, type PerformerTeacher } from './performer';
import { CLOUD_IMAGE, WATER_BEATS } from './fixtures';
import { buildLine } from './timeline';

function setup(opts: { current?: { id: string; nodes: string[] } | null; auto?: boolean; withAct?: boolean; setLighting?: boolean } = {}) {
  let shown = opts.current === undefined ? { id: 'water_cycle-showcase', nodes: ['part_sun', 'part_ocean'] } : opts.current;
  const calls: string[] = [];
  const act = vi.fn(async () => true);
  const scene = {
    board: { show: vi.fn(async () => undefined), highlight: vi.fn(), setImage: vi.fn() },
    equipment: {
      showById: vi.fn(async (id: string) => {
        shown = { id, nodes: ['part_x'] };
        return { slot: 'primary', entry: { id, nodes: ['part_x'] } };
      }),
      current: vi.fn(() => (shown ? { slot: 'primary', entry: { id: shown.id, nodes: shown.nodes } } : null)),
      highlight: vi.fn(),
      explode: vi.fn(),
      rotate: vi.fn(),
      reset: vi.fn(() => { shown = null; }),
      ...(opts.withAct ? { act, actions: vi.fn(() => [{ id: 'ignite' }]) } : {}),
    },
    cameraDirector: { go: vi.fn(async () => undefined), setHandheld: vi.fn() },
    setMood: vi.fn(),
    ...(opts.setLighting === false ? {} : { setLighting: vi.fn() }),
  } as unknown as PerformerScene & { setLighting: ReturnType<typeof vi.fn> };
  const teacher = {
    setEmotion: vi.fn(() => calls.push('emotion')),
    gesture: vi.fn(),
    walkTo: vi.fn(async () => true),
    lookAt: vi.fn(),
    glance: vi.fn(),
    perform: vi.fn(async () => 'clip'),
  } as unknown as PerformerTeacher;
  let t = 0;
  const shots: string[] = [];
  const camera = createCameraOperator({ go: (s) => shots.push(s), auto: () => opts.auto !== false });
  const performer = createPerformer({ scene, teacher, camera, now: () => t, tickMs: 50 });
  return { performer, scene, teacher, shots, camera, setT: (v: number) => { t = v; }, act, calls };
}

const line = (over: Partial<Line> = {}): Line => ({ text: 'The ocean is warmed by the sun, so vapour rises quickly.', emotion: 'curious', gesture: 'explain', equipment: [], ...over });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('performer: beat start', () => {
  it('sets the lighting preset, the slide and the chosen object', () => {
    const t = setup({ current: null });
    t.performer.beginBeat({ direction: WATER_BEATS[1]! }, { first: false });
    expect(t.scene.setLighting).toHaveBeenCalledWith('lab_cool');
    expect(t.scene.board.show).toHaveBeenCalledTimes(1);
    expect(t.scene.equipment.showById).toHaveBeenCalledWith('water_cycle-showcase', 'primary');
  });

  it('works when the scene has no setLighting yet', () => {
    const t = setup({ setLighting: false });
    expect(() => t.performer.beginBeat({ direction: WATER_BEATS[0]! }, { first: true })).not.toThrow();
  });

  it('shows no object for a beat without one and clears the table (DS-4)', () => {
    const t = setup({ current: { id: 'rocket', nodes: ['part_x'] } });
    t.performer.beginBeat({ direction: WATER_BEATS[0]! }, { first: false });
    expect(t.scene.equipment.showById).not.toHaveBeenCalled();
    expect(t.scene.equipment.reset).toHaveBeenCalled();
  });

  it('keeps the object for a board-only beat whose first line still talks about it', () => {
    const t = setup({ current: { id: 'heart', nodes: ['part_x'] } });
    const d: BeatDirection = { ...WATER_BEATS[0]!, objectId: undefined, lines: [line({ text: 'So the heart does not spray blood everywhere.' })] };
    t.performer.beginBeat({ direction: d }, { first: false });
    expect(t.scene.equipment.reset).not.toHaveBeenCalled();
  });

  it('does not reload the object that is already on the table', () => {
    const t = setup();
    t.performer.beginBeat({ direction: WATER_BEATS[1]! }, { first: false });
    expect(t.scene.equipment.showById).not.toHaveBeenCalled();
    expect(t.scene.equipment.reset).not.toHaveBeenCalled();
  });

  it('draws the photo with caption and attribution on an image slide', () => {
    const t = setup();
    t.performer.beginBeat({ direction: WATER_BEATS[2]!, image: CLOUD_IMAGE }, { first: false });
    expect(t.scene.board.setImage).toHaveBeenCalledWith(CLOUD_IMAGE.url, { caption: 'Clouds are billions of tiny drops', credit: 'Photo by Ada Lovelace on Unsplash' });
  });

  it('turns a plain slide into an image slide when a photo came, and an image slide without a photo into bullets', () => {
    const t = setup();
    const plain: BeatDirection = { ...WATER_BEATS[0]! };
    t.performer.beginBeat({ direction: plain, image: CLOUD_IMAGE }, { first: false });
    expect(t.scene.board.show).toHaveBeenLastCalledWith(expect.objectContaining({ layout: 'image' }));
    t.performer.beginBeat({ direction: WATER_BEATS[2]! }, { first: false });
    expect(t.scene.board.show).toHaveBeenLastCalledWith(expect.objectContaining({ layout: 'bullets' }));
    expect(t.scene.board.setImage).toHaveBeenLastCalledWith(undefined);
  });

  it('leaves the table, the lighting and (without a slide) the board alone for an answer', () => {
    const t = setup();
    t.performer.beginBeat({ direction: WATER_BEATS[0]!, answer: { keepSlide: true } }, { first: false });
    expect(t.scene.setLighting).not.toHaveBeenCalled();
    expect(t.scene.board.show).not.toHaveBeenCalled();
    expect(t.scene.equipment.reset).not.toHaveBeenCalled();
  });

  it('names the photographer and the service', () => {
    expect(creditLine({ author: 'Bo', provider: 'wikimedia' })).toBe('Photo by Bo on Wikimedia Commons');
  });
});

describe('performer: lines', () => {
  it('sets the emotion and look at the line start, before any audio', () => {
    const t = setup();
    t.performer.beginLine(buildLine(line({ emotion: 'amazed', look: 'board' }), 0), { clock: () => 0, cut: true });
    expect(t.teacher.setEmotion).toHaveBeenCalledWith('amazed');
    expect(t.scene.setMood).toHaveBeenCalledWith('amazed');
    expect(t.teacher.lookAt).toHaveBeenCalledWith('board');
    expect(t.teacher.gesture).not.toHaveBeenCalled();
  });

  it('glances at the board when a bullet is highlighted and keeps looking at the student (bugfix head turned sideways)', () => {
    const t = setup();
    const timed = buildLine(line({ highlight: 1 }), 0);
    const handle = t.performer.beginLine(timed, { clock: () => 0, cut: true });
    expect(t.teacher.lookAt).toHaveBeenLastCalledWith('student');
    // The glance belongs to the highlight, so it waits for the voice like the highlight does.
    expect(t.teacher.glance).not.toHaveBeenCalled();
    handle.started();
    expect(t.scene.board.highlight).toHaveBeenCalledWith(1);
    const [target, ms] = (t.teacher.glance as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(target).toBe('board');
    expect(ms).toBeGreaterThanOrEqual(800);
    expect(ms).toBeLessThanOrEqual(1500);
    expect(t.teacher.lookAt).toHaveBeenCalledTimes(1);
    handle.stop();
  });

  it('does not glance when the line already holds the look at the board', () => {
    const t = setup();
    const timed = buildLine(line({ look: 'board', highlight: 0 }), 0);
    t.performer.beginLine(timed, { clock: () => 99999, cut: true }).started();
    expect(t.teacher.glance).not.toHaveBeenCalled();
  });

  it('holds the look at the board for point_board, which turns her body', () => {
    const t = setup();
    t.performer.beginLine(buildLine(line({ gesture: 'point_board' }), 0), { clock: () => 0, cut: true });
    expect(t.teacher.lookAt).toHaveBeenLastCalledWith('board');
  });

  it('keeps the look on the equipment for a line that points at the object, even with a point_board gesture', () => {
    const t = setup();
    t.performer.beginLine(buildLine(line({ look: 'equipment', gesture: 'point_board' }), 0), { clock: () => 0, cut: true });
    expect(t.teacher.lookAt).toHaveBeenLastCalledWith('equipment');
  });

  it('hands the gesture to the teacher with the line timeline when the voice starts', () => {
    const t = setup();
    const timed = buildLine(line(), 0);
    const h = t.performer.beginLine(timed, { clock: () => 0, cut: true, intensity: 0.6 });
    h.started();
    expect(t.teacher.gesture).toHaveBeenCalledWith('explain', { intensity: 0.6, timeline: timed.lip });
  });

  it('uses a body query when the line has one', () => {
    const t = setup();
    const timed = buildLine(line({ bodyQuery: 'spin around' }), 0);
    t.performer.beginLine(timed, { clock: () => 0, cut: true }).started();
    expect(t.teacher.perform).toHaveBeenCalledWith(expect.objectContaining({ bodyQuery: 'spin around', gesture: 'explain', timeline: timed.lip }));
  });

  it('runs equipment cues when the speech clock reaches them, not before', () => {
    const t = setup({ withAct: true });
    const timed = buildLine(line({ text: 'First look, then ignite the engine and watch the flame.', equipment: [{ action: 'ignite' }] }), 0);
    let est = 0;
    const h = t.performer.beginLine(timed, { clock: () => est, cut: true });
    h.started();
    expect(t.act).not.toHaveBeenCalled();
    est = timed.cues.find((c) => c.action.kind === 'equipment')!.atMs + 1;
    vi.advanceTimersByTime(60);
    expect(t.act).toHaveBeenCalledWith('primary', 'ignite', { part: undefined, params: undefined });
    vi.advanceTimersByTime(500);
    expect(t.act).toHaveBeenCalledTimes(1);
  });

  it('skips an unknown action instead of throwing, and survives a rejecting act', async () => {
    const t = setup({ withAct: true });
    t.act.mockRejectedValueOnce(new Error('boom'));
    const timed = buildLine(line({ equipment: [{ action: 'warp_drive' }, { action: 'explode' }] }), 0);
    t.performer.beginLine(timed, { clock: () => 99999, cut: true }).started();
    await vi.advanceTimersByTimeAsync(100);
    expect(t.act).toHaveBeenCalledTimes(1);
    expect(t.act).toHaveBeenCalledWith('primary', 'explode', expect.anything());
  });

  it('falls back to the common actions on a catalog without actions', async () => {
    const t = setup();
    const timed = buildLine(line({ equipment: [{ action: 'highlight', part: 'sun' }, { action: 'explode' }, { action: 'ignite' }] }), 0);
    t.performer.beginLine(timed, { clock: () => 99999, cut: true }).started();
    await vi.advanceTimersByTimeAsync(100);
    expect(t.scene.equipment.highlight).toHaveBeenCalledWith(true, { slot: 'primary', node: 'part_sun' });
    expect(t.scene.equipment.explode).toHaveBeenCalledWith(1, { slot: 'primary' });
  });

  it('ignores equipment cues when no object is on the table', async () => {
    const t = setup({ current: null, withAct: true });
    const timed = buildLine(line({ look: 'equipment', equipment: [{ action: 'highlight' }] }), 0);
    t.performer.beginLine(timed, { clock: () => 99999, cut: true }).started();
    await vi.advanceTimersByTimeAsync(100);
    expect(t.act).not.toHaveBeenCalled();
    expect(t.teacher.lookAt).toHaveBeenCalledWith('student');
  });

  it('frames the object on the first line of its beat while the glb is still loading', () => {
    const t = setup({ current: null });
    let finish!: () => void;
    (t.scene.equipment.showById as ReturnType<typeof vi.fn>).mockImplementation(() => new Promise((r) => { finish = () => r(null); }));
    t.performer.beginBeat({ direction: WATER_BEATS[1]! }, { first: false });
    t.performer.beginLine(buildLine(line({ shot: 'object_closeup', look: 'equipment', equipment: [{ action: 'highlight', part: 'ocean' }] }), 0), { clock: () => 0, cut: true });
    // She walks to the table on this line, so the bench holds the shot until she arrives.
    expect(t.shots[0]).toBe('lab_bench');
    expect(t.teacher.lookAt).toHaveBeenLastCalledWith('equipment');
    expect(t.teacher.walkTo).toHaveBeenCalledWith('table_center');
    finish();
  });

  it('holds a cue that comes due while the object is still loading, and runs it once it is on the table', async () => {
    const t = setup({ current: null, withAct: true });
    let finish!: () => void;
    (t.scene.equipment.showById as ReturnType<typeof vi.fn>).mockImplementation(
      () => new Promise((r) => { finish = () => r({ slot: 'primary', entry: { id: 'rocket', nodes: ['part_x'] } }); }),
    );
    (t.scene.equipment.current as ReturnType<typeof vi.fn>).mockReturnValue(null);
    t.performer.beginBeat({ direction: { ...WATER_BEATS[1]!, objectId: 'rocket' } }, { first: false });
    t.performer.beginLine(buildLine(line({ look: 'equipment', equipment: [{ action: 'ignite' }] }), 0), { clock: () => 99999, cut: true }).started();
    await vi.advanceTimersByTimeAsync(100);
    expect(t.act).not.toHaveBeenCalled();
    (t.scene.equipment.current as ReturnType<typeof vi.fn>).mockReturnValue({ slot: 'primary', entry: { id: 'rocket', nodes: ['part_x'] } });
    finish();
    await vi.advanceTimersByTimeAsync(10);
    expect(t.act).toHaveBeenCalledWith('primary', 'ignite', expect.anything());
  });

  it('stops planning for an object once its load failed', async () => {
    const t = setup({ current: null });
    (t.scene.equipment.showById as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    t.performer.beginBeat({ direction: WATER_BEATS[1]! }, { first: false });
    await vi.advanceTimersByTimeAsync(10);
    t.performer.beginLine(buildLine(line({ shot: 'lab_bench', equipment: [{ action: 'highlight' }] }), 0), { clock: () => 0, cut: true });
    expect(t.shots[0]).not.toBe('lab_bench');
  });

  it('stops planning for an object whose load rejected', async () => {
    const t = setup({ current: null });
    (t.scene.equipment.showById as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network'));
    t.performer.beginBeat({ direction: WATER_BEATS[1]! }, { first: false });
    await vi.advanceTimersByTimeAsync(10);
    t.performer.beginLine(buildLine(line({ shot: 'lab_bench', equipment: [{ action: 'highlight' }] }), 0), { clock: () => 0, cut: true });
    expect(t.shots[0]).not.toBe('lab_bench');
  });

  it('highlights a board bullet at the first word', () => {
    const t = setup();
    t.performer.beginLine(buildLine(line({ highlight: 1 }), 0), { clock: () => 0, cut: true }).started();
    expect(t.scene.board.highlight).toHaveBeenCalledWith(1);
  });

  it('stops firing cues after stop and after cancel', () => {
    const t = setup();
    const timed = buildLine(line({ highlight: 1 }), 0);
    let est = -1;
    const h = t.performer.beginLine(timed, { clock: () => est, cut: true });
    h.started();
    h.stop();
    est = 99999;
    vi.advanceTimersByTime(500);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('walks to a new zone and goes wide while walking', () => {
    const t = setup();
    t.performer.beginLine(buildLine(line({ zone: 'board_left' }), 0), { clock: () => 0, cut: true });
    expect(t.teacher.walkTo).toHaveBeenCalledWith('board_left');
    expect(t.shots).toEqual(['wide']);
    t.performer.beginLine(buildLine(line({ zone: 'board_left' }), 1), { clock: () => 0, cut: false });
    expect(t.teacher.walkTo).toHaveBeenCalledTimes(1);
  });

  it('holds the bench while she walks to the table, then moves to the requested shot on arrival', async () => {
    const t = setup();
    const handle = t.performer.beginLine(
      buildLine(line({ zone: 'table_center', shot: 'ots_tool', look: 'equipment', equipment: [{ action: 'highlight' }] }), 0),
      { clock: () => 0, cut: true },
    );
    expect(t.shots).toEqual(['lab_bench']);
    expect(handle.walk).toBeDefined();
    t.setT(4000);
    await handle.walk;
    expect(t.shots).toEqual(['lab_bench', 'ots_tool']);
  });

  it('hands a long line after a short one the walk that is still going, and none once she arrived', async () => {
    const t = setup();
    let arrive!: () => void;
    (t.teacher.walkTo as ReturnType<typeof vi.fn>).mockImplementation(() => new Promise<boolean>((r) => { arrive = () => r(true); }));
    const first = t.performer.beginLine(buildLine(line({ zone: 'table_center', text: 'Come here.' }), 0), { clock: () => 0, cut: true });
    const second = t.performer.beginLine(buildLine(line({ zone: 'table_center' }), 1), { clock: () => 0, cut: false });
    expect(second.walk).toBe(first.walk);
    arrive();
    await first.walk;
    const third = t.performer.beginLine(buildLine(line({ zone: 'table_center' }), 2), { clock: () => 0, cut: false });
    expect(third.walk).toBeUndefined();
  });

  it('keeps the bench for the next line while she is still on her way, and moves on when she arrives', async () => {
    const t = setup();
    let arrive!: () => void;
    (t.teacher.walkTo as ReturnType<typeof vi.fn>).mockImplementation(() => new Promise<boolean>((r) => { arrive = () => r(true); }));
    const first = t.performer.beginLine(buildLine(line({ zone: 'table_center', shot: 'ots_tool', equipment: [{ action: 'highlight' }] }), 0), { clock: () => 0, cut: true });
    t.setT(4000);
    t.performer.beginLine(buildLine(line({ shot: 'ots_tool', equipment: [{ action: 'highlight' }] }), 1), { clock: () => 0, cut: false });
    expect(t.shots).toEqual(['lab_bench']);
    t.setT(8000);
    arrive();
    await first.walk;
    expect(t.shots).toEqual(['lab_bench', 'ots_tool']);
  });

  it('frames the object for a line she aims at it, even without an equipment cue', () => {
    const t = setup();
    t.performer.beginLine(buildLine(line({ look: 'equipment' }), 0), { clock: () => 0, cut: true });
    expect(t.shots).toEqual(['ots_tool']);
  });

  it('speaks only a short line while walking', () => {
    expect(speaksWhileWalking('Come, let us look at this.')).toBe(true);
    expect(speaksWhileWalking('x'.repeat(200))).toBe(false);
  });

  it('turns to the lens when she talks to the student in a close shot (DS-14)', () => {
    const t = setup();
    t.performer.beginLine(buildLine(line({ emotion: 'amazed' }), 0), { clock: () => 0, cut: true });
    expect(t.teacher.lookAt).toHaveBeenLastCalledWith('camera');
    t.performer.beginLine(buildLine(line({ emotion: 'neutral', look: 'board', highlight: 0 }), 1), { clock: () => 0, cut: true });
    expect(t.teacher.lookAt).toHaveBeenLastCalledWith('board');
  });

  it('ignores a requested shot of the table when nothing is on it, and the orbit shot', () => {
    const t = setup({ current: null });
    t.performer.beginLine(buildLine(line({ shot: 'lab_bench' }), 0), { clock: () => 0, cut: true });
    expect(t.shots[0]).not.toBe('lab_bench');
    const u = setup();
    u.performer.beginLine(buildLine(line({ shot: 'orbit_360' }), 0), { clock: () => 0, cut: true });
    expect(u.shots[0]).not.toBe('orbit_360');
  });

  it('leaves the camera alone while a tab holds it (DS-13)', () => {
    const t = setup({ auto: false });
    t.performer.beginLine(buildLine(line({ shot: 'ots_board' }), 0), { clock: () => 0, cut: true });
    expect(t.shots).toHaveLength(0);
  });
});

describe('performer: over the shoulder and sentence cuts (DS-19, DS-20)', () => {
  it('goes behind her shoulder when she turns to the board and square on when she faces the class', () => {
    const turned = setup();
    turned.performer.beginLine(buildLine(line({ gesture: 'point_board', look: 'board' }), 0), { clock: () => 0, cut: true });
    expect(turned.shots).toEqual(['ots_board']);

    const gestureOnly = setup();
    gestureOnly.performer.beginLine(buildLine(line({ gesture: 'point_board', look: 'student', highlight: 0 }), 0), { clock: () => 0, cut: true });
    expect(gestureOnly.shots).toEqual(['ots_board']);

    const facing = setup();
    facing.performer.beginLine(buildLine(line({ gesture: 'explain', look: 'student', highlight: 0 }), 0), { clock: () => 0, cut: true });
    expect(facing.shots).toEqual(['board_focus']);
  });

  it('goes behind her shoulder at the table only when she leans toward it', () => {
    const leaning = setup({ withAct: true });
    leaning.performer.beginLine(buildLine(line({ gesture: 'point_equipment', look: 'equipment', equipment: [{ action: 'highlight', part: 'ocean' }] }), 0), { clock: () => 0, cut: true });
    expect(leaning.shots).toEqual(['ots_tool']);

    const facing = setup({ withAct: true });
    facing.performer.beginLine(buildLine(line({ gesture: 'explain', look: 'student', equipment: [{ action: 'highlight', part: 'ocean' }] }), 0), { clock: () => 0, cut: true });
    expect(facing.shots).toEqual(['object_closeup']);
  });

  it('applies a shot that waited for its hold when a sentence starts, not in the middle of one', () => {
    const t = setup();
    const first = buildLine(line({ text: 'Here is the idea.' }), 0);
    t.performer.beginLine(first, { clock: () => 0, cut: true }).started();
    expect(t.shots).toEqual(['front']);
    const second = buildLine(line({ text: 'Look at the board, it shows the steps. Now we count the steps one by one.', gesture: 'point_board', look: 'board' }), 1);
    const secondStart = second.lip.words.find((w) => w.text === 'Now')!.startMs;
    let est = 0;
    t.setT(1000);
    t.performer.beginLine(second, { clock: () => est, cut: false }).started();
    vi.advanceTimersByTime(100);
    expect(t.shots).toEqual(['front']);
    // The hold is over, the voice is inside the first sentence: the shot waits.
    t.setT(3000);
    est = secondStart - 200;
    vi.advanceTimersByTime(200);
    expect(t.shots).toEqual(['front']);
    est = secondStart + 20;
    vi.advanceTimersByTime(100);
    expect(t.shots).toEqual(['front', 'ots_board']);
  });
});


describe('firstLineKeepsObject', () => {
  const heart = { id: 'heart', name: 'Human heart' };
  it('keeps the object when the line has an equipment cue', () => {
    expect(firstLineKeepsObject({ text: 'Watch this.', equipment: [{ action: 'beat' }] }, heart)).toBe(true);
  });
  it('keeps it when the line names the object, by id or by name', () => {
    expect(firstLineKeepsObject({ text: "Now the heart's valves close.", equipment: [] }, heart)).toBe(true);
    expect(firstLineKeepsObject({ text: 'A human can feel it.', equipment: [] }, heart)).toBe(true);
  });
  it('lets it go when the line is about something else or there is no line', () => {
    expect(firstLineKeepsObject({ text: 'Now the lungs fill with air.', equipment: [] }, heart)).toBe(false);
    expect(firstLineKeepsObject(undefined, heart)).toBe(false);
  });
});
