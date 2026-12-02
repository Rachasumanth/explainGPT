// Retargets open-licensed animation clips onto the teacher skeleton: web/public/anim/body_*.glb + body_manifest.json
// Usage: node tools/retarget-anim.mjs [--only=name1,name2]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SOURCES, buildContexts, makeDocLoader } from './anim/context.mjs';
import { CLIPS } from './anim/clips.mjs';
import { PACKS } from './anim/packs.mjs';
import { retargetClip, closeLoop } from './anim/retarget.mjs';
import { clipDocument } from './anim/write-clip.mjs';
import { clipDuration, readSkeleton, sampleAnimation, worldPose } from './anim/skeleton.mjs';
import { strokeTime } from './anim/stroke.mjs';
import { authorClip } from './anim/author.mjs';
import { createIO } from './lib/gltf-io.mjs';
import { animOut, assetsSrc, modelsOut } from './lib/paths.mjs';

const preview = process.argv.find((a) => a.startsWith('--preview='))?.split('=')[1]?.split(',');
const only = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1]?.split(',');
const io = createIO();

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

async function main() {
  const tgtDoc = await io.read(join(modelsOut, 'teacher', 'teacher.glb'));
  const tgtSkel = readSkeleton(tgtDoc);
  const getDoc = makeDocLoader(io);
  const ctxs = await buildContexts(tgtSkel, getDoc);

  const outDir = preview ? join(assetsSrc, 'anim-preview') : animOut;
  mkdirSync(outDir, { recursive: true });
  const manifest = [];
  let specs = CLIPS.filter((c) => !only || only.includes(c.name));
  if (preview) {
    specs = [];
    for (const key of preview) {
      const d = await getDoc(key);
      for (const a of d.getRoot().listAnimations()) if (a.getName() !== 'T-Pose' && a.getName() !== 'A_TPose' && !a.getName().endsWith('_Pose')) specs.push({ name: `${key}_${a.getName()}`, intent: 'preview', pack: key, src: a.getName() });
    }
  }
  for (const spec of specs) {
    let clip; let source; let license; let speedMps;
    if (spec.pack === 'authored') {
      ({ clip, source } = await authorClip(spec, { tgtSkel, ctxs, getDoc, SOURCES }));
      license = 'own work (explainGPT)';
    } else {
      const src = SOURCES[spec.pack];
      const doc = await getDoc(spec.pack);
      const anim = doc.getRoot().listAnimations().find((a) => a.getName() === spec.src);
      if (!anim) throw new Error(`${spec.name}: no clip ${spec.src} in ${spec.pack}`);
      const full = clipDuration(anim);
      clip = retargetClip(ctxs[src.rig], anim, { t0: spec.t0 ?? 0, t1: spec.t1 ?? full, speed: spec.speed ?? 1, mirror: !!spec.mirror, neutralLegs: !!spec.neutralLegs, fps: 30 });
      if (spec.measureSpeed) speedMps = await measureSpeed(spec, ctxs[src.rig], getDoc);
      if (spec.loop) closeLoop(clip);
      const meta = PACKS.find((p) => p.id === src.pack);
      source = `${src.label} (${meta.author}), clip "${spec.src}"${spec.t0 !== undefined ? ` ${spec.t0}-${spec.t1}s` : ''}${spec.mirror ? ', mirrored' : ''}${spec.speed ? `, x${spec.speed} speed` : ''}`;
      license = meta.license;
    }
    const stroke = spec.stroke ?? (['idle', 'walk'].includes(spec.intent) ? Math.round((clip.duration / 2) * 100) / 100 : strokeTime(tgtSkel, clip));
    const file = `body_${spec.name}.glb`;
    await io.write(join(outDir, file), clipDocument(spec.name, clip));
    manifest.push({ name: spec.name, intent: spec.intent, duration: Math.round(clip.duration * 100) / 100, strokeTime: stroke, loop: !!spec.loop, source, license, file, ...(speedMps ? { speed: speedMps } : {}) });
  }

  if (!only && !preview) writeFileSync(join(animOut, 'body_manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${manifest.length} clips`);
  for (const m of manifest) console.log(` ${m.name.padEnd(24)} ${m.intent.padEnd(10)} ${String(m.duration).padStart(5)}s stroke ${m.strokeTime}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
