import * as THREE from 'three';
import { Document, Logger } from '@gltf-transform/core';

// Minimal BVH reader. Returns joints in file order with their channel layout and the frame table.
export function parseBvh(text) {
  const tok = text.split(/\s+/).filter(Boolean);
  let i = 0;
  const joints = [];
  const stack = [];
  const next = () => tok[i++];
  if (next() !== 'HIERARCHY') throw new Error('not a BVH file');
  const readJoint = (parent) => {
    const kind = next();
    const name = kind === 'End' ? `${parent.name}_end` : next();
    if (kind === 'End') next(); // "Site"
    const j = { name, parent: parent?.index ?? -1, index: joints.length, offset: [0, 0, 0], channels: [], end: kind === 'End' };
    joints.push(j);
    if (next() !== '{') throw new Error(`expected { after ${name}`);
    for (let t = next(); t !== '}'; t = next()) {
      if (t === 'OFFSET') j.offset = [Number(next()), Number(next()), Number(next())];
      else if (t === 'CHANNELS') { const n = Number(next()); for (let c = 0; c < n; c++) j.channels.push(next()); }
      else if (t === 'JOINT' || t === 'End') { i--; readJoint(j); }
      else throw new Error(`unexpected ${t} in ${name}`);
    }
    return j;
  };
  const kind = next();
  if (kind !== 'ROOT') throw new Error('no ROOT');
  i--; readJoint(null);
  void stack;
  if (next() !== 'MOTION') throw new Error('no MOTION');
  next(); const frames = Number(next());
  next(); next(); const frameTime = Number(next());
  const width = joints.reduce((n, j) => n + j.channels.length, 0);
  const data = new Float32Array(frames * width);
  for (let k = 0; k < data.length; k++) data[k] = Number(tok[i++]);
  return { joints, frames, frameTime, width, data };
}

const DEG = Math.PI / 180;
// BVH applies the rotation channels in the order they are listed: R = R_first * R_second * R_third.
export function eulerQuaternion(channels, values) {
  const q = new THREE.Quaternion(); const t = new THREE.Quaternion();
  const axes = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) };
  channels.forEach((c, k) => { if (c.endsWith('rotation')) q.multiply(t.setFromAxisAngle(axes[c[0]], values[k] * DEG)); });
  return q;
}

// Frame f of every joint: { q, t|null }.
export function bvhFrame(bvh, f) {
  const out = [];
  let col = f * bvh.width;
  for (const j of bvh.joints) {
    const n = j.channels.length;
    if (!n) { out.push({ q: new THREE.Quaternion(), t: null }); continue; }
    const vals = Array.from(bvh.data.subarray(col, col + n));
    col += n;
    const pos = [0, 0, 0]; let hasPos = false;
    j.channels.forEach((c, k) => { if (c.endsWith('position')) { pos['XYZ'.indexOf(c[0])] = vals[k]; hasPos = true; } });
    out.push({ q: eulerQuaternion(j.channels, vals), t: hasPos ? pos : null });
  }
  return out;
}

// A glTF document holding the BVH as nodes plus one animation, so the retargeter can treat it like any other source.
// Position channels hold the full local translation in this dataset family (they equal OFFSET for inner joints), so they replace it.
// The rest pose of the nodes is one frame of `rest` ({ bvh, frame }, default the first frame of this file), because the zero pose
// of these files is not a standing pose. Files of one dataset share their skeleton, so one reference pose serves all of them.
export function bvhDocument(bvh, { scale = 0.01, rest: restSpec, name = 'clip', fps = 30, rename = (n) => n } = {}) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  const buffer = doc.createBuffer();
  const scene = doc.createScene('bvh');
  const nodes = bvh.joints.filter((j) => !j.end).map((j) => doc.createNode(rename(j.name)));
  const idx = new Map(); let k = 0;
  for (const j of bvh.joints) if (!j.end) idx.set(j.index, k++);
  const live = bvh.joints.filter((j) => !j.end);
  const rest = bvhFrame(restSpec?.bvh ?? bvh, restSpec?.frame ?? 0);
  for (const j of live) {
    const n = nodes[idx.get(j.index)];
    const r = rest[j.index];
    const t = (r.t ?? j.offset).map((v) => v * scale);
    n.setTranslation(t).setRotation(r.q.toArray());
    if (j.parent < 0) scene.addChild(n); else nodes[idx.get(j.parent)].addChild(n);
  }
  // Resample to the requested fps by taking the nearest source frame.
  const dur = (bvh.frames - 1) * bvh.frameTime;
  const n = Math.max(2, Math.round(dur * fps) + 1);
  const times = Float32Array.from({ length: n }, (_, i) => i / fps);
  const frames = Array.from({ length: n }, (_, i) => bvhFrame(bvh, Math.min(bvh.frames - 1, Math.round((i / fps) / bvh.frameTime))));
  const anim = doc.createAnimation(name);
  const add = (node, path, stride, values) => {
    const input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
    const output = doc.createAccessor().setType(stride === 4 ? 'VEC4' : 'VEC3').setArray(values).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setSampler(sampler).setTargetNode(node).setTargetPath(path));
  };
  for (const j of live) {
    const rot = new Float32Array(n * 4);
    // Keep neighbouring quaternions on the same hemisphere so linear sampling does not take the long way round.
    let prev = null;
    frames.forEach((fr, i) => {
      const q = fr[j.index].q.clone();
      if (prev && q.dot(prev) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      prev = q; rot.set(q.toArray(), i * 4);
    });
    add(nodes[idx.get(j.index)], 'rotation', 4, rot);
    if (rest[j.index].t) {
      const pos = new Float32Array(n * 3);
      frames.forEach((fr, i) => pos.set(fr[j.index].t.map((v) => v * scale), i * 3));
      let moves = false;
      for (let i = 3; i < pos.length; i++) if (Math.abs(pos[i] - pos[i % 3]) > 1e-5) { moves = true; break; }
      if (moves) add(nodes[idx.get(j.index)], 'translation', 3, pos);
    }
  }
  return doc;
}
