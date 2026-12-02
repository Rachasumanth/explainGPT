import * as THREE from 'three';
import { noise3 } from '../../kit.mjs';
import { bladeGeo } from '../../plantparts.mjs';

// A strawberry in centimetres, standing on its blunt tip with the calyx on top. About 200 small seeds (achenes) sit in shallow dimples
// laid out on a staggered grid along the skin. Skin, seeds, calyx and stem are the cutaway shell, the flesh and the white-pink core show in the cut.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A strawberry with glossy red skin dotted with small seeds in shallow dimples, a leafy green calyx on a short stem, pale red flesh and a white core. Cut it open, or point out the seeds, which are really tiny fruits.',
};

const PROFILE = [[0, 0], [0.5, 0.03], [0.95, 0.5], [1.5, 1.3], [2.0, 2.3], [2.3, 3.3], [2.2, 4.0], [1.3, 4.4], [0.5, 4.35], [0, 4.25]];
const H = 4.5;

// Seed sites: staggered rows along the meridian, seen from outside. Returns point, outward normal and meridian tangent.
function sites() {
  const curve = new THREE.SplineCurve(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)));
  const pts = curve.getSpacedPoints(240);
  const out = [];
  let acc = 0;
  let row = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += pts[i].distanceTo(pts[i - 1]);
    if (acc < 0.46) continue;
    acc = 0;
    const p = pts[i];
    if (p.y < 0.45 || p.y > 4.0 || p.x < 0.4) continue;
    const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[i - 1]).normalize();
    const n = Math.max(5, Math.round((2 * Math.PI * p.x) / 0.5));
    for (let k = 0; k < n; k++) {
      const a = ((k + (row % 2) * 0.5 + 0.28 * Math.sin(k * 12.9 + row * 7.3)) / n) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      out.push({ p: new THREE.Vector3(p.x * ca, p.y, p.x * sa), n: new THREE.Vector3(t.y * ca, -t.x, t.y * sa).normalize(), t: new THREE.Vector3(t.x * ca, t.y, t.x * sa).normalize() });
    }
    row++;
  }
  return out;
}

