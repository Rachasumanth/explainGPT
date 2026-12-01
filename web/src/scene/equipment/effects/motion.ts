import { Color, MeshStandardMaterial, type Material, type Object3D } from 'three';
import { isStandard, materialsOf } from '../item';
import { ACCENT, easeOutBack, snapshotTransforms, type EffectDef } from './util';

const wholeOrTargets = (ctx: { targets: Object3D[]; item: { model: Object3D } }) => (ctx.targets.length ? ctx.targets : [ctx.item.model]);

export const liquidWave: EffectDef = {
  pattern: /liquid|water|ocean|sea|oasis|medium|vitreous/,
  create(ctx) {
    const objs = wholeOrTargets(ctx);
    const snap = snapshotTransforms(objs);
    const whole = ctx.targets.length === 0;
    return {
      update(_dt, t) {
        snap.saved.forEach((s, i) => {
          const ph = i * 0.9;
          // Surface slosh: a small tilt in two axes plus a breathing of the height.
          s.o.rotation.z = s.r.z + (whole ? 0.012 : 0.035) * Math.sin(3.1 * t + ph);
          s.o.rotation.x = s.r.x + (whole ? 0.01 : 0.03) * Math.cos(2.3 * t + ph);
          if (!whole) s.o.scale.y = s.s.y * (1 + 0.035 * Math.sin(4.2 * t + ph));
        });
      },
      dispose: () => snap.restore(),
    };
  },
};

export const glowPulse: EffectDef = {
  pattern: /filament|sun$|bulb|lamp|highlighted|ventricle|atrium|glass|face/,
  create(ctx) {
    const objs = wholeOrTargets(ctx);
    const mats = [...new Set(objs.flatMap((o) => materialsOf(o)))].filter(isStandard);
    const saved = mats.map((m) => ({ m, color: m.emissive.clone(), k: m.emissiveIntensity }));
    const glow = new Color(ACCENT);
    for (const s of saved) s.m.emissive.copy(glow);
    const snap = snapshotTransforms(objs);
    const whole = ctx.targets.length === 0;
    return {
      update(_dt, t) {
        const p = 0.5 + 0.5 * Math.sin(t * 4);
        for (const s of saved) s.m.emissiveIntensity = (whole ? 0.15 : 0.25) + (whole ? 0.25 : 0.7) * p;
        for (const s of snap.saved) s.o.scale.copy(s.s).multiplyScalar(1 + (whole ? 0.01 : 0.04) * p);
      },
      dispose() {
        snap.restore();
        for (const s of saved) { s.m.emissive.copy(s.color); s.m.emissiveIntensity = s.k; }
      },
    };
  },
};

export const rotateOrbit: EffectDef = {
  create(ctx) {
    const objs = wholeOrTargets(ctx);
    const snap = snapshotTransforms(objs);
    return {
      update(_dt, t) { for (const s of snap.saved) s.o.rotation.y = s.r.y + t * 1.1; },
      dispose: () => snap.restore(),
    };
  },
};

export const growScale: EffectDef = {
  create(ctx) {
    const objs = wholeOrTargets(ctx);
    const snap = snapshotTransforms(objs);
    let age = 0;
    return {
      update(dt) {
        age += dt;
        snap.saved.forEach((s, i) => {
          // Parts grow one after another, then breathe a little so the effect still reads as "on".
          const g = easeOutBack((age - i * 0.1) / 0.9);
          const breathe = age > 1 + i * 0.1 ? 1 + 0.02 * Math.sin((age - i * 0.1) * 2.5) : 1;
          s.o.scale.copy(s.s).multiplyScalar(Math.max(0.001, (0.12 + 0.88 * g) * breathe));
        });
      },
      dispose: () => snap.restore(),
    };
  },
};

export const flameMotion = (targets: Object3D[]) => {
  const snap = snapshotTransforms(targets);
  const mats = [...new Set(targets.flatMap((o) => materialsOf(o)))].filter((m: Material): m is MeshStandardMaterial => isStandard(m));
  const saved = mats.map((m) => ({ m, k: m.emissiveIntensity, c: m.emissive.clone() }));
  for (const s of saved) s.m.emissive.set('#ff8a1f');
  return {
    update(t: number) {
      const n = Math.sin(t * 17) * 0.5 + Math.sin(t * 29 + 1.3) * 0.3 + Math.sin(t * 7.3) * 0.2;
      for (const s of snap.saved) {
        s.o.scale.set(s.s.x * (1 + 0.08 * n), s.s.y * (1 + 0.18 * n), s.s.z * (1 + 0.08 * n));
        s.o.rotation.z = s.r.z + 0.05 * Math.sin(t * 5.1);
      }
      for (const s of saved) s.m.emissiveIntensity = 0.9 + 0.5 * n;
    },
    dispose() {
      snap.restore();
      for (const s of saved) { s.m.emissiveIntensity = s.k; s.m.emissive.copy(s.c); }
    },
  };
};

