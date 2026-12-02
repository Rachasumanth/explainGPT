import {
  AdditiveBlending, BackSide, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Line, LineBasicMaterial,
  Mesh, MeshBasicMaterial, Object3D, Points, PointsMaterial, RingGeometry, ShaderMaterial, SRGBColorSpace, Sprite, SpriteMaterial, Vector3,
} from 'three';
import { createEmitter } from '../particles';
import { materialsOf, meshesOf, boxOf, targetsByName } from '../item';
import { flameMotion } from './motion';
import { ACCENT, easeOutBack, effectSize, randomIn, softTexture, type EffectCtx, type EffectDef } from './util';

const v = new Vector3();

const S = effectSize;

export const vaporPlume: EffectDef = {
  pattern: /evaporation|liquid|ocean|water|barrel|crater/,
  create(ctx) {
    const { box } = ctx;
    const s = S(ctx);
    const e = createEmitter({
      count: 36, color: '#f4f8fb', blending: 'normal', opacity: 0.4, grow: 2.4,
      size: [s * 0.07, s * 0.12], life: [1.6, 2.6],
      spawn(p, vel) {
        const w = (box.max.x - box.min.x) * 0.35;
        const d = (box.max.z - box.min.z) * 0.35;
        p.set((box.min.x + box.max.x) / 2 + (Math.random() - 0.5) * w, box.max.y, (box.min.z + box.max.z) / 2 + (Math.random() - 0.5) * d);
        vel.set((Math.random() - 0.5) * s * 0.05, s * (0.12 + Math.random() * 0.08), (Math.random() - 0.5) * s * 0.05);
      },
    });
    ctx.item.model.add(e.points);
    return { update: (dt) => e.update(dt), dispose: () => e.dispose() };
  },
};

export const bubbleRise: EffectDef = {
  pattern: /liquid|water|ocean|oasis|glass/,
  create(ctx) {
    const { box } = ctx;
    const s = S(ctx);
    const h = Math.max(box.max.y - box.min.y, s * 0.1);
    const speed = Math.max(s * 0.18, h * 0.5);
    const e = createEmitter({
      count: 30, color: '#eaf7ff', blending: 'normal', opacity: 0.75,
      size: [s * 0.022, s * 0.04], life: [(h * 0.8) / speed, (h * 1.0) / speed],
      spawn(p, vel) {
        const cx = (box.min.x + box.max.x) / 2;
        const cz = (box.min.z + box.max.z) / 2;
        const rx = (box.max.x - box.min.x) * 0.3;
        const rz = (box.max.z - box.min.z) * 0.3;
        p.set(cx + (Math.random() * 2 - 1) * rx, box.min.y + h * 0.1, cz + (Math.random() * 2 - 1) * rz);
        vel.set((Math.random() - 0.5) * s * 0.02, speed * (0.8 + Math.random() * 0.4), (Math.random() - 0.5) * s * 0.02);
      },
    });
    ctx.item.model.add(e.points);
    return { update: (dt) => e.update(dt), dispose: () => e.dispose() };
  },
};

export const rainStreaks: EffectDef = {
  pattern: /rain/,
  create(ctx) {
    const { box, item } = ctx;
    const whole = ctx.targets.length === 0;
    const top = box.max.y;
    const bottom = whole ? box.min.y + (box.max.y - box.min.y) * 0.1 : box.min.y;
    const fall = Math.max(top - bottom, item.size * 0.2);
    const speed = item.size * 1.1;
    const e = createEmitter({
      count: 90, color: '#8cc4ff', blending: 'normal', opacity: 0.85, shape: 'streak',
      size: [item.size * 0.05, item.size * 0.08], life: [(fall / speed) * 0.95, (fall / speed) * 1.05],
      spawn(p, vel) {
        randomIn(box, p);
        p.y = top;
        vel.set(0, -speed, 0);
      },
    });
    item.model.add(e.points);
    return { update: (dt) => e.update(dt), dispose: () => e.dispose() };
  },
};

