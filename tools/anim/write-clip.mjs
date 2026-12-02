import { Document, Logger } from '@gltf-transform/core';
import { simplifyTrack } from './retarget.mjs';

const ROT_TOL = 0.0035; // radians, about 0.2 degrees
const POS_TOL = 0.0003; // metres

// Writes a clip as a tiny glb: flat bone nodes plus one animation. three.js binds tracks to the teacher by node name.
export function clipDocument(name, clip) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  const buffer = doc.createBuffer();
  const scene = doc.createScene('clip');
  const anim = doc.createAnimation(name);
  const times = Float32Array.from({ length: clip.n }, (_, i) => Math.min(clip.duration, i / clip.fps));
  const nodes = new Map();
  const nodeFor = (bone) => { if (!nodes.has(bone)) { const n = doc.createNode(bone); scene.addChild(n); nodes.set(bone, n); } return nodes.get(bone); };
  const addTrack = (bone, path, stride, values, angular, tol) => {
    const s = simplifyTrack(times, values, stride, tol, angular);
    const input = doc.createAccessor().setType('SCALAR').setArray(s.times).setBuffer(buffer);
    const output = doc.createAccessor().setType(stride === 4 ? 'VEC4' : 'VEC3').setArray(s.values).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setSampler(sampler).setTargetNode(nodeFor(bone)).setTargetPath(path));
  };
  for (const [bone, values] of clip.rot) addTrack(bone, 'rotation', 4, values, true, ROT_TOL);
  addTrack('pelvis', 'translation', 3, clip.pos, false, POS_TOL);
  return doc;
}

// Several clips in one glb: the bone nodes are shared and every clip is one animation named after it.
// three.js binds an animation's tracks to the teacher by node name, so a pack loads like a single clip file.
export function packDocument(clips) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  const buffer = doc.createBuffer();
  const scene = doc.createScene('pack');
  const nodes = new Map();
  const nodeFor = (bone) => { if (!nodes.has(bone)) { const n = doc.createNode(bone); scene.addChild(n); nodes.set(bone, n); } return nodes.get(bone); };
  for (const { name, clip } of clips) {
    const anim = doc.createAnimation(name);
    const times = Float32Array.from({ length: clip.n }, (_, i) => Math.min(clip.duration, i / clip.fps));
    const addTrack = (bone, path, stride, values, angular, tol) => {
      const s = simplifyTrack(times, values, stride, tol, angular);
      const input = doc.createAccessor().setType('SCALAR').setArray(s.times).setBuffer(buffer);
      const output = doc.createAccessor().setType(stride === 4 ? 'VEC4' : 'VEC3').setArray(s.values).setBuffer(buffer);
      const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
      anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setSampler(sampler).setTargetNode(nodeFor(bone)).setTargetPath(path));
    };
    for (const [bone, values] of clip.rot) addTrack(bone, 'rotation', 4, values, true, ROT_TOL);
    addTrack('pelvis', 'translation', 3, clip.pos, false, POS_TOL);
  }
  return doc;
}
