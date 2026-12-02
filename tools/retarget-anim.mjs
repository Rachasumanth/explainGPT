// Builds the teacher's body animation library: web/public/anim/pack_*.glb + body_manifest.json
//   1. the lesson clips (anim/clips.mjs, anim/gestures.mjs), played by intent
//   2. the full library of .kiro/specs/teacher-animation/clip-library.json (anim/library-map.mjs)
// Clips are bundled into packs by category, the first pack holds the idle and core teacher clips.
// Usage: node tools/retarget-anim.mjs [--only=name1,name2] [--keep-going]   (--only writes a manifest only with --force-manifest)
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { armSwing } from './anim/arm-swing.mjs';
import { authorClip } from './anim/author.mjs';
import { CLIPS } from './anim/clips.mjs';
import { clipStats } from './anim/clip-stats.mjs';
import { SOURCES, buildContexts, createMocapSources, makeDocLoader } from './anim/context.mjs';
import { buildLibraryClip, loadLibrary } from './anim/library-build.mjs';
import { RECIPES } from './anim/library-map.mjs';
import { PACKS } from './anim/packs.mjs';
import { planPacks } from './anim/pack-plan.mjs';
import { closeLoop, retargetClip } from './anim/retarget.mjs';
import { clipDuration, readSkeleton, sampleAnimation, worldPose } from './anim/skeleton.mjs';
import { startPose } from './anim/start-pose.mjs';
import { strokeTime } from './anim/stroke.mjs';
import { packDocument } from './anim/write-clip.mjs';
import { createIO } from './lib/gltf-io.mjs';
import { animOut, assetsSrc, modelsOut } from './lib/paths.mjs';

const only = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1]?.split(',');
const keepGoing = process.argv.includes('--keep-going');
const io = createIO();
const r2 = (v) => Math.round(v * 100) / 100;

// Ground speed (m/s on the teacher) of a locomotion clip, from the root-motion version of the same clip.
async function measureSpeed(spec, ctx, getDoc) {
  const doc = await getDoc('ual1-rm');
  const anim = doc.getRoot().listAnimations().find((a) => a.getName() === spec.src);
  const skel = readSkeleton(doc);
  const dur = clipDuration(anim);
  const at = (t) => worldPose(skel, sampleAnimation(anim, t)).get('root').p;
  const d = at(dur).clone().sub(at(0)); d.y = 0;
  return Math.round(((d.length() * ctx.heightRatio) / (dur / (spec.speed ?? 1))) * 100) / 100;
}

// Clips the lesson may pick on its own: calm, upright speaking and presenting gestures. Violence, panic, props and locomotion stay
// behind a direct request (teacher.perform with a bodyQuery).
const LESSON_CATEGORIES = new Set(['core_teacher', 'talk_gesture', 'conversational', 'greeting']);
const NOT_FOR_LESSON = /yell|fist|stomp|angry|punch|kick|block|hostage|struck|bit\b|spat|fall|collapse|seiz|stumble|flip|jump|throw|catch|drive|guitar|drum|pilot|torch|swim|dig|harvest|plant|climb|cartwheel|dance|sing|selfie|phone|lever|button|cards|water|walk|run|dodge|door|vehicle|car\b|exhausted|sad|bow\b|nervous|scared|reacting|laugh|funny|clap|hit|cheer|celebrat|scrub|stick|stretch/i;
const lessonClip = (item, recipe, stats) => {
  if ((recipe.fit ?? 'good') === 'weak' || !stats.upright || item.intent === 'walk') return false;
  // Idle clips that gesture or talk would look like silent speech between lines.
  if (item.intent === 'idle') return (item.category === 'idle_posture' || item.category === 'core_teacher') && !/address|gestur|talk/i.test(`${item.name} ${item.description}`);
  return LESSON_CATEGORIES.has(item.category) && !NOT_FOR_LESSON.test(`${item.name} ${item.description}`);
};
const postureFlags = ({ upright, armsDown }) => ({ upright, armsDown });
const words = (name) => name.replace(/^(mgv|casual|conv|posture|bandai)_/, '').replace(/_\d+(_s\d)?$/, '').split('_').filter((w) => !/^\d+$/.test(w));
const KEYWORDS = {
  idle: 'idle stand wait relaxed', open: 'open welcome greet wave hello', emphasize: 'emphasize explain stress beat point', trace: 'trace point show indicate board',
  contrast: 'contrast compare versus balance', question: 'question ask wonder shrug', expand: 'expand wide broad grow', reassure: 'reassure calm settle comfort',
  affirm: 'affirm yes nod agree thumbs', walk: 'walk move stride turn', think: 'think ponder chin consider',
};