export const flameFlicker: EffectDef = {
  pattern: /flame|barrel|burner|crater|wick/,
  create(ctx) {
    const { box, item } = ctx;
    const s = S(ctx);
    const flames = targetsByName(item, /flame/);
    const motion = flames.length ? flameMotion(flames) : null;
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (box.min.z + box.max.z) / 2;
    const radius = Math.min(box.max.x - box.min.x, box.max.z - box.min.z) * 0.18;
    // A rocket plume leaves the top of its box and runs downwards.
    const dir = ctx.params.down === true ? -1 : 1;
    const mk = (color: string, size: [number, number], rise: number, life: [number, number], count: number, r: number) => createEmitter({
      count, color, blending: 'add', grow: 0.35, size, life,
      spawn(p, vel) {
        const a = Math.random() * Math.PI * 2;
        const rr = Math.random() * r;
        p.set(cx + Math.cos(a) * rr, box.max.y, cz + Math.sin(a) * rr);
        vel.set((Math.random() - 0.5) * s * 0.03, dir * s * rise * (0.7 + Math.random() * 0.6), (Math.random() - 0.5) * s * 0.03);
      },
    });
    const outer = mk('#ff7a1a', [s * 0.1, s * 0.17], 0.22, [0.35, 0.7], 26, radius);
    const core = mk('#fff0a6', [s * 0.06, s * 0.1], 0.16, [0.25, 0.5], 16, radius * 0.5);
    item.model.add(outer.points, core.points);
    return {
      update(dt, t) { outer.update(dt); core.update(dt); motion?.update(t); },
      dispose() { outer.dispose(); core.dispose(); motion?.dispose(); },
    };
  },
};

export const sparkArc: EffectDef = {
  pattern: /terminal|brush|electrode/,
  create(ctx) {
    const { item, box } = ctx;
    const s = S(ctx);
    const ends: Vector3[] = [];
    if (ctx.targets.length >= 2) {
      for (const t of ctx.targets.slice(0, 2)) {
        const b = boxOf(item, t);
        ends.push(new Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2));
      }
    } else {
      const y = box.max.y + s * 0.02;
      const z = (box.min.z + box.max.z) / 2;
      ends.push(new Vector3(box.min.x + (box.max.x - box.min.x) * 0.2, y, z), new Vector3(box.max.x - (box.max.x - box.min.x) * 0.2, y, z));
    }
    const [a, b] = ends as [Vector3, Vector3];
    const SEG = 18;
    const lines = [0, 1, 2].map((k) => {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
      const mat = new LineBasicMaterial({ color: k === 0 ? '#ffffff' : '#9fd0ff', transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false });
      const line = new Line(geo, mat);
      line.frustumCulled = false;
      line.renderOrder = 12;
      item.model.add(line);
      return { geo, mat, line };
    });
    const dir = new Vector3().subVectors(b, a);
    const len = dir.length();
    const side = new Vector3(-dir.z, 0.0001, dir.x).normalize();
    const up = new Vector3(0, 1, 0);
    let acc = 1;
    const regen = () => {
      for (const l of lines) {
        const attr = l.geo.getAttribute('position');
        for (let i = 0; i <= SEG; i++) {
          const f = i / SEG;
          const j = i === 0 || i === SEG ? 0 : (Math.random() - 0.5) * len * 0.22 + Math.sin(f * Math.PI) * len * 0.1;
          const k = i === 0 || i === SEG ? 0 : (Math.random() - 0.5) * len * 0.12;
          v.copy(a).addScaledVector(dir, f).addScaledVector(up, j).addScaledVector(side, k);
          attr.setXYZ(i, v.x, v.y, v.z);
        }
        attr.needsUpdate = true;
        l.mat.opacity = 0.35 + Math.random() * 0.65;
      }
    };
    return {
      update(dt) {
        acc += dt;
        if (acc > 0.06) { acc = 0; regen(); }
      },
      dispose() { for (const l of lines) { l.line.removeFromParent(); l.geo.dispose(); l.mat.dispose(); } },
    };
  },
};

