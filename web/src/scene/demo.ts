// Developer panel for poking at the scene before the lesson ui exists. Plain DOM, text only.
import type { CameraPreset, ClassroomScene, EffectId, Emotion } from './api';
import { DEMO_SLIDES } from './demo-slides';
import { EFFECT_IDS, EMOTIONS } from '../lib/schema';

const PRESETS: CameraPreset[] = ['wide', 'board', 'table', 'teacher_close', 'student_pov'];
const ZONES = ['home', 'board_left', 'board_center', 'board_right', 'table_left', 'table_center', 'table_right', 'present_close'] as const;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', attrs: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

export function mountDemoPanel(scene: ClassroomScene, parent: HTMLElement = document.body) {
  const panel = el('div', '', { id: 'scene-demo' });
  Object.assign(panel.style, {
    position: 'fixed', top: '8px', left: '8px', width: '250px', maxHeight: 'calc(100vh - 16px)', overflow: 'auto', padding: '8px',
    background: 'rgba(14,34,48,0.88)', color: '#f2f7fa', font: '12px system-ui, sans-serif', borderRadius: '8px', zIndex: '10',
  });
  const head = el('div', 'scene demo (hide: H)');
  head.style.fontWeight = '700';
  panel.append(head);

  const row = (label: string, ...kids: HTMLElement[]) => {
    const r = el('div');
    r.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin:6px 0;align-items:center';
    if (label) { const l = el('span', label); l.style.cssText = 'width:100%;color:#9db6c4'; r.append(l); }
    r.append(...kids);
    panel.append(r);
  };
  const btn = (text: string, fn: () => void) => { const b = el('button', text); b.style.cssText = 'font:inherit;padding:3px 7px;cursor:pointer'; b.onclick = fn; return b; };
  const select = (opts: readonly string[], onChange: (v: string) => void) => {
    const s = el('select'); s.style.cssText = 'font:inherit;max-width:100%';
    for (const o of opts) s.append(el('option', o, { value: o }));
    s.onchange = () => onChange(s.value);
    return s;
  };

  row('camera', ...PRESETS.map((p) => btn(p, () => { void scene.cameraDirector.go(p); })));
  const orbit = el('input', '', { type: 'checkbox' });
  orbit.onchange = () => scene.cameraDirector.setOrbit(orbit.checked);
  const orbitLabel = el('label'); orbitLabel.append(orbit, document.createTextNode(' orbit (paused view)'));
  row('', orbitLabel);

  row('board', ...Object.keys(DEMO_SLIDES).map((k) => btn(k, () => { const s = DEMO_SLIDES[k]; if (s) { if (s.layout === 'image') scene.board.setImage(undefined); void scene.board.show(s); } })));
  row('', btn('clear', () => scene.board.clear()), btn('highlight 0', () => scene.board.highlight(0)), btn('highlight 2', () => scene.board.highlight(2)), btn('no highlight', () => scene.board.highlight(undefined)));

  const q = el('input', '', { type: 'text', placeholder: 'e.g. magnet, beaker, heart' });
  q.style.cssText = 'font:inherit;width:100%';
  const result = el('div', '');
  result.style.color = '#ffcb47';
  const show = (slot: 'primary' | 'secondary') => async () => {
    result.textContent = 'loading...';
    const r = await scene.equipment.show(q.value, slot);
    result.textContent = r ? `${slot}: ${r.entry.name}` : 'no match';
  };
  q.onkeydown = (e) => { if (e.key === 'Enter') void show('primary')(); };
  row('equipment', q, btn('primary', () => { void show('primary')(); }), btn('secondary', () => { void show('secondary')(); }), btn('reset', () => { scene.equipment.reset(); result.textContent = ''; }));
  panel.append(result);
  let spinning = false;
  let exploded = false;
  row('', btn('rotate', () => { spinning = !spinning; scene.equipment.rotate(spinning); }), btn('explode', () => { exploded = !exploded; scene.equipment.explode(exploded ? 1 : 0); }), btn('highlight', () => scene.equipment.highlight(true)), btn('unhighlight', () => scene.equipment.highlight(false)));
  const fx = select(EFFECT_IDS, () => {});
  row('effect', fx, btn('on', () => { result.textContent = scene.equipment.effect(fx.value as EffectId) ? `${fx.value} on` : `${fx.value}: not applied`; }), btn('off', () => scene.equipment.effect(fx.value as EffectId, { on: false })));
  row('water cycle', ...(['sun', 'rain', 'all', 'reset'] as const).map((m) => btn(m[0]?.toUpperCase() + m.slice(1), () => scene.equipment.waterCycle(m))));

  row('teacher spot', select(ZONES, (z) => { const s = scene.zones[z as (typeof ZONES)[number]]; scene.teacher.place(s); }));
  row('mood', select(EMOTIONS, (e) => scene.setMood(e as Emotion)));

  const stats = el('div');
  stats.style.cssText = 'color:#9db6c4;margin-top:6px';
  const picked = el('div');
  picked.style.color = '#4fd1c5';
  panel.append(stats, picked);
  scene.onPick((p) => { picked.textContent = `picked ${p.nodeName} (${p.equipmentId})`; });
  setInterval(() => { stats.textContent = `${scene.stats.fps.toFixed(0)} fps, pixel ratio ${scene.stats.pixelRatio}, clips ${scene.teacher.clips.size}`; }, 500);

  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'h' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLSelectElement)) panel.style.display = panel.style.display === 'none' ? '' : 'none';
  });
  parent.append(panel);
}
