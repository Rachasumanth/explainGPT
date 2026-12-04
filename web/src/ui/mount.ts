import type { EquipmentApi } from '../scene/api';
import { createStageUi, type StageUi } from './stage';
import type { SHOT_MENU, Tab } from './camera-mode';
import { createPrefs, type PrefsStore } from './prefs';
import { mountBootChat, type BootChat } from './boot-chat';
import { createShell, type Shell } from './shell';
import { watchViewport, type ViewportWatch } from './viewport';

// The stage card has to exist before the 3D scene does, because the scene renders into it. The app fills these
// in once the scene has loaded, and until then the buttons do nothing.
export interface StageBridge {
  equipment?: Pick<EquipmentApi, 'current' | 'waterCycle'>;
  onTab?(tab: Tab): void;
  onShot?(shot: (typeof SHOT_MENU)[number]['shot']): void;
  onReframe?(): void;
  onSlide?(opener: HTMLElement): void;
  onRetry?(): void;
  onDismissProblem?(): void;
}

export interface Ui {
  prefs: PrefsStore;
  shell: Shell;
  stage: StageUi;
  bridge: StageBridge;
  viewport: ViewportWatch;
  /** The chat as it shows before the scene has loaded. `startApp` replaces it with the real one. */
  boot: BootChat;
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    // Reading localStorage throws when the browser blocks it. Settings then last for this visit only.
    return null;
  }
}

export function mountUi(parent: HTMLElement): Ui {
  // First, so the very first paint already has the right layout (RS-1).
  const viewport = watchViewport();
  const prefs = createPrefs(safeStorage());
  const shell = createShell(parent, prefs);
  const boot = mountBootChat(shell.chatHost, shell.headSlots);
  const bridge: StageBridge = {};
  let expanded = false;
  const stage: StageUi = createStageUi(shell.stageHost, {
    equipment: {
      current: (slot) => bridge.equipment?.current(slot) ?? null,
      waterCycle: (mode) => bridge.equipment?.waterCycle(mode),
    },
    onTab: (tab) => bridge.onTab?.(tab),
    onShot: (shot) => bridge.onShot?.(shot),
    onReframe: () => bridge.onReframe?.(),
    onExpand: () => {
      expanded = !expanded;
      shell.setExpanded(expanded);
      stage.setExpanded(expanded);
      stage.setCollapsed(false);
    },
    onCollapse: () => {
      const next = !shell.collapsed();
      shell.setCollapsed(next);
      stage.setCollapsed(next);
      stage.setExpanded(false);
    },
    onClose: () => {
      expanded = false;
      shell.setExpanded(false);
      stage.setExpanded(false);
      prefs.set({ layout: { stageHidden: true } });
    },
    onRetry: () => bridge.onRetry?.(),
    onDismissProblem: () => bridge.onDismissProblem?.(),
    onSlide: () => bridge.onSlide?.(document.querySelector<HTMLElement>('.slide-btn') ?? document.body),
  });
  return { prefs, shell, stage, bridge, viewport, boot };
}