export const magnetFieldLines: EffectDef = {
  pattern: /north|south|magnet/,
  create(ctx) {
    const { item, box } = ctx;
    const size = box.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    const alongX = size.x >= size.z;
    const half = Math.max(alongX ? size.x : size.z, 0.01) / 2;
    const axis = alongX ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
    const other = alongX ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0);
    const up = new Vector3(0, 1, 0);
    const curves: Vector3[][] = [];
    const N = 40;
    for (const k of [0.55, 1.1]) {
      for (let r = 0; r < 6; r++) {
        const roll = (r / 6) * Math.PI * 2;
        const radial = new Vector3().addScaledVector(up, Math.cos(roll)).addScaledVector(other, Math.sin(roll));
        const pts: Vector3[] = [];
        for (let i = 0; i <= N; i++) {
          const phi = (i / N) * Math.PI;
          pts.push(centre.clone().addScaledVector(axis, Math.cos(phi) * half * 1.15).addScaledVector(radial, Math.sin(phi) * half * k));
        }
        curves.push(pts);
      }
    }
    const group = new Object3D();
    const lineMat = new LineBasicMaterial({ color: '#7fd6ff', transparent: true, opacity: 0.4, depthWrite: false });
    const geos: BufferGeometry[] = [];
    for (const c of curves) {
      const g = new BufferGeometry().setFromPoints(c);
      geos.push(g);
      group.add(new Line(g, lineMat));
    }
    const DOTS = 6;
    const total = curves.length * DOTS;
    const dotGeo = new BufferGeometry();
    dotGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(total * 3), 3));
    const scale = item.fit;
    const dotMat = new PointsMaterial({
      map: softTexture(), color: '#d8f4ff', size: item.size * 0.05 * scale, transparent: true, depthWrite: false, blending: AdditiveBlending,
    });
    const dots = new Points(dotGeo, dotMat);
    dots.frustumCulled = false;
    group.add(dots);
    item.model.add(group);
    return {
      update(_dt, t) {
        const attr = dotGeo.getAttribute('position');
        let n = 0;
        curves.forEach((c, ci) => {
          for (let d = 0; d < DOTS; d++) {
            const f = (t * 0.35 + d / DOTS + ci * 0.07) % 1;
            const fi = f * N;
            const i0 = Math.min(N - 1, Math.floor(fi));
            const a = c[i0] as Vector3;
            const b = c[i0 + 1] as Vector3;
            v.lerpVectors(a, b, fi - i0);
            attr.setXYZ(n++, v.x, v.y, v.z);
          }
        });
        attr.needsUpdate = true;
      },
      dispose() {
        group.removeFromParent();
        for (const g of geos) g.dispose();
        lineMat.dispose(); dotGeo.dispose(); dotMat.dispose();
      },
    };
  },
};

function beam(a: Vector3, b: Vector3, radius: number, color: string, opacity: number) {
  const len = a.distanceTo(b);
  const geo = new CylinderGeometry(radius, radius, len, 8, 1, true);
  const mat = new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  const mesh = new Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), v.copy(b).sub(a).normalize());
  mesh.renderOrder = 11;
  mesh.userData.noPick = true;
  return mesh;
}

export const lightRay: EffectDef = {
  create(ctx) {
    const { item, box } = ctx;
    const c = box.getCenter(new Vector3());
    const s = S(ctx);
    const group = new Object3D();
    const r = s * 0.007;
    const reach = s * 0.9;
    const meshes: Mesh[] = [];
    const add = (a: Vector3, b: Vector3, color: string, o: number) => { const m = beam(a, b, r, color, o); meshes.push(m); group.add(m); };
    const entry = new Vector3(box.min.x - reach, c.y, c.z);
    const family = item.entry.family;
    if (family === 'prism') {
      const hit = new Vector3(c.x - s * 0.1, c.y, c.z);
      add(entry, hit, '#ffffff', 0.5);
      ['#ff3b30', '#ff9f0a', '#ffe14d', '#34c759', '#3b82f6', '#8b5cf6'].forEach((col, i) => {
        add(hit, new Vector3(box.max.x + reach, c.y - s * 0.28 + i * s * 0.07, c.z), col, 0.5);
      });
    } else if (family === 'lens' || family === 'microscope' || family === 'eye_model') {
      const focus = new Vector3(box.max.x + reach * 0.8, c.y, c.z);
      for (const dy of [-0.18, 0, 0.18]) {
        const hit = new Vector3(c.x, c.y + dy * s, c.z);
        add(new Vector3(entry.x, hit.y, hit.z), hit, '#fff3b0', 0.7);
        add(hit, focus, '#fff3b0', 0.7);
      }
    } else if (family === 'mirror') {
      const hit = new Vector3(c.x, c.y, c.z);
      add(new Vector3(c.x - reach * 0.8, c.y + reach * 0.6, c.z), hit, '#fff3b0', 0.75);
      add(hit, new Vector3(c.x - reach * 0.8, c.y - reach * 0.6, c.z), '#fff3b0', 0.75);
    } else {
      add(entry, new Vector3(box.max.x + reach, c.y, c.z), '#fff3b0', 0.7);
    }
    item.model.add(group);
    return {
      update(_dt, t) { meshes.forEach((m, i) => { (m.material as MeshBasicMaterial).opacity = 0.32 + 0.14 * Math.sin(t * 5 + i); }); },
      dispose() { group.removeFromParent(); for (const m of meshes) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); } },
    };
  },
};

