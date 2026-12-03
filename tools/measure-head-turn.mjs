// Headless measurement of where the teacher's head points during a lesson (spec bugfix-head-turned-sideways).
//   node tools/measure-head-turn.mjs [--url=http://localhost:5173] [--topic="Explain the water cycle"] [--max=300] [--json=out.json] [--live]
// Needs a dev build (window.__explain, window.__teacher). Backend calls are blocked unless --live, so the built-in template lesson
// plays and every run sees the same lines. Exit code 1 when a limit is broken.
import { writeFileSync } from 'node:fs';
import { withBrowser } from './screenshot.mjs';

const arg = (name, fallback) => {
  const hit = process.argv.slice(2).find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

export const LIMITS = {
  /** Head yaw against the chest outside a glance or a body turn. */
  headVsChestDeg: 25,
  /** Face against the lens (or the student) in a close shot, once she has had time to turn. */
  faceToCameraDeg: 5,
  /** A glance lasts at most this long, plus the time to get there and back. */
  glanceWindowMs: 1500 + 600,
  /** How long she has to turn to the student or the camera. */
  settleMs: 600,
  /** Root yaw faster than this means her body is turning. */
  bodyTurnDegPerSec: 8,
};

const CLOSE = new Set(['teacher_close', 'face_closeup', 'ots_board']);

/** Pure: judges the samples the page collected. */
export function judge(samples, limits = LIMITS) {
  const bad = { headVsChest: [], faceToCamera: [] };
  let board = 0;
  let boardOver = 0;
  let lookBoardStart = -Infinity;
  let lookChangeAt = 0;
  let prevLook;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.look !== prevLook) lookChangeAt = s.t;
    prevLook = s.look;
    if (s.look === 'board') lookBoardStart = lookBoardStart === -Infinity || samples[i - 1]?.look !== 'board' ? s.t : lookBoardStart;
    const prev = samples[i - 1];
    const turning = prev ? Math.abs(s.rootYawDeg - prev.rootYawDeg) / Math.max(1e-3, (s.t - prev.t) / 1000) > limits.bodyTurnDegPerSec : false;
    const glancing = s.glance || (s.look === 'board' && s.t - lookBoardStart < limits.glanceWindowMs);
    const exempt = turning || glancing || s.look === 'equipment' || s.walking;
    if (s.look === 'board') board++;
    if (!exempt && Math.abs(s.headVsChestDeg) > limits.headVsChestDeg) bad.headVsChest.push(s);
    if (s.look === 'board' && Math.abs(s.headVsChestDeg) > limits.headVsChestDeg) boardOver++;
    const facing = s.look === 'student' || s.look === 'camera';
    if (CLOSE.has(s.shot) && facing && !turning && s.t - lookChangeAt > limits.settleMs && !s.walking && Math.abs(s.faceToCameraDeg) > limits.faceToCameraDeg) bad.faceToCamera.push(s);
  }
  const abs = (f) => samples.map((s) => Math.abs(s[f]));
  return {
    n: samples.length,
    boardSamples: board,
    boardSamplesOverLimit: boardOver,
    maxHeadVsChestDeg: Math.max(0, ...abs('headVsChestDeg')),
    violations: bad,
    ok: bad.headVsChest.length === 0 && bad.faceToCamera.length === 0,
  };
}