async function main() {
  const tgtDoc = await io.read(join(modelsOut, 'teacher', 'teacher.glb'));
  const tgtSkel = readSkeleton(tgtDoc);
  const getDoc = makeDocLoader(io);
  const ctxs = await buildContexts(tgtSkel, getDoc);
  const hub = createMocapSources(tgtSkel);
  const env = { tgtSkel, ctxs, getDoc, SOURCES, hub };

  const built = []; // { entry, clip }
  const failures = [];
  const want = (name) => !only || only.includes(name);

  // 1. Lesson clips.
  for (const spec of CLIPS.filter((c) => want(c.name))) {
    let clip; let source; let license; let speedMps;
    if (spec.pack === 'authored') {
      ({ clip, source } = await authorClip(spec, env));
      license = 'own work (explainGPT)';
    } else {
      const src = SOURCES[spec.pack];
      const anim = (await getDoc(spec.pack)).getRoot().listAnimations().find((a) => a.getName() === spec.src);
      if (!anim) throw new Error(`${spec.name}: no clip ${spec.src} in ${spec.pack}`);
      clip = retargetClip(ctxs[src.rig], anim, { t0: spec.t0 ?? 0, t1: spec.t1 ?? clipDuration(anim), speed: spec.speed ?? 1, mirror: !!spec.mirror, neutralLegs: !!spec.neutralLegs, modify: spec.swing ? armSwing(ctxs[src.rig], spec.swing) : undefined, fps: 30 });
      if (spec.measureSpeed) speedMps = await measureSpeed(spec, ctxs[src.rig], getDoc);
      if (spec.loop) closeLoop(clip);
      const meta = PACKS.find((p) => p.id === src.pack);
      source = `${src.label} (${meta.author}), clip "${spec.src}"${spec.t0 !== undefined ? ` ${spec.t0}-${spec.t1}s` : ''}${spec.mirror ? ', mirrored' : ''}${spec.speed ? `, x${spec.speed} speed` : ''}`;
      license = meta.license;
    }
    const stroke = spec.stroke ?? (['idle', 'walk'].includes(spec.intent) ? r2(clip.duration / 2) : strokeTime(tgtSkel, clip));
    const w = words(spec.name);
    built.push({
      clip,
      entry: {
        name: spec.name, intent: spec.intent, duration: r2(clip.duration), strokeTime: stroke, loop: !!spec.loop, source, license,
        category: 'lesson_core', description: `Lesson clip, ${w.join(' ')}`, keywords: [...new Set([...w, ...KEYWORDS[spec.intent].split(' ')])].join(' '),
        fit: 'good', lesson: true, ...postureFlags(clipStats(tgtSkel, clip)), ...(speedMps ? { speed: speedMps } : {}),
      },
    });
  }

  // 2. The full library.
  const lib = loadLibrary();
  for (const item of lib.filter((c) => want(c.name))) {
    const recipe = RECIPES[item.name];
    try {
      const { clip, source, license } = await buildLibraryClip(item, recipe, env);
      const stats = clipStats(tgtSkel, clip);
      const fit = recipe.fit ?? 'good';
      const stroke = ['idle', 'walk'].includes(item.intent) ? item.strokeTime : strokeTime(tgtSkel, clip);
      built.push({
        clip,
        entry: {
          name: item.name, intent: item.intent, duration: r2(clip.duration), strokeTime: Math.min(stroke, r2(clip.duration)), loop: !!recipe.loop, source, license,
          category: item.category, description: item.description, keywords: item.keywords, fit,
          lesson: lessonClip(item, recipe, stats), ...postureFlags(stats),
        },
      });
    } catch (e) {
      if (!keepGoing) throw e;
      failures.push(`${item.name}: ${e.message}`);
    }
  }
  if (failures.length) console.error(`${failures.length} failed:\n${failures.join('\n')}`);

  // 3. Packs.
  const plan = planPacks(built.map((b) => b.entry));
  // A partial build must not replace the shipped packs with partial ones.
  const outDir = only ? join(assetsSrc, 'anim-preview') : animOut;
  mkdirSync(outDir, { recursive: true });
  if (!only) for (const f of readdirSync(outDir)) if (/^(body|pack)_.*\.glb$/.test(f)) rmSync(join(outDir, f));
  const sizes = {};
  for (const pack of plan) {
    const members = built.filter((b) => pack.names.has(b.entry.name));
    const file = `pack_${pack.id}.glb`;
    await io.write(join(outDir, file), packDocument(members.map((m) => ({ name: m.entry.name, clip: m.clip }))));
    sizes[file] = statSync(join(outDir, file)).size;
    for (const m of members) { m.entry.pack = pack.id; m.entry.file = file; }
  }
  const manifest = built.map((b) => b.entry);
  if (!only || process.argv.includes('--force-manifest')) writeFileSync(join(outDir, 'body_manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
  // Shown from the first frame, before any pack has arrived (web/src/scene/teacher.ts).
  const idle = built.find((b) => b.entry.name === 'idle_relaxed');
  if (!only && idle) writeFileSync(join(outDir, 'start_pose.json'), JSON.stringify(startPose(idle.clip, 'idle_relaxed')) + '\n');
  const total = Object.values(sizes).reduce((a, b) => a + b, 0);
  console.log(`${manifest.length} clips in ${plan.length} packs, ${(total / 1e6).toFixed(1)} MB`);
  for (const [f, s] of Object.entries(sizes)) console.log(` ${f.padEnd(28)} ${(s / 1e3).toFixed(0).padStart(6)} KB`);
}

main().catch((e) => { console.error(e); process.exit(1); });
