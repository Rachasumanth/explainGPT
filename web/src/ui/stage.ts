import type { EquipmentApi } from '../scene/api';
import { SHOT_MENU, TABS, TAB_LABEL, tabOf, shotLabel, type CameraMode, type Tab } from './camera-mode';
import { h, iconButton, setLabel } from './dom';
import { equipmentControlsFor } from './equipment-controls';
import { RETRY_LABEL } from '../lesson/friendly';
import { icon } from './icons';
import { openMenu } from './menu';

export interface StageUiDeps {
  equipment: Pick<EquipmentApi, 'current' | 'waterCycle'>;
  onTab(tab: Tab): void;
  onShot(shot: (typeof SHOT_MENU)[number]['shot']): void;
  onReframe(): void;
  onExpand(): void;
  onClose(): void;
  onSlide(): void;
  /** Tries the failed call again. */
  onRetry(): void;
  onDismissProblem(): void;
}

export interface StageView {
  lessonTitle?: string;
  /** The sentence being spoken, empty when nothing is. */
  subtitle: string;
  captionsOn: boolean;
  hasSlide: boolean;
  /** A failed call, shown over the stage with a retry. The scene keeps running underneath. */
  problem?: { message: string };
}

export interface StageUi {
  /** The element that receives the 3D canvas. */
  canvasHost: HTMLElement;
  setView(view: StageView): void;
  setMode(mode: CameraMode): void;
  setExpanded(on: boolean): void;
  setLoading(): void;
  setReady(): void;
  setError(message: string): void;
  /** Re-reads what is on the table. Cheap, called on a timer because the scene has no event for it. */
  refreshControls(): void;
  dispose(): void;
}

