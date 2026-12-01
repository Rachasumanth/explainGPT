import * as THREE from 'three';

// Reads every node of a gltf scene as a bone with its rest transform, in parent-first order.
export function readSkeleton(doc) {
  const bones = new Map();
  const order = [];
  const walk = (node, parent) => {
    const name = node.getName();
    const bone = { name, node, parent, children: [], rest: { t: new THREE.Vector3(...node.getTranslation()), q: new THREE.Quaternion(...node.getRotation()), s: new THREE.Vector3(...node.getScale()) } };
    if (parent) parent.children.push(bone);
    if (name && !bones.has(name)) bones.set(name, bone);
    order.push(bone);
    node.listChildren().forEach((c) => walk(c, bone));
  };
  doc.getRoot().listScenes()[0].listChildren().forEach((n) => walk(n, null));
  return { bones, order };
}

const m4 = new THREE.Matrix4();
export function localMatrix(t, q, s) { return m4.compose(t, q, s).clone(); }

// World transforms for all bones given per-bone local overrides (Map name -> {q, t}). Returns Map name -> {q, p}.
export function worldPose(skel, locals = new Map()) {
  const world = new Map();
  const mats = new Map();
  for (const b of skel.order) {
    const o = locals.get(b.name);
    const m = localMatrix(o?.t ?? b.rest.t, o?.q ?? b.rest.q, b.rest.s);
    const wm = b.parent ? mats.get(b.parent).clone().multiply(m) : m;
    mats.set(b, wm);
    const p = new THREE.Vector3(); const q = new THREE.Quaternion(); const s = new THREE.Vector3();
    wm.decompose(p, q, s);
    world.set(b.name, { q, p });
  }
  return world;
}

// Samples a gltf animation's channels at time t into Map name -> {q?, t?}.
export function sampleAnimation(animation, t) {
  const out = new Map();
  for (const ch of animation.listChannels()) {
    const name = ch.getTargetNode()?.getName();
    const path = ch.getTargetPath();
    if (!name || (path !== 'rotation' && path !== 'translation')) continue;
    const sampler = ch.getSampler();
    const times = sampler.getInput().getArray(); const vals = sampler.getOutput().getArray();
    const stride = path === 'rotation' ? 4 : 3;
    let i = 0;
    while (i < times.length - 2 && times[i + 1] < t) i++;
    const t0 = times[i]; const t1 = times[Math.min(i + 1, times.length - 1)];
    const k = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0;
    const e = out.get(name) ?? {};
    if (path === 'rotation') {
      const a = new THREE.Quaternion().fromArray(vals, i * 4); const b = new THREE.Quaternion().fromArray(vals, Math.min(i + 1, times.length - 1) * 4);
      e.q = a.slerp(b, k);
    } else {
      const a = new THREE.Vector3().fromArray(vals, i * 3); const b = new THREE.Vector3().fromArray(vals, Math.min(i + 1, times.length - 1) * 3);
      e.t = a.lerp(b, k);
    }
    out.set(name, e);
    void stride;
  }
  return out;
}

export function clipDuration(animation) {
  return Math.max(...animation.listSamplers().map((s) => s.getInput().getMax([0])[0]));
}