// Runs inside the page. Everything is read from the live skeleton, nothing from the controller's own numbers.
const PAGE_SAMPLER = () => {
  const w = window;
  const scene = w.__explain;
  const teacher = w.__teacher;
  if (!scene || !teacher) throw new Error('need a dev build: window.__explain and window.__teacher');
  let mesh;
  scene.teacher.root.traverse((o) => { if (!mesh && o.isSkinnedMesh && o.skeleton.bones.some((b) => b.name === 'head')) mesh = o; });
  const bone = (n) => mesh.skeleton.bones.find((b) => b.name === n);
  const index = (n) => mesh.skeleton.bones.indexOf(bone(n));
  const names = ['spine_05', 'head'];
  const root = scene.teacher.root;
  // three classes through the live objects, so the page needs no import
  const Quat = root.quaternion.constructor;
  const Vec = root.position.constructor;
  const Mat = mesh.bindMatrix.constructor;
  const decomposeQ = (m) => { const p = new Vec(), r = new Quat(), s = new Vec(); m.decompose(p, r, s); return r; };
  const bindQ = mesh.bindMatrix ? decomposeQ(mesh.bindMatrix) : new Quat();
  const bind = Object.fromEntries(names.map((n) => [n, decomposeQ(new Mat().copy(mesh.skeleton.boneInverses[index(n)]).invert())]));
  const worldQ = (o) => o.getWorldQuaternion(new Quat());
  const forward = (n) => {
    // Rotation of the bone since the bind pose, applied to the direction she faces at rest (root +Z).
    const meshQ = worldQ(mesh);
    const bindNow = meshQ.clone().multiply(bindQ.clone().invert()).multiply(bind[n]);
    const delta = worldQ(bone(n)).multiply(bindNow.invert());
    const rootQ = worldQ(root);
    return new Vec(0, 0, 1).applyQuaternion(rootQ).applyQuaternion(delta);
  };
  // Twist of the head against the chest about the chest's own up axis: a leaning chest or a nodding head do not count as a turn.
  const headTwistOnChest = () => {
    const chestW = worldQ(bone('spine_05'));
    const headW = worldQ(bone('head'));
    const r = chestW.clone().invert().multiply(headW);
    const r0 = bind.spine_05.clone().invert().multiply(bind.head);
    const delta = r.multiply(r0.invert());
    const up = new Vec(0, 1, 0).applyQuaternion(bind.spine_05.clone().invert());
    const along = delta.x * up.x + delta.y * up.y + delta.z * up.z;
    let a = 2 * Math.atan2(along, delta.w);
    if (a > Math.PI) a -= 2 * Math.PI;
    if (a < -Math.PI) a += 2 * Math.PI;
    return a;
  };
  const yawOf = (v) => Math.atan2(v.x, v.z);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const DEG = 180 / Math.PI;

  const state = { look: 'student', glance: false, shot: undefined, walking: false, samples: [], t0: performance.now() };
  const origLook = teacher.lookAt.bind(teacher);
  teacher.lookAt = (t) => { state.look = t ?? 'student'; return origLook(t); };
  if (typeof teacher.glance === 'function') {
    const origGlance = teacher.glance.bind(teacher);
    teacher.glance = (t, ms) => { state.glance = true; const dur = ms ?? 1200; setTimeout(() => { state.glance = false; }, dur + 600); return origGlance(t, ms); };
  }
  const origWalk = teacher.walkTo.bind(teacher);
  teacher.walkTo = (z) => { state.walking = true; const p = origWalk(z); Promise.resolve(p).finally(() => { state.walking = false; }); return p; };
  const origGo = scene.cameraDirector.go.bind(scene.cameraDirector);
  scene.cameraDirector.go = (preset, o) => { state.shot = preset; return origGo(preset, o); };

  const camPos = new Vec();
  setInterval(() => {
    const chest = forward('spine_05');
    const headF = forward('head');
    scene.camera.getWorldPosition(camPos);
    const headPos = bone('head').getWorldPosition(new Vec());
    const toCam = camPos.clone().sub(headPos);
    const want = state.look === 'student' ? scene.anchors.student.clone().sub(headPos) : toCam;
    const t = performance.now() - state.t0;
    state.samples.push({
      t,
      look: state.look,
      glance: state.glance,
      shot: state.shot,
      walking: state.walking,
      rootYawDeg: root.rotation.y * DEG,
      headVsChestDeg: headTwistOnChest() * DEG,
      headVsChestFlatDeg: wrap(yawOf(headF) - yawOf(chest)) * DEG,
      chestVsRootDeg: wrap(yawOf(chest) - root.rotation.y) * DEG,
      faceToCameraDeg: wrap(yawOf(headF) - yawOf(want)) * DEG,
      beat: document.querySelector('.transport-label')?.textContent ?? '',
    });
  }, 200);
  w.__headSamples = state;
};

async function main() {
  const url = arg('url', 'http://localhost:5173');
  const topic = arg('topic', 'Explain the water cycle');
  const maxSec = Number(arg('max', '300'));
  const live = process.argv.includes('--live');
  const report = await withBrowser(async (browser) => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    page.on('pageerror', (e) => console.error('page error:', e.message));
    if (!live) {
      await page.setRequestInterception(true);
      page.on('request', (r) => (new URL(r.url()).pathname.startsWith('/api/') ? r.abort() : r.continue()));
    }
    await page.goto(`${url}/?post=0`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction('window.__explain && window.__teacher', { timeout: 120000 });
    await page.evaluate(PAGE_SAMPLER);
    const starter = await page.evaluateHandle((label) => [...document.querySelectorAll('button.starter')].find((b) => b.textContent.includes(label)) ?? null, topic);
    if (!starter.asElement()) throw new Error(`no starter named "${topic}"`);
    await starter.asElement().click();
    // The label keeps showing the last beat after the lesson ends, so the lesson is over when the last beat has stood for a while.
    const started = Date.now();
    let lastLabel = '';
    let changedAt = Date.now();
    for (;;) {
      await new Promise((r) => setTimeout(r, 1000));
      const label = await page.evaluate(() => document.querySelector('.transport-label')?.textContent ?? '');
      if (label !== lastLabel) { lastLabel = label; changedAt = Date.now(); }
      const m = /^Beat (\d+)\/(\d+)$/.exec(label);
      if (m && m[1] === m[2] && Date.now() - changedAt > 30000) break;
      if ((Date.now() - started) / 1000 > maxSec) { console.error('time limit reached before the lesson finished'); break; }
    }
    return page.evaluate(() => window.__headSamples.samples);
  });
  const result = judge(report);
  if (arg('json')) writeFileSync(arg('json'), JSON.stringify({ result, samples: report }, null, 1));
  const lines = result.violations;
  console.log(`samples ${result.n}, looking at board ${result.boardSamples} (${result.boardSamplesOverLimit} over ${LIMITS.headVsChestDeg} deg), max head vs chest ${result.maxHeadVsChestDeg.toFixed(1)} deg`);
  console.log(`head vs chest over ${LIMITS.headVsChestDeg} deg outside glances and turns: ${lines.headVsChest.length}`);
  for (const s of lines.headVsChest.slice(0, 8)) console.log(`  t=${(s.t / 1000).toFixed(1)}s look=${s.look} shot=${s.shot} head-chest=${s.headVsChestDeg.toFixed(0)} root=${s.rootYawDeg.toFixed(0)} ${s.beat}`);
  console.log(`face off the lens by more than ${LIMITS.faceToCameraDeg} deg in close shots: ${lines.faceToCamera.length}`);
  for (const s of lines.faceToCamera.slice(0, 8)) console.log(`  t=${(s.t / 1000).toFixed(1)}s look=${s.look} shot=${s.shot} face=${s.faceToCameraDeg.toFixed(0)} ${s.beat}`);
  console.log(result.ok ? 'PASS' : 'FAIL');
  process.exit(result.ok ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