export function createStageUi(host: HTMLElement, deps: StageUiDeps): StageUi {
  const dot = h('span', { class: 'live-dot wait', title: 'Loading' });
  const classroom = h('span', {}, 'Classroom');
  const lesson = h('span', { class: 'lesson' });
  const sep = h('span', { class: 'sep', 'aria-hidden': 'true' }, '·');
  const title = h('div', { class: 'stage-title' }, classroom, sep, lesson);
  sep.hidden = lesson.hidden = true;

  const tabs = h('div', { class: 'cam-tabs', role: 'tablist', 'aria-label': 'Camera' });
  const tabButtons = new Map<Tab, HTMLButtonElement>();
  for (const tab of TABS) {
    const b = h('button', { type: 'button', class: 'cam-tab', role: 'tab', 'aria-selected': 'false' }, TAB_LABEL[tab]);
    b.addEventListener('click', () => deps.onTab(tab));
    tabButtons.set(tab, b);
    tabs.append(b);
  }
  const shotText = h('span', {}, 'Shot');
  const shotBtn = h('button', { type: 'button', class: 'pill-btn shot-btn', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Camera shot' }, shotText);
  shotBtn.append(icon('caret', 14));
  let mode: CameraMode = { kind: 'auto' };
  shotBtn.addEventListener('click', () => {
    openMenu(
      shotBtn,
      SHOT_MENU.map((s) => ({ label: s.label, checked: mode.kind === 'shot' && mode.shot === s.shot, run: () => deps.onShot(s.shot) })),
    );
  });

  const expandBtn = iconButton('Expand stage', icon('expand', 19));
  const reframeBtn = iconButton('Reframe camera', icon('reframe', 19));
  const closeBtn = iconButton('Hide stage', icon('close', 19));
  expandBtn.setAttribute('aria-pressed', 'false');
  expandBtn.addEventListener('click', deps.onExpand);
  reframeBtn.addEventListener('click', deps.onReframe);
  closeBtn.addEventListener('click', deps.onClose);

  const head = h('header', { class: 'stage-head' }, dot, title, tabs, shotBtn, h('div', { class: 'stage-actions' }, expandBtn, reframeBtn, closeBtn));

  const canvasHost = h('div', { class: 'stage-canvas' });
  const pill = h('div', { class: 'controls-pill', role: 'toolbar', 'aria-label': 'Equipment controls', hidden: true });
  const subtitle = h('p', { class: 'subtitle', 'aria-live': 'polite', hidden: true });
  const slideBtn = h('button', { type: 'button', class: 'pill-btn slide-btn', hidden: true }, 'Expand slide');
  slideBtn.prepend(icon('slide', 16));
  slideBtn.addEventListener('click', deps.onSlide);
  const note = h('div', { class: 'stage-note' });
  const problemText = h('p', {});
  const problemRetry = h('button', { type: 'button', class: 'pill-btn primary' }, RETRY_LABEL);
  const problemClose = iconButton('Dismiss', icon('close', 16));
  problemRetry.addEventListener('click', deps.onRetry);
  problemClose.addEventListener('click', deps.onDismissProblem);
  const problem = h('div', { class: 'stage-problem', role: 'status', hidden: true }, problemText, problemRetry, problemClose);
  const body = h('div', { class: 'stage-body' }, canvasHost, pill, subtitle, slideBtn, problem, note);
  const card = h('div', { class: 'stage-card' }, head, body);
  host.append(card);

  function setNote(kind: 'loading' | 'error' | 'none', message = '') {
    note.hidden = kind === 'none';
    note.classList.toggle('error', kind === 'error');
    note.replaceChildren(
      ...(kind === 'loading' ? [h('div', {}, h('div', { class: 'spin' }), h('p', {}, 'Loading the classroom'))] : kind === 'error' ? [h('div', {}, icon('close', 28), h('p', {}, message))] : []),
    );
  }
  setNote('loading');

  let pillFor = '';
  let active: string | undefined;
  function refreshControls() {
    const item = deps.equipment.current('primary') ?? deps.equipment.current('secondary');
    const id = item?.entry.id ?? '';
    if (id === pillFor) return;
    pillFor = id;
    active = undefined;
    const controls = equipmentControlsFor(id || undefined);
    pill.hidden = controls.length === 0;
    pill.replaceChildren(
      ...controls.map((c) => {
        const b = h('button', { type: 'button', 'aria-pressed': 'false' }, c.label);
        b.prepend(icon(c.icon, 16));
        b.addEventListener('click', () => {
          deps.equipment.waterCycle(c.mode);
          active = c.mode === 'reset' ? undefined : c.mode;
          for (const other of pill.querySelectorAll('button')) {
            const on = other === b && c.mode !== 'reset';
            other.classList.toggle('on', on);
            other.setAttribute('aria-pressed', String(on));
          }
        });
        return b;
      }),
    );
  }
  const timer = setInterval(refreshControls, 300);

  return {
    canvasHost,
    setView(view) {
      lesson.textContent = view.lessonTitle ?? '';
      sep.hidden = lesson.hidden = !view.lessonTitle;
      subtitle.textContent = view.subtitle;
      subtitle.hidden = !view.captionsOn || !view.subtitle;
      slideBtn.hidden = !view.hasSlide;
      if (problemText.textContent !== (view.problem?.message ?? '')) problemText.textContent = view.problem?.message ?? '';
      problem.hidden = !view.problem;
    },
    setMode(next) {
      mode = next;
      const current = tabOf(next);
      for (const [tab, b] of tabButtons) b.setAttribute('aria-selected', String(tab === current));
      const label = shotLabel(next);
      shotText.textContent = label ?? 'Shot';
      shotBtn.classList.toggle('on', !!label);
    },
    setExpanded(on) {
      expandBtn.setAttribute('aria-pressed', String(on));
      expandBtn.replaceChildren(icon(on ? 'stageShow' : 'expand', 19));
      setLabel(expandBtn, on ? 'Shrink stage' : 'Expand stage');
    },
    setLoading() {
      dot.className = 'live-dot wait';
      setNote('loading');
    },
    setReady() {
      dot.className = 'live-dot';
      dot.title = 'Live';
      setNote('none');
    },
    setError(message) {
      dot.className = 'live-dot bad';
      dot.title = 'Error';
      setNote('error', message);
    },
    refreshControls,
    dispose() {
      clearInterval(timer);
      card.remove();
    },
  };
}

