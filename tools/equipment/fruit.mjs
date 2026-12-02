import { noise3 } from './kit.mjs';

/**
 * Data-driven whole-fruit-and-vegetable object: a skin shell, a flesh shell, a core, seeds and a stem, in centimetres.
 * Skin and flesh are the cutaway shell, so the cut shows the flesh, the core and the seeds.
 * spec: { name, grade, description, profile [[r, y]], skin: { color | paint(x,y,z)->rgb, rough }, flesh, core, seeds, stem, leaf, lie, info }
 */
export function fruitObject(spec) {
  const nz = noise3(spec.seed ?? 5);
  const H = Math.max(...spec.profile.map((p) => p[1]));
  const maxR = Math.max(...spec.profile.map((p) => p[0]));
  const lift = spec.lie ? spec.lift ?? maxR * 1.05 : 0;
  return {
    meta: { grade: spec.grade ?? '3-5', unit: 0.01, description: spec.description },
    async build(b) {
      const { G } = b;
      const root = b.root;
      const holder = b.group('', root, { p: [0, lift, 0], r: spec.lie ? [0, 0, Math.PI / 2] : [0, 0, 0] });
      const inner = b.group('', holder, { p: [0, spec.lie ? -H / 2 : 0, 0] });
      const skin = b.part('skin', inner, { label: spec.skinLabel ?? 'Skin', info: spec.skinInfo });
      const geo = G.profile(spec.profile, { seg: spec.seg ?? 40, smooth: 4 });
      if (spec.skin.paint) G.paint(geo, (x, y, z) => spec.skin.paint(x, y, z, nz));
      b.add(skin, geo, b.std(spec.skin.paint ? '#ffffff' : spec.skin.color, { rough: Math.max(0.5, spec.skin.rough ?? 0.5), coat: Math.min(0.3, spec.skin.coat ?? 0.3), double: true, name: 'skin' }));
      const flesh = b.part('flesh', inner, { label: spec.fleshLabel ?? 'Flesh', info: spec.fleshInfo });
      const shrink = spec.fleshScale ?? 0.93;
      b.add(flesh, G.profile(spec.profile.map(([r, y]) => [r * shrink, H / 2 + (y - H / 2) * shrink]), { seg: spec.seg ?? 40, smooth: 4 }), b.std(spec.flesh.color, { rough: 0.5, coat: 0.3, double: true, name: 'flesh' }));
      if (spec.core) {
        const c = spec.core;
        const core = b.part('core', inner, { label: c.label ?? 'Core', info: c.info });
        const m = b.std(c.color, { rough: 0.5, alpha: c.alpha ?? (c.shape === 'cyl' ? 0.55 : 1), coat: 0.3, double: true, name: 'core' });
        if (c.shape === 'cyl') b.add(core, G.rcyl(c.r, c.h, c.r * 0.3, 20), m, { p: [0, c.y, 0] });
        else b.add(core, G.blob(1, { seed: 4, amp: 0.03, ws: 20, hs: 14, squash: [c.r, c.h / 2, c.rz ?? c.r] }), m, { p: [c.x ?? 0, c.y, 0] });
      }
      if (spec.seeds) {
        const s = spec.seeds;
        const part = b.part('seeds', inner, { label: s.label ?? 'Seeds', info: s.info });
        const dots = [];
        for (let i = 0; i < s.n; i++) {
          const a = (i / s.n) * Math.PI * 2 + (s.twist ?? 0);
          const rr = s.ring * (0.7 + 0.3 * ((i * 7) % 3) / 2);
          dots.push(G.at(G.blob(s.size, { seed: i, amp: 0.05, ws: 8, hs: 6, squash: [0.6, 1.2, 0.8] }), { p: [Math.cos(a) * rr, s.y + ((i * 5) % 7) * (s.spread ?? 0.1) - (s.spread ?? 0.1) * 3, Math.sin(a) * rr], r: [0.3 * i, a, 0.4] }));
        }
        b.add(part, G.merge(dots), b.std(s.color, { rough: 0.45, coat: 0.4, name: 'seed' }));
      }
      if (spec.stem) {
        const st = spec.stem;
        const part = b.part('stem', inner, { label: 'Stem', info: st.info ?? 'Where the fruit hung from the plant.' });
        b.add(part, G.sweep(st.path, st.r ?? 0.25, { seg: 8, radial: 8 }), b.std(st.color ?? '#5b4a2a', { rough: 0.8, name: 'stem' }));
        if (st.leaf) {
          const leaf = G.at(G.extrudeB([[0, 0], [0.8, 0.9], [2.2, 1.2], [3.4, 0.6], [4.0, 0], [3.4, -0.6], [2.2, -1.2], [0.8, -0.9]], 0.06, { bevel: 0.02 }), { r: [Math.PI / 2 - 0.4, 0.8, 0] });
          b.add(part, leaf, b.std('#3f9a4a', { rough: 0.6, double: true, name: 'leaf' }), { p: st.path.at(-1) });
        }
        if (st.sepals) {
          const sp = [];
          for (let i = 0; i < 6; i++) sp.push(G.at(G.cone(0.5, 2.4, 4), { p: [Math.cos((i / 6) * Math.PI * 2) * 1.5, H - 0.1, Math.sin((i / 6) * Math.PI * 2) * 1.5], r: [Math.sin((i / 6) * Math.PI * 2) * 1.3, 0, -Math.cos((i / 6) * Math.PI * 2) * 1.3] }));
          b.add(part, G.merge(sp), b.std('#3f9a4a', { rough: 0.6, name: 'sepal' }));
        }
      }
    },
    actions: [
      { id: 'cutaway', label: 'Cut open', description: spec.cutDescription ?? 'Slices the fruit in half to show the flesh, the core and the seeds.', parts: ['part_skin', 'part_flesh'], params: { shell: ['part_skin', 'part_flesh'], axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
      ...(spec.extraActions ?? []),
    ],
  };
}
