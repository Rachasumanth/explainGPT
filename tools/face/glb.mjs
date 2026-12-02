// Face clip packs as standard glTF binaries. One node carries a mesh with one (empty) morph target per ARKit
// name, each clip is an animation with a single `weights` channel. Weights are stored as normalized uint16.
// Any glTF viewer opens a pack, and the web loader reads the same accessors without three.js.
import { Document, NodeIO } from '@gltf-transform/core';

const toU16 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535);

/** `clips`: [{ name, loop, times, channels: {name: number[]} }]. `targets`: ordered channel names. */
export async function packToGlb(clips, targets, meta = {}) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  doc.getRoot().getAsset().generator = 'explainGPT tools/face';
  const zero = doc.createAccessor('zero').setType('VEC3').setArray(new Float32Array(9)).setBuffer(buffer);
  const position = doc.createAccessor('position').setType('VEC3').setArray(new Float32Array([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0])).setBuffer(buffer);
  const prim = doc.createPrimitive().setAttribute('POSITION', position);
  for (const name of targets) prim.addTarget(doc.createPrimitiveTarget(name).setAttribute('POSITION', zero));
  const mesh = doc.createMesh('face_weights').addPrimitive(prim).setWeights(new Array(targets.length).fill(0)).setExtras({ targetNames: targets });
  const node = doc.createNode('FaceClips').setMesh(mesh);
  doc.createScene('face').addChild(node);
  doc.getRoot().setExtras({ pack: meta });

  const timeCache = new Map();
  for (const clip of clips) {
    const key = clip.times.join(',');
    let input = timeCache.get(key);
    if (!input) {
      input = doc.createAccessor(`t${timeCache.size}`).setType('SCALAR').setArray(new Float32Array(clip.times)).setBuffer(buffer);
      timeCache.set(key, input);
    }
    const out = new Uint16Array(clip.times.length * targets.length);
    for (let i = 0; i < clip.times.length; i++) {
      for (let j = 0; j < targets.length; j++) out[i * targets.length + j] = toU16(clip.channels[targets[j]]?.[i] ?? 0);
    }
    const output = doc.createAccessor(`w_${clip.name}`).setType('SCALAR').setArray(out).setNormalized(true).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    const channel = doc.createAnimationChannel().setTargetNode(node).setTargetPath('weights').setSampler(sampler);
    doc.createAnimation(clip.name).addSampler(sampler).addChannel(channel).setExtras({ loop: clip.loop });
  }
  return new NodeIO().writeBinary(doc);
}

/** Reads a pack back with glTF-Transform. Returns per-channel tracks like the web loader does. */
export async function readPack(bytes) {
  const doc = await new NodeIO().readBinary(bytes);
  const mesh = doc.getRoot().listMeshes()[0];
  const targets = mesh.getExtras().targetNames;
  const clips = doc.getRoot().listAnimations().map((a) => {
    const sampler = a.listSamplers()[0];
    const times = Array.from(sampler.getInput().getArray());
    const raw = sampler.getOutput().getArray();
    const tracks = {};
    targets.forEach((name, j) => {
      const values = times.map((_, i) => raw[i * targets.length + j] / 65535);
      if (Math.max(...values) > 0.002) tracks[name] = { times, values };
    });
    return { name: a.getName(), duration: times[times.length - 1], loop: Boolean(a.getExtras().loop), tracks };
  });
  return { targets, clips, meta: doc.getRoot().getExtras().pack };
}