export const waveRipple: EffectDef = {
  pattern: /ripples|river|water|ocean|liquid|oasis/,
  create(ctx) {
    const { item, box } = ctx;
    const size = box.getSize(new Vector3());
    const c = box.getCenter(new Vector3());
    const rx = Math.max(size.x * 0.48, item.size * 0.08);
    const rz = Math.max(size.z * 0.48, item.size * 0.08);
    const geo = new RingGeometry(0.9, 1, 64);
    geo.rotateX(-Math.PI / 2);
    const rings = [0, 1, 2].map(() => {
      const mat = new MeshBasicMaterial({ color: '#eaf8ff', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide });
      const m = new Mesh(geo, mat);
      m.position.set(c.x, box.max.y + item.size * 0.004, c.z);
      m.renderOrder = 9;
      m.userData.noPick = true;
      item.model.add(m);
      return m;
    });
    return {
      update(_dt, t) {
        rings.forEach((m, i) => {
          const k = (t / 2.4 + i / 3) % 1;
          m.scale.set(Math.max(rx * k, 1e-4), 1, Math.max(rz * k, 1e-4));
          (m.material as MeshBasicMaterial).opacity = 0.75 * (1 - k) * Math.min(k * 8, 1);
        });
      },
      dispose() { for (const m of rings) { m.removeFromParent(); (m.material as MeshBasicMaterial).dispose(); } geo.dispose(); },
    };
  },
};

export const electronFlow: EffectDef = {
  create(ctx) {
    const { item } = ctx;
    const s = S(ctx);
    // The wires on the generated boards run around the edge of the base, so a loop just inside the footprint follows them.
    const base = item.partBounds.get('part_board') ?? item.partBounds.get('part_base') ?? item.bounds;
    const inx = (base.max.x - base.min.x) * 0.08;
    const inz = (base.max.z - base.min.z) * 0.1;
    const y = base.max.y + s * 0.012;
    // A catalog action can give the route as `path` ([x, y, z] points in metres of the model). Without one the flow circles the board.
    const given = Array.isArray(ctx.params.path) ? (ctx.params.path as unknown[]).filter((p): p is number[] => Array.isArray(p) && p.length === 3 && p.every((n) => typeof n === 'number')) : [];
    const loop = given.length >= 2 ? given.map(([x, py, z]) => new Vector3(x, py, z)) : [
      new Vector3(base.min.x + inx, y, base.min.z + inz), new Vector3(base.max.x - inx, y, base.min.z + inz),
      new Vector3(base.max.x - inx, y, base.max.z - inz), new Vector3(base.min.x + inx, y, base.max.z - inz),
    ];
    const segLen = loop.map((p, i) => p.distanceTo(loop[(i + 1) % loop.length] as Vector3));
    const total = segLen.reduce((a, b) => a + b, 0) || 1;
    const N = 26;
    const speed = typeof ctx.params.speed === 'number' ? ctx.params.speed : 0.22;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(new Float32Array(N * 3), 3));
    const mat = new PointsMaterial({ map: softTexture(), color: '#7fd1ff', size: s * 0.045 * item.fit, transparent: true, depthWrite: false, blending: AdditiveBlending });
    const pts = new Points(geo, mat);
    pts.frustumCulled = false;
    item.model.add(pts);
    return {
      update(_dt, t) {
        const attr = geo.getAttribute('position');
        for (let i = 0; i < N; i++) {
          let d = ((((t * speed + i / N) % 1) + 1) % 1) * total;
          let k = 0;
          while (k < loop.length - 1 && d > (segLen[k] as number)) { d -= segLen[k] as number; k++; }
          const a = loop[k] as Vector3;
          const b = loop[(k + 1) % loop.length] as Vector3;
          v.lerpVectors(a, b, d / ((segLen[k] as number) || 1));
          attr.setXYZ(i, v.x, v.y, v.z);
        }
        attr.needsUpdate = true;
      },
      dispose() { pts.removeFromParent(); geo.dispose(); mat.dispose(); },
    };
  },
};

const OUTLINE_VERT = /* glsl */ `
uniform float uThick;
void main() {
  vec3 p = position + normalize(normal) * uThick;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const OUTLINE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
void main() {
  gl_FragColor = vec4(uColor, uAlpha);
  #include <colorspace_fragment>
}`;

