import * as THREE from 'three';
import { Document, Logger } from '@gltf-transform/core';

// Reader for the CMU Acclaim formats (.asf skeleton, .amc motion), turned into a glTF document the retargeter can read.
// Conventions follow Lander, "Working with Motion Capture File Formats": a bone's rest direction is given in the world frame
// of the rest pose, `axis` is the orientation of its channel frame in that world frame and the channel rotation M acts
// in that frame, so the world-space turn of the bone is C M C^-1. M applies the listed channels in order, first one first.
const DEG = Math.PI / 180;
// ASF length units: 1 unit is 1/0.45 inch.
export const CMU_UNIT = 2.54 / 0.45 / 100;

export function parseAsf(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const bones = new Map();
  const root = { name: 'root', children: [], dir: [0, 0, 0], length: 0, axis: [0, 0, 0], dof: [] };
  bones.set('root', root);
  let i = lines.findIndex((l) => l === ':bonedata') + 1;
  for (; i < lines.length && !lines[i].startsWith(':hierarchy'); i++) {
    if (lines[i] !== 'begin') continue;
    const b = { children: [], dof: [], axis: [0, 0, 0], axisOrder: 'XYZ', dir: [0, 0, 0], length: 0 };
    for (i++; lines[i] !== 'end'; i++) {
      const [k, ...v] = lines[i].split(/\s+/);
      if (k === 'name') b.name = v[0];
      else if (k === 'direction') b.dir = v.map(Number);
      else if (k === 'length') b.length = Number(v[0]);
      else if (k === 'axis') { b.axis = v.slice(0, 3).map(Number); b.axisOrder = v[3] ?? 'XYZ'; }
      else if (k === 'dof') b.dof = v;
    }
    bones.set(b.name, b);
  }
  i = lines.findIndex((l) => l.startsWith(':hierarchy')) + 2;
  for (; lines[i] !== 'end'; i++) {
    const [p, ...kids] = lines[i].split(/\s+/);
    for (const k of kids) { bones.get(p).children.push(k); bones.get(k).parent = p; }
  }
  return { bones, rootOrder: lines.find((l) => l.startsWith('order'))?.split(/\s+/).slice(1) ?? ['TX', 'TY', 'TZ', 'RX', 'RY', 'RZ'] };
}

export function parseAmc(text) {
  const frames = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l || l.startsWith('#') || l.startsWith(':')) continue;
    if (/^\d+$/.test(l)) { cur = {}; frames.push(cur); continue; }
    const [name, ...vals] = l.split(/\s+/);
    if (cur) cur[name] = vals.map(Number);
  }
  return frames;
}

const AXIS = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
// Rotation from (angle per axis, axis names in application order): the first listed axis is applied first.
function rotation(axes, degrees) {
  const q = new THREE.Quaternion(); const t = new THREE.Quaternion();
  axes.forEach((a, k) => q.premultiply(t.setFromAxisAngle(AXIS[a], degrees[k] * DEG)));
  return q;
}

// With no frames the document is the skeleton in its zero pose (a standing T-pose with flat feet).
export function asfDocument(asf, frames, { name = 'clip', fps = 30, srcFps = 120, scale = CMU_UNIT } = {}) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  const buffer = doc.createBuffer();
  const scene = doc.createScene('asf');
  const order = [];
  const walk = (n) => { order.push(n); for (const c of asf.bones.get(n).children) walk(c); };
  walk('root');
  const nodes = new Map(order.map((n) => [n, doc.createNode(n)]));
  const C = new Map(); const Cinv = new Map();
  for (const n of order) {
    const b = asf.bones.get(n);
    const letters = (b.axisOrder ?? 'XYZ').toLowerCase().split('');
    const q = rotation(letters, letters.map((l) => b.axis['xyz'.indexOf(l)]));
    C.set(n, q); Cinv.set(n, q.clone().invert());
    const node = nodes.get(n);
    if (b.parent) {
      const p = asf.bones.get(b.parent);
      node.setTranslation(p.dir.map((v) => v * p.length * scale));
      nodes.get(b.parent).addChild(node);
    } else scene.addChild(node);
  }
  const count = Math.max(2, Math.floor((frames.length - 1) / (srcFps / fps)) + 1);
  const times = Float32Array.from({ length: count }, (_, i) => i / fps);
  const anim = doc.createAnimation(name);
  const add = (node, path, stride, values) => {
    const input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
    const output = doc.createAccessor().setType(stride === 4 ? 'VEC4' : 'VEC3').setArray(values).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setSampler(sampler).setTargetNode(node).setTargetPath(path));
  };
  const pick = (i) => frames[Math.min(frames.length - 1, Math.round(i * (srcFps / fps)))];
  for (const n of order) {
    const b = asf.bones.get(n);
    const rot = new Float32Array(count * 4);
    let prev = null;
    for (let i = 0; i < count; i++) {
      const v = pick(i)[n];
      let q = new THREE.Quaternion();
      if (n === 'root') {
        const ch = asf.rootOrder.map((c) => c.toUpperCase());
        const axes = ch.filter((c) => c.startsWith('R')).map((c) => c[1].toLowerCase());
        q = rotation(axes, ch.map((c, k) => [c, v?.[k]]).filter(([c]) => c.startsWith('R')).map(([, x]) => x ?? 0));
      } else if (v && b.dof.length) {
        q = C.get(n).clone().multiply(rotation(b.dof.map((d) => d[1]), v)).multiply(Cinv.get(n));
      }
      if (prev && q.dot(prev) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      prev = q; rot.set(q.toArray(), i * 4);
    }
    add(nodes.get(n), 'rotation', 4, rot);
  }
  const pos = new Float32Array(count * 3);
  const ch = asf.rootOrder.map((c) => c.toUpperCase());
  for (let i = 0; i < count; i++) {
    const v = pick(i).root ?? [];
    ['X', 'Y', 'Z'].forEach((a, k) => { pos[i * 3 + k] = (v[ch.indexOf(`T${a}`)] ?? 0) * scale; });
  }
  add(nodes.get('root'), 'translation', 3, pos);
  return doc;
}
