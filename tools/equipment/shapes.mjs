import * as THREE from 'three';

/** Open surface from a function of (u, v) in 0..1, for ribbons, flights and walls. */
export function grid(nu, nv, fn) {
  const pos = [];
  const idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Helical flight like the thread of a screw, axis Y from y=0 to y=h. Use a double sided material. */
export function flight(rIn, rOut, h, turns, per = 20) {
  return grid(Math.round(turns * per), 1, (u, v) => {
    const a = u * turns * Math.PI * 2;
    const r = rIn + (rOut - rIn) * v;
    return [Math.cos(a) * r, u * h, Math.sin(a) * r];
  });
}

/** Sample a centripetal curve through 3D points evenly by length. Returns points and tangent angles about Z. */
export function sampleCurve(points, n) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const out = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    out.push({ p: [p.x, p.y, p.z], ang: Math.atan2(t.y, t.x), u });
  }
  return { curve, samples: out, length: curve.getLength() };
}
