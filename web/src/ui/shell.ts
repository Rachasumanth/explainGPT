import { h, iconButton } from './dom';
import { icon, sparkleMark, type IconName } from './icons';
import { createLayerHost, type LayerHost } from './layers';
import { isWide, pctFromDrag } from './layout';
import { openMenu } from './menu';
import type { PrefsStore } from './prefs';
import './tokens.css';
import './shell.css';
import './chat.css';
import './stage.css';
import './layers.css';
import './responsive.css';

export type RailId = 'chats' | 'library' | 'equipment' | 'settings' | 'account';

const RAIL: Array<{ id: Exclude<RailId, 'account'>; label: string; icon: IconName }> = [
  { id: 'chats', label: 'Chats', icon: 'chat' },
  { id: 'library', label: 'Lesson library', icon: 'library' },
  { id: 'equipment', label: 'Equipment', icon: 'equipment' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export interface Shell {
  /** The element everything sits in, for overlays that cover the whole app. */
  root: HTMLElement;
  chatHost: HTMLElement;
  /** Controls the chat header holds on a phone: new chat and menu on the left, avatar and show-stage on the right. */
  headSlots: { left: HTMLElement; right: HTMLElement };
  stageHost: HTMLElement;
  layers: LayerHost;
  /** Called when a rail button is pressed. The app opens the matching drawer or modal. */
  onRail(fn: (id: RailId, button: HTMLElement) => void): void;
  onBrand(fn: () => void): void;
  setAvatar(initials: string, label: string): void;
  setExpanded(on: boolean): void;
  expanded(): boolean;
  /** Phone only: the stage shrinks to a slim bar so the chat has the room. */
  setCollapsed(on: boolean): void;
  collapsed(): boolean;
  dispose(): void;
}

export function createShell(parent: HTMLElement, prefs: PrefsStore): Shell {
  let railHandler: (id: RailId, b: HTMLElement) => void = () => undefined;
  let brandHandler: () => void = () => undefined;
  let expanded = false;
  let collapsed = false;

  const brand = h('button', { type: 'button', class: 'rail-brand', 'aria-label': 'explainGPT, new chat', title: 'New chat' });
  brand.append(sparkleMark(26));
  brand.addEventListener('click', () => brandHandler());
  // The phone has no rail, so the same action sits in the chat header.
  const headBrand = h('button', { type: 'button', class: 'head-brand', 'aria-label': 'New chat', title: 'New chat' });
  headBrand.append(sparkleMark(24));
  headBrand.addEventListener('click', () => brandHandler());

  const buttons = new Map<RailId, HTMLButtonElement[]>();
  const addButton = (id: RailId, b: HTMLButtonElement) => buttons.set(id, [...(buttons.get(id) ?? []), b]);
  const rail = h('nav', { class: 'rail', 'aria-label': 'Main' }, brand);
  for (const item of RAIL) {
    const b = h('button', { type: 'button', class: 'rail-btn', 'aria-label': item.label, title: item.label });
    b.append(icon(item.icon, 22));
    b.addEventListener('click', () => railHandler(item.id, b));
    addButton(item.id, b);
    rail.append(b);
  }
  // Phone portrait: the same four places as a bar under the chat.
  const bar = h('nav', { class: 'bottom-bar', 'aria-label': 'Main' });
  for (const item of RAIL) {
    const b = h('button', { type: 'button', class: 'bar-btn', 'aria-label': item.label, title: item.label });
    b.append(icon(item.icon, 22), h('span', {}, item.id === 'library' ? 'Library' : item.label));
    b.addEventListener('click', () => railHandler(item.id, b));
    addButton(item.id, b);
    bar.append(b);
  }
  const layoutBtn = h('button', { type: 'button', class: 'rail-btn', 'aria-label': 'Layout', title: 'Layout', 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
  layoutBtn.append(icon('layout', 22));
  const avatar = h('button', { type: 'button', class: 'avatar', 'aria-label': 'Account', title: 'Account' }, 'G');
  avatar.addEventListener('click', () => railHandler('account', avatar));
  addButton('account', avatar);
  rail.append(h('div', { class: 'rail-spacer' }), layoutBtn, avatar);
  const headAvatar = h('button', { type: 'button', class: 'avatar head-avatar', 'aria-label': 'Account', title: 'Account' }, 'G');
  headAvatar.addEventListener('click', () => railHandler('account', headAvatar));
  addButton('account', headAvatar);

  // Phone landscape has neither rail nor bar: one button opens the same places as a list.
  const menuBtn = h('button', { type: 'button', class: 'menu-btn', 'aria-label': 'Menu', title: 'Menu', 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
  menuBtn.append(icon('menu', 22));
  menuBtn.addEventListener('click', () => {
    const items: Array<{ id: RailId; label: string }> = [...RAIL.map((r) => ({ id: r.id, label: r.label })), { id: 'account', label: 'Account' }];
    openMenu(
      menuBtn,
      items.map((i) => ({ label: i.label, run: () => railHandler(i.id, menuBtn) })),
    );
  });
  const headLeft = h('div', { class: 'head-left' }, headBrand, menuBtn);
  const headRight = h('div', { class: 'head-right' });

  const chatHost = h('section', { class: 'chat-col', 'aria-label': 'Chat' });
  const stageHost = h('section', { class: 'stage-col', 'aria-label': 'Classroom' });
  const divider = h('div', { class: 'divider', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Resize chat and stage', tabindex: 0 });
  const main = h('main', { class: 'main' }, chatHost, divider, stageHost);
  const showStage = iconButton('Show stage', icon('stageShow', 20));
  showStage.classList.add('show-stage');
  showStage.hidden = true;
  showStage.addEventListener('click', () => prefs.set({ layout: { stageHidden: false } }));
  headRight.append(showStage, headAvatar);

  const layersRoot = h('div', { class: 'layers' });
  const shell = h('div', { class: 'shell' }, rail, main, bar, layersRoot);
  parent.append(shell);
  const layers = createLayerHost(layersRoot);

  layers.subscribe((id) => {
    for (const [rid, list] of buttons) for (const b of list) b.classList.toggle('active', rid === id);
  });

  function applyLayout() {
    const { layout } = prefs.get();
    main.dataset.side = layout.side;
    main.dataset.stage = layout.stageHidden ? 'hidden' : 'shown';
    main.dataset.expanded = String(expanded && !layout.stageHidden);
    main.dataset.collapsed = String(collapsed && !layout.stageHidden);
    main.style.setProperty('--chat-pct', `${(layout.chatPct * 100).toFixed(2)}%`);
    divider.setAttribute('aria-valuenow', String(Math.round(layout.chatPct * 100)));
    showStage.hidden = !layout.stageHidden;
  }
  applyLayout();
  const offPrefs = prefs.subscribe(applyLayout);

  layoutBtn.addEventListener('click', () => {
    const { layout } = prefs.get();
    openMenu(layoutBtn, [
      { label: 'Swap side', hint: layout.side === 'right' ? 'stage on right' : 'stage on left', run: () => prefs.set({ layout: { side: layout.side === 'right' ? 'left' : 'right' } }) },
      { label: layout.stageHidden ? 'Show stage' : 'Hide stage', run: () => prefs.set({ layout: { stageHidden: !layout.stageHidden } }) },
      { label: 'Reset layout', run: () => { expanded = false; collapsed = false; prefs.resetLayout(); } },
    ]);
  });

  // The divider only resizes the wide layout. Pointer capture keeps the drag alive over the 3D canvas.
  divider.addEventListener('pointerdown', (e) => {
    if (!isWide(window.innerWidth)) return;
    divider.setPointerCapture(e.pointerId);
    divider.classList.add('dragging');
    const move = (ev: PointerEvent) => {
      const box = main.getBoundingClientRect();
      const side = prefs.get().layout.side;
      // The chat column sits 12px in from the edge of the main area.
      const x = ev.clientX - box.left;
      prefs.set({ layout: { chatPct: pctFromDrag(side === 'right' ? x - 12 : x + 12, box.width, side) } });
    };
    const up = () => {
      divider.classList.remove('dragging');
      divider.removeEventListener('pointermove', move);
      divider.removeEventListener('pointerup', up);
      divider.removeEventListener('pointercancel', up);
    };
    divider.addEventListener('pointermove', move);
    divider.addEventListener('pointerup', up);
    divider.addEventListener('pointercancel', up);
  });
  divider.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const { side, chatPct } = prefs.get().layout;
    const grow = (e.key === 'ArrowRight') === (side === 'right');
    prefs.set({ layout: { chatPct: chatPct + (grow ? 0.02 : -0.02) } });
  });

  return {
    root: shell,
    chatHost,
    headSlots: { left: headLeft, right: headRight },
    stageHost,
    layers,
    onRail: (fn) => { railHandler = fn; },
    onBrand: (fn) => { brandHandler = fn; },
    setAvatar(initials, label) {
      for (const a of [avatar, headAvatar]) {
        a.textContent = initials;
        a.setAttribute('aria-label', label);
        a.title = label;
      }
    },
    setExpanded(on) {
      expanded = on;
      if (on) collapsed = false;
      applyLayout();
    },
    expanded: () => expanded,
    setCollapsed(on) {
      collapsed = on;
      if (on) expanded = false;
      applyLayout();
    },
    collapsed: () => collapsed,
    dispose() {
      offPrefs();
      shell.remove();
    },
  };
}

