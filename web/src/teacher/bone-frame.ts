// Where a bone really points, read from the skeleton after the animation has run. The gaze layer needs this: a clip has its own
// idea of how far the chest and head are turned, and aiming by the root's heading alone leaves the face a few degrees off.
import { Quaternion, Vector3, type Object3D, type SkinnedMesh } from 'three';

export interface BoneFrames {
  /** World yaw (radians, about +Y, 0 faces +Z) of the direction the bone faces, or null for an unknown bone. */
  yaw(name: string): number | null;
  /** Turn of `child` against `parent` about the parent's own up axis, from the bind pose, or null for an unknown bone. */
  twist(parent: string, child: string): number | null;
}

const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Remembers each bone's bind rotation (from the skin when there is one, else the pose at the time of the call) so that a bone's
 * rotation since bind can be applied to the way she faces at rest, +Z of the root.
 */
export function createBoneFrames(root: Object3D, names: readonly string[]): BoneFrames {
  let skin: SkinnedMesh | undefined;
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const m = o as SkinnedMesh;
    if (!skin && m.isSkinnedMesh && m.skeleton) skin = m;
  });
  const bind = new Map<string, Quaternion>();
  const meshBind = new Quaternion();
  const meshNow = new Quaternion();
  // Without a skin the bind pose is the pose now, in the frame the root had then.
  const rootBind = root.getWorldQuaternion(new Quaternion());
  if (skin) skin.bindMatrix.decompose(new Vector3(), meshBind, new Vector3());
  for (const name of names) {
    const bone = root.getObjectByName(name);
    if (!bone) continue;
    const i = skin ? skin.skeleton.bones.indexOf(bone as never) : -1;
    if (skin && i >= 0 && skin.skeleton.boneInverses[i]) {
      const q = new Quaternion();
      skin.skeleton.boneInverses[i]!.clone().invert().decompose(new Vector3(), q, new Vector3());
      bind.set(name, q);
    } else {
      bind.set(name, bone.getWorldQuaternion(new Quaternion()));
    }
  }

  const tmp = new Quaternion();
  const rootQ = new Quaternion();
  // Rotation of the bone since bind, in the world frame of now (the mesh turns with the root, which cancels in the product).
  function delta(name: string): Quaternion | null {
    const bone = root.getObjectByName(name);
    const b = bind.get(name);
    if (!bone || !b) return null;
    const frame = skin ? skin.getWorldQuaternion(meshNow).multiply(tmp.copy(meshBind).invert()) : root.getWorldQuaternion(meshNow).multiply(tmp.copy(rootBind).invert());
    const bindNow = frame.clone().multiply(b);
    return bone.getWorldQuaternion(new Quaternion()).multiply(bindNow.invert());
  }

  return {
    yaw(name) {
      const d = delta(name);
      if (!d) return null;
      const f = new Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(rootQ)).applyQuaternion(d);
      return Math.atan2(f.x, f.z);
    },
    twist(parent, child) {
      const p = root.getObjectByName(parent);
      const c = root.getObjectByName(child);
      const bp = bind.get(parent);
      const bc = bind.get(child);
      if (!p || !c || !bp || !bc) return null;
      const rel = p.getWorldQuaternion(new Quaternion()).invert().multiply(c.getWorldQuaternion(new Quaternion()));
      const rel0 = bp.clone().invert().multiply(bc);
      const d = rel.multiply(rel0.invert());
      const up = new Vector3(0, 1, 0).applyQuaternion(bp.clone().invert());
      return wrapPi(2 * Math.atan2(d.x * up.x + d.y * up.y + d.z * up.z, d.w));
    },
  };
}