export const highlightOutline: EffectDef = {
  create(ctx) {
    const { item } = ctx;
    const roots = ctx.targets.length ? ctx.targets : [item.model];
    const mat = new ShaderMaterial({
      uniforms: { uColor: { value: new Color(ACCENT) }, uThick: { value: item.size * 0.012 }, uAlpha: { value: 1 } },
      vertexShader: OUTLINE_VERT, fragmentShader: OUTLINE_FRAG, side: BackSide, transparent: true, depthWrite: false,
    });
    const added: Mesh[] = [];
    for (const root of roots) {
      for (const m of meshesOf(root)) {
        if (!m.geometry.getAttribute('normal')) continue;
        const o = new Mesh(m.geometry, mat);
        o.renderOrder = 8;
        o.userData.noPick = true;
        m.add(o);
        added.push(o);
      }
    }
    const lit = [...new Set(roots.flatMap((r) => materialsOf(r)))].filter((m): m is import('three').MeshStandardMaterial => (m as import('three').MeshStandardMaterial).isMeshStandardMaterial === true);
    const saved = lit.map((m) => ({ m, c: m.emissive.clone(), k: m.emissiveIntensity }));
    for (const x of saved) x.m.emissive.set(ACCENT);
    return {
      update(_dt, t) {
        const p = 0.5 + 0.5 * Math.sin(t * 5);
        mat.uniforms.uAlpha!.value = 0.65 + 0.35 * p;
        for (const x of saved) x.m.emissiveIntensity = 0.08 + 0.18 * p;
      },
      dispose() {
        for (const o of added) o.removeFromParent();
        mat.dispose();
        for (const x of saved) { x.m.emissive.copy(x.c); x.m.emissiveIntensity = x.k; }
      },
    };
  },
};

function labelTexture(text: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = 'rgba(14,34,48,0.92)';
    g.beginPath();
    g.roundRect(4, 4, 504, 120, 40);
    g.fill();
    g.strokeStyle = ACCENT;
    g.lineWidth = 6;
    g.stroke();
    g.fillStyle = '#f2f7fa';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let px = 64;
    do { g.font = `600 ${px}px 'Segoe UI', Roboto, Arial, sans-serif`; px -= 4; } while (g.measureText(text).width > 450 && px > 20);
    g.fillText(text, 256, 68);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

const humanize = (name: string) => name.replace(/^part_/, '').replace(/_\d+$/, '').replace(/_/g, ' ').replace(/^./, (ch) => ch.toUpperCase());

export const labelPop: EffectDef = {
  create(ctx) {
    const { item } = ctx;
    const s = S(ctx);
    const roots = ctx.targets.length ? ctx.targets : [item.model];
    const sprites: { sprite: Sprite; base: number; baseY: number; delay: number; tex: CanvasTexture }[] = [];
    roots.slice(0, 8).forEach((root, i) => {
      const extra = (root.userData as { label?: unknown }).label;
      const text = typeof extra === 'string' && extra ? extra : root === item.model ? item.entry.name.replace(/\s*\(.*$/, '') : humanize(root.name);
      const tex = labelTexture(text);
      const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sprite = new Sprite(mat);
      const b = root === item.model ? item.bounds : boxOf(item, root);
      const w = s * 0.55;
      sprite.scale.set(0.001, 0.001, 1);
      sprite.position.set((b.min.x + b.max.x) / 2, b.max.y + s * 0.14 + i * 0.001, (b.min.z + b.max.z) / 2);
      sprite.renderOrder = 20;
      item.model.add(sprite);
      sprites.push({ sprite, base: w, baseY: sprite.position.y, delay: i * 0.12, tex });
    });
    let age = 0;
    return {
      update(dt) {
        age += dt;
        for (const s2 of sprites) {
          const k = easeOutBack((age - s2.delay) / 0.45);
          const bob = age > 0.6 ? Math.sin(age * 2.2) * s * 0.012 : 0;
          const w = s2.base * Math.max(k, 0.001);
          s2.sprite.scale.set(w, w / 4, 1);
          s2.sprite.position.y = s2.baseY + bob;
        }
      },
      dispose() { for (const s2 of sprites) { s2.sprite.removeFromParent(); s2.sprite.material.dispose(); s2.tex.dispose(); } },
    };
  },
};