export async function build(b) {
  const { G } = b;
  const nz = noise3(23);
  const S = sites();
  const skin = b.part('skin', b.root, { label: 'Skin', info: 'A thin, glossy red skin that holds in the juice. It is a little paler at the tip, where the fruit ripens last, and the red comes from pigments called anthocyanins that build up as the fruit ripens.' });
  let geo = G.profile(PROFILE, { seg: 96, smooth: 10 });
  // Shallow dimples: pull the skin in near each seed, and darken the rim a little.
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const near = (x, y, z) => { let best = 9; for (const s of S) { const d = Math.hypot(x - s.p.x, y - s.p.y, z - s.p.z); if (d < best) best = d; } return best; };
  for (let i = 0; i < pos.count; i++) {
    const f = Math.max(0, 1 - near(pos.getX(i), pos.getY(i), pos.getZ(i)) / 0.2);
    const k = 0.06 * f * f * (3 - 2 * f);
    pos.setXYZ(i, pos.getX(i) - nor.getX(i) * k, pos.getY(i) - nor.getY(i) * k, pos.getZ(i) - nor.getZ(i) * k);
  }
  geo = G.smooth(geo);
  G.paint(geo, (x, y, z) => {
    const d = near(x, y, z);
    const dark = d < 0.2 ? 0.78 + 0.22 * (d / 0.2) : 1;
    const pale = Math.max(0, 1 - y / 1.6) * 0.5;
    const v = 0.9 + nz(x * 1.5, y * 1.5, z * 1.5) * 0.12;
    return [Math.min(1, (0.74 * v + pale * 0.2)) * dark, (0.06 + pale * 0.3) * dark, (0.07 + pale * 0.1) * dark];
  });
  b.add(skin, geo, b.std('#ffffff', { rough: 0.5, coat: 0.3, double: true, name: 'skin' }));

  const seeds = b.part('seeds', b.root, { label: 'Seeds', info: 'About 200 small seeds, each one a separate tiny fruit called an achene with one real seed inside. They sit in shallow dimples all over the skin, which is why a strawberry is not a true berry. The red flesh is only the swollen base of the flower.' });
  const dots = S.map((s, i) => {
    const g = G.sphere(1, 7, 5);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(s.t.clone().cross(s.n).normalize().multiplyScalar(0.07), s.t.clone().multiplyScalar(0.14), s.n.clone().multiplyScalar(0.06)).setPosition(s.p.clone().addScaledVector(s.n, -0.035 + 0.01 * ((i * 7) % 3))));
    return g;
  });
  b.add(seeds, G.merge(dots), b.std('#b3ad4a', { rough: 0.55, coat: 0.2, name: 'achene' }));

  const flesh = b.part('flesh', b.root, { label: 'Flesh', info: 'Juicy pale red flesh, about 90 per cent water. It is redder and sweeter near the skin and paler towards the middle.' });
  b.add(flesh, G.profile(PROFILE.map(([r, y]) => [r * 0.93, y * 0.93 + 0.1]), { seg: 48, smooth: 6 }), b.std('#ec6a6a', { rough: 0.55, coat: 0.2, double: true, name: 'flesh' }));
  const core = b.part('core', b.root, { label: 'Core', info: 'A white-pink core in the middle that joins the fruit to the stalk. Thin strands run from it out to each seed and carry water and sugar to them.' });
  b.add(core, G.blob(1, { seed: 4, amp: 0.03, ws: 20, hs: 14, squash: [0.6, 1.5, 0.6] }), b.std('#fbe4e0', { rough: 0.6, double: true, name: 'core' }), { p: [0, 2.4, 0] });
  const strands = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const y = 1.5 + (k % 3) * 0.7;
    strands.push(G.sweep([[0, y, 0], [Math.cos(a) * 0.9, y + 0.15, Math.sin(a) * 0.9], [Math.cos(a) * 1.7, y + 0.1, Math.sin(a) * 1.7]], 0.04, { seg: 6, radial: 4 }));
  }
  b.add(core, G.merge(strands), b.std('#f6d3cf', { rough: 0.6, name: 'strand' }));

  const calyx = b.part('calyx', b.root, { label: 'Calyx', info: 'A leafy cap of green sepals, the small leaves that wrapped the flower bud. Fresh, bright green sepals show a strawberry was picked recently, and they wilt and brown as it ages.' });
  const sep = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const len = 1.7 + 0.35 * ((i * 5) % 3);
    const g = bladeGeo(G, len, 0.85, 0.06, { belly: 0.3 });
    g.rotateX(0.2 + 0.06 * (i % 2));
    g.rotateY(a);
    g.translate(Math.sin(a) * 0.12, 4.62, Math.cos(a) * 0.12);
    sep.push(g);
  }
  sep.push(G.at(G.hemi(0.75, 14, 6), { p: [0, 4.2, 0], s: [1, 0.55, 1] }));
  b.add(calyx, G.merge(sep), b.std('#4c9a3e', { rough: 0.65, double: true, name: 'sepal' }));
  const stem = b.part('stem', b.root, { label: 'Stem', info: 'A short green stalk that joined the strawberry to the plant. Pulling it off leaves a small hole in the top of the fruit.' });
  b.add(stem, G.sweep([[0, 4.3, 0], [0.03, 4.8, 0.01], [0.12, 5.2, 0.04]], 0.14, { seg: 8, radial: 8 }), b.std('#5f8f3a', { rough: 0.75, name: 'stem' }));
}

const shell = ['part_skin', 'part_seeds', 'part_calyx', 'part_stem', 'part_flesh'];
export const actions = [
  { id: 'cutaway', label: 'Cut open', description: 'Slices the strawberry in half to show the pale red flesh and the white-pink core in the middle.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
  { id: 'show_seeds', label: 'Point out the seeds', description: 'The seeds glow. Each yellow-green dot on the outside is a tiny fruit with one seed inside, so the red flesh is a swollen flower base that carries its fruits on the outside.', parts: ['part_seeds', 'part_skin'], params: {}, durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_seeds' }] },
];
