// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ThreadMeta } from '../ai/threads';
import { templateById } from '../lesson/templates';
import { openChats, filterThreads, threadSubtitle } from './drawers/chats';
import { openEquipment, effectLabel } from './drawers/equipment';
import { createLayerHost, type LayerHost } from './layers';
import { openLibrary } from './modals/library';
import { openSettings } from './modals/settings';
import { createPrefs } from './prefs';
import { createStageUi } from './stage';
import type { VoiceHook } from './voice-hook';

let root: HTMLElement;
let layers: LayerHost;
const opener = () => document.body.querySelector<HTMLElement>('#opener');

beforeEach(() => {
  document.body.innerHTML = '<button id="opener">o</button><div id="root"></div>';
  root = document.getElementById('root')!;
  layers = createLayerHost(root);
});

const click = (sel: string, i = 0) => root.querySelectorAll<HTMLElement>(sel)[i]!.click();
const flush = () => new Promise<void>((r) => setTimeout(r, 0));

describe('chats drawer (UI-19)', () => {
  const t = (id: string, title: string, count = 2, updatedAt = 1700000000000): ThreadMeta => ({ id, title, count, updatedAt });
  function setup(items: ThreadMeta[], over: { refresh?: () => Promise<'ok' | 'offline'>; more?: boolean; open?: boolean } = {}) {
    let list = items;
    let more = over.more ?? false;
    const subs = new Set<() => void>();
    const threads = {
      refresh: vi.fn(over.refresh ?? (async () => 'ok' as const)),
      hasMore: () => more,
      loadMore: vi.fn(async () => { more = false; list = [...list, t('thread-0099', 'Older chat')]; subs.forEach((f) => f()); }),
      problem: () => undefined,
      list: () => list,
      rename: vi.fn(async (id: string, title: string) => { list = list.map((x) => (x.id === id ? { ...x, title } : x)); subs.forEach((f) => f()); }),
      remove: vi.fn(async (id: string) => { list = list.filter((x) => x.id !== id); subs.forEach((f) => f()); }),
      subscribe: (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); },
    };
    const session = { get: () => ({ threadId: 'thread-0001' }), newChat: vi.fn(), openThread: vi.fn(async () => over.open ?? true), threadRenamed: vi.fn(), threadRemoved: vi.fn() } as never;
    openChats(layers, opener(), { threads, session });
    return { threads, session };
  }

  it('lists threads with title, message count and date, and highlights the open one', () => {
    setup([t('thread-0001', 'Water cycle', 5), t('thread-0002', 'Gravity', 1)]);
    const rows = root.querySelectorAll('.row');
    expect(rows[0]!.querySelector('.row-title')!.textContent).toBe('Water cycle');
    expect(rows[0]!.querySelector('.row-sub')!.textContent).toMatch(/^5 messages · /);
    expect(rows[1]!.querySelector('.row-sub')!.textContent).toMatch(/^1 message · /);
    expect(rows[0]!.classList.contains('current')).toBe(true);
  });

  it('shows titles as text (SEC-201)', () => {
    setup([t('thread-0002', '<img src=x onerror=alert(1)>')]);
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('.row-title')!.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('filters by the search text', () => {
    setup([t('thread-0001', 'Water cycle'), t('thread-0002', 'Gravity')]);
    const q = root.querySelector<HTMLInputElement>('input[type=search]')!;
    q.value = 'grav';
    q.dispatchEvent(new Event('input'));
    expect([...root.querySelectorAll('.row-title')].map((e) => e.textContent)).toEqual(['Gravity']);
    q.value = 'zzz';
    q.dispatchEvent(new Event('input'));
    expect(root.querySelector('.empty')!.textContent).toContain('No chat matches');
  });

  it('starts a new chat and closes', () => {
    const { session } = setup([]);
    expect(root.querySelector('.empty')!.textContent).toContain('No saved chats');
    click('.layer-body > button.primary');
    expect((session as unknown as { newChat: ReturnType<typeof vi.fn> }).newChat).toHaveBeenCalled();
    expect(layers.currentId()).toBeUndefined();
  });

  it('renames inline with Enter and cancels with Escape without closing the drawer', async () => {
    const { threads, session } = setup([t('thread-0002', 'Gravity')]);
    click('button[aria-label="Rename Gravity"]');
    await flush();
    const input = root.querySelector<HTMLInputElement>('.row input')!;
    input.value = 'Gravity notes';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(threads.rename).toHaveBeenCalledWith('thread-0002', 'Gravity notes');
    expect((session as unknown as { threadRenamed: ReturnType<typeof vi.fn> }).threadRenamed).toHaveBeenCalledWith('thread-0002', 'Gravity notes');
    await flush();
    click('button[aria-label="Rename Gravity notes"]');
    await flush();
    const again = root.querySelector<HTMLInputElement>('.row input')!;
    again.value = 'x';
    again.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(threads.rename).toHaveBeenCalledTimes(1);
    expect(layers.currentId()).toBe('chats');
  });

  it('asks twice before deleting', () => {
    const { threads } = setup([t('thread-0002', 'Gravity')]);
    click('button[aria-label="Delete Gravity"]');
    expect(threads.remove).not.toHaveBeenCalled();
    click('button[aria-label="Confirm delete Gravity"]');
    expect(threads.remove).toHaveBeenCalledWith('thread-0002');
  });

  it('reads the server list when it opens and says so when the server cannot be reached (AC-9, AC-14)', async () => {
    const { threads } = setup([t('thread-0001', 'Local chat')], { refresh: async () => 'offline' });
    expect(threads.refresh).toHaveBeenCalledTimes(1);
    await flush();
    expect(root.querySelector('.list-note')!.textContent).toContain('Could not reach the server');
    expect(root.querySelector('.row-title')!.textContent).toBe('Local chat');
  });

  it('loads the next page on request and hides the button when there is no more', async () => {
    const { threads } = setup([t('thread-0001', 'Newer chat')], { more: true });
    const btn = root.querySelector<HTMLButtonElement>('.layer-body > button.pill-btn:not(.primary)')!;
    expect(btn.hidden).toBe(false);
    btn.click();
    await flush();
    expect(threads.loadMore).toHaveBeenCalled();
    expect([...root.querySelectorAll('.row-title')].map((e) => e.textContent)).toEqual(['Newer chat', 'Older chat']);
    expect(btn.hidden).toBe(true);
  });

  it('marks a chat that is not on the server yet, and says why one was refused', () => {
    setup([{ ...t('thread-0001', 'Pending'), unsynced: true }, { ...t('thread-0002', 'Refused'), problem: 'Not saved. You have 200 chats, so delete an old chat first.' }]);
    const rows = root.querySelectorAll('.row');
    expect(rows[0]!.querySelector('.row-mark')!.textContent).toBe('not saved yet');
    expect(rows[1]!.querySelector('.row-problem')!.textContent).toContain('delete an old chat');
    expect(rows[1]!.querySelector('.row-mark')).toBeNull();
  });

  it('keeps the drawer open with a message when a chat cannot be opened', async () => {
    setup([t('thread-0002', 'Gravity')], { open: false });
    click('.row-main');
    await flush();
    expect(layers.currentId()).toBe('chats');
    expect(root.querySelector('.list-note.error')!.textContent).toContain('Could not open');
  });

  it('formats the subtitle and filters without case sensitivity', () => {
    expect(threadSubtitle({ count: 3, updatedAt: Date.UTC(2025, 5, 3, 12) }, 'en-US')).toBe('3 messages · Jun 3');
    expect(filterThreads([t('a', 'Alpha'), t('b', 'Beta')], ' ALP ').map((x) => x.id)).toEqual(['a']);
  });
});

describe('lesson library (UI-20)', () => {
  it('groups lessons by subject and starts the clicked one', () => {
    const start = vi.fn();
    openLibrary(layers, opener(), { start });
    expect(root.querySelector('h2')!.textContent).toBe('Showcase lessons');
    expect([...root.querySelectorAll('.section-title')].map((e) => e.textContent)).toEqual(['Physics', 'Chemistry', 'Biology', 'Earth science', 'Astronomy', 'Electronics', 'Math']);
    const card = [...root.querySelectorAll<HTMLElement>('.lesson-card')].find((c) => c.querySelector('h3')!.textContent === 'The water cycle')!;
    card.click();
    expect(start).toHaveBeenCalledWith(templateById('water-cycle'), 'The water cycle');
    expect(layers.currentId()).toBeUndefined();
  });
});

describe('settings (UI-22)', () => {
  function setup(status: ReturnType<VoiceHook['status']> = { engine: 'browser voice', detail: 'local service not reachable', credit: undefined }) {
    const mem: Record<string, string> = {};
    const prefs = createPrefs({ getItem: (k) => mem[k] ?? null, setItem: (k, v) => void (mem[k] = v) });
    const voice: VoiceHook = {
      status: () => status,
      preview: vi.fn(),
      engines: () => [{ id: 'local', label: 'Local voice (not reachable)', available: false }, { id: 'browser', label: 'Browser voice', available: true }],
      choose: vi.fn(),
    };
    const checkBackend = vi.fn(async () => true);
    const tier = { value: 'high' };
    openSettings(layers, opener(), { prefs, voice, checkBackend, lastProvider: () => 'groq', renderQuality: () => tier.value });
    return { prefs, voice, checkBackend, tier };
  }

  it('lists every control of the spec', () => {
    setup();
    const labels = [...root.querySelectorAll('.set-label')].map((e) => e.textContent);
    expect(labels).toEqual(['Voice', 'Speaking rate', 'Music volume', 'Effects volume', 'Mute', 'Captions', 'AI routing']);
    expect([...root.querySelectorAll('.segmented button')].map((b) => b.textContent)).toEqual(['Auto', 'Fast', 'Best quality']);
  });

  it('writes changes to the prefs', () => {
    const { prefs, voice } = setup();
    const rate = root.querySelector<HTMLInputElement>('input[aria-label="Speaking rate"]')!;
    rate.value = '1.2';
    rate.dispatchEvent(new Event('input'));
    expect(prefs.get().rate).toBeCloseTo(1.2);
    click('button[aria-label="Mute"]');
    expect(prefs.get().muted).toBe(true);
    click('.segmented button', 1);
    expect(prefs.get().policy).toBe('fast');
    click('button[aria-label="Captions"]');
    expect(prefs.get().captions).toBe(false);
    root.querySelector<HTMLElement>('.pill-btn')!.click();
    expect(voice.preview).toHaveBeenCalled();
  });

  it('shows the read-only status block with backend, provider, voice engine and render quality', async () => {
    setup();
    await flush();
    const dd = [...root.querySelectorAll('.status-block dd')].map((e) => e.textContent);
    expect(dd).toEqual(['yes', 'groq', 'browser voice (local service not reachable)', 'none', 'high']);
  });

  // The Jenny (Dioco) voice license asks for this credit wherever the voice speaks. It is text, never markup.
  it('credits the voice in the status block while the local voice is the engine', () => {
    setup({ engine: 'local voice', credit: 'Jenny (Dioco)' });
    const rows = Object.fromEntries([...root.querySelectorAll('.status-block dt')].map((dt) => [dt.textContent, dt.nextElementSibling!.textContent]));
    expect(rows['Voice credit']).toBe('Jenny (Dioco)');
    expect(rows['Voice engine']).toBe('local voice');
  });

  it('follows the render quality tier while open and stops when closed', () => {
    vi.useFakeTimers();
    try {
      const { tier } = setup();
      const shown = () => root.querySelectorAll('.status-block dd')[4]!.textContent;
      tier.value = 'low shadows, scaled 0.7x';
      expect(shown()).toBe('high');
      vi.advanceTimersByTime(1000);
      expect(shown()).toBe('low shadows, scaled 0.7x');
      layers.close();
      // The layer host removes the element after its close animation, which is its own timer.
      vi.advanceTimersByTime(1000);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('disables the voice engine that is not available', () => {
    setup();
    const options = [...root.querySelectorAll<HTMLOptionElement>('select option')];
    expect(options.map((o) => [o.value, o.disabled])).toEqual([['local', true], ['browser', false]]);
  });
});

describe('equipment drawer (UI-21)', () => {
  const entry = { id: 'beaker-250', name: 'Beaker 250 ml', family: 'beaker', tags: ['a', 'b', 'c'], subjects: ['chemistry'], gradeBand: '6-8', nodes: ['part_body'], effects: ['liquid_wave', 'bubble_rise'] as const };

  function setup() {
    const api = {
      search: vi.fn((q: string) => (q.includes('beaker') ? [entry] : [])),
      showById: vi.fn(async () => ({ slot: 'primary' as const, entry: { ...entry, effects: [...entry.effects] } })),
      current: vi.fn(() => null),
      rotate: vi.fn(),
      explode: vi.fn(),
      reset: vi.fn(),
      effect: vi.fn(() => true),
    };
    openEquipment(layers, opener(), api as never);
    return api;
  }
  const type = (q: string) => {
    const input = root.querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = q;
    input.dispatchEvent(new Event('input'));
  };

  it('searches the catalog and shows name and family', () => {
    setup();
    type('beaker');
    expect(root.querySelector('.row-title')!.textContent).toBe('Beaker 250 ml');
    expect(root.querySelector('.row-sub')!.textContent).toBe('beaker');
  });

  it('shows the chosen item with Rotate, Explode, Reset and its effect toggles', async () => {
    const api = setup();
    type('beaker');
    click('.list .row');
    await flush();
    expect(api.showById).toHaveBeenCalledWith('beaker-250', 'primary');
    const detail = root.querySelector('.eq-detail')!;
    expect([...detail.querySelectorAll('.btn-row')[0]!.children].map((b) => b.textContent)).toEqual(['Rotate', 'Explode', 'Reset']);
    expect([...detail.querySelectorAll('.btn-row')[1]!.children].map((b) => b.textContent)).toEqual(['Liquid wave', 'Bubble rise']);
    click('.eq-detail .btn-row button', 0);
    expect(api.rotate).toHaveBeenCalledWith(true);
    click('.eq-detail .btn-row button', 1);
    expect(api.explode).toHaveBeenCalledWith(1);
    [...root.querySelectorAll<HTMLElement>('.eq-detail button')].find((b) => b.textContent === 'Liquid wave')!.click();
    expect(api.effect).toHaveBeenCalledWith('liquid_wave', { on: true });
    click('.eq-detail .btn-row button', 2);
    expect(api.reset).toHaveBeenCalled();
    expect(root.querySelector<HTMLElement>('.eq-detail')!.hidden).toBe(true);
  });

  it('labels effect ids', () => {
    expect(effectLabel('magnet_field_lines')).toBe('Magnet field lines');
  });
});

describe('stage card (UI-14 to UI-17)', () => {
  function setup(current: { entry: { id: string } } | null = null) {
    const host = document.createElement('div');
    document.body.append(host);
    const deps = {
      equipment: { current: vi.fn(() => current as never), waterCycle: vi.fn() },
      onTab: vi.fn(), onShot: vi.fn(), onReframe: vi.fn(), onExpand: vi.fn(), onClose: vi.fn(), onSlide: vi.fn(), onRetry: vi.fn(), onDismissProblem: vi.fn(),
    };
    const stage = createStageUi(host, deps);
    return { host, deps, stage };
  }

  it('has the title pill, six camera tabs, the shot menu and three icon buttons', () => {
    const { host, stage } = setup();
    expect(host.querySelector('.stage-title')!.firstElementChild!.textContent).toBe('Classroom');
    expect(host.querySelector<HTMLElement>('.stage-title .lesson')!.hidden).toBe(true);
    expect([...host.querySelectorAll('.cam-tab')].map((b) => b.textContent)).toEqual(['Auto', 'Front', 'Face', 'Board', 'Tools', '360']);
    expect(['Expand stage', 'Reframe camera', 'Hide stage'].every((l) => host.querySelector(`[aria-label="${l}"]`))).toBe(true);
    stage.dispose();
  });

  it('adds the lesson title to the pill and shows the subtitle only when captions are on', () => {
    const { host, stage } = setup();
    stage.setView({ lessonTitle: 'The water cycle', subtitle: 'Water rises.', captionsOn: true, hasSlide: true });
    expect(host.querySelector('.stage-title')!.textContent).toBe('Classroom·The water cycle');
    expect(host.querySelector<HTMLElement>('.subtitle')!.hidden).toBe(false);
    expect(host.querySelector('.subtitle')!.textContent).toBe('Water rises.');
    expect(host.querySelector<HTMLElement>('.slide-btn')!.hidden).toBe(false);
    stage.setView({ lessonTitle: 'The water cycle', subtitle: 'Water rises.', captionsOn: false, hasSlide: false });
    expect(host.querySelector<HTMLElement>('.subtitle')!.hidden).toBe(true);
    expect(host.querySelector<HTMLElement>('.slide-btn')!.hidden).toBe(true);
    stage.dispose();
  });

  describe('a failed call (PR-7)', () => {
    const view = { subtitle: '', captionsOn: true, hasSlide: false };

    it('shows the message with a retry and a dismiss button, and hides them again', () => {
      const { host, deps, stage } = setup();
      const banner = host.querySelector<HTMLElement>('.stage-problem')!;
      expect(banner.hidden).toBe(true);
      stage.setView({ ...view, problem: { message: "I'm a bit busy right now, give me 20 seconds." } });
      expect(banner.hidden).toBe(false);
      expect(banner.querySelector('p')!.textContent).toBe("I'm a bit busy right now, give me 20 seconds.");
      expect(banner.getAttribute('role')).toBe('status');
      banner.querySelector<HTMLElement>('.pill-btn')!.click();
      expect(deps.onRetry).toHaveBeenCalledTimes(1);
      banner.querySelector<HTMLElement>('[aria-label="Dismiss"]')!.click();
      expect(deps.onDismissProblem).toHaveBeenCalledTimes(1);
      stage.setView({ ...view });
      expect(banner.hidden).toBe(true);
      stage.dispose();
    });

    it('draws the message as text, never as markup (SEC-201)', () => {
      const { host, stage } = setup();
      stage.setView({ ...view, problem: { message: '<img src=x onerror=alert(1)>' } });
      expect(host.querySelector('.stage-problem img')).toBeNull();
      expect(host.querySelector('.stage-problem p')!.textContent).toBe('<img src=x onerror=alert(1)>');
      stage.dispose();
    });

    it('does not hide the classroom, the camera controls or the loading and error notes', () => {
      const { host, stage } = setup();
      stage.setView({ ...view, problem: { message: 'x'.repeat(40) } });
      expect(host.querySelector<HTMLElement>('.stage-canvas')).not.toBeNull();
      stage.setError('The 3D view stopped.');
      expect(host.querySelector<HTMLElement>('.stage-note')!.hidden).toBe(false);
      expect(host.querySelector<HTMLElement>('.stage-problem')!.hidden).toBe(false);
      stage.dispose();
    });
  });

  it('opens the shot menu with the eight shots and reports the pick', () => {
    const { host, deps, stage } = setup();
    host.querySelector<HTMLElement>('.shot-btn')!.click();
    const items = [...document.querySelectorAll<HTMLElement>('.menu-item')];
    expect(items.map((i) => i.querySelector('.menu-label')!.textContent)).toEqual([
      'Overview', 'Two-shot', 'Hero angle', 'Face closeup', 'Board focus', 'Over-the-shoulder board', 'Over-the-shoulder tool', 'Lab bench',
    ]);
    items[3]!.click();
    expect(deps.onShot).toHaveBeenCalledWith('face_closeup');
    stage.dispose();
  });

  it('selects the tab of the mode and labels a held shot', () => {
    const { host, stage } = setup();
    stage.setMode({ kind: 'tab', tab: 'board' });
    expect(host.querySelector('.cam-tab[aria-selected=true]')!.textContent).toBe('Board');
    stage.setMode({ kind: 'shot', shot: 'lab_bench' });
    expect(host.querySelector('.cam-tab[aria-selected=true]')).toBeNull();
    expect(host.querySelector('.shot-btn')!.textContent).toBe('Lab bench');
    stage.dispose();
  });

  it('shows Sun, Rain, Cycle and Reset for the water cycle showcase and drives the diorama', () => {
    const { host, deps, stage } = setup({ entry: { id: 'water_cycle' } });
    stage.refreshControls();
    const pill = host.querySelector<HTMLElement>('.controls-pill')!;
    expect(pill.hidden).toBe(false);
    expect([...pill.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Sun', 'Rain', 'Cycle', 'Reset']);
    pill.querySelectorAll('button')[2]!.click();
    expect(deps.equipment.waterCycle).toHaveBeenCalledWith('all');
    stage.dispose();
  });

  it('hides the controls pill for ordinary equipment', () => {
    const { host, stage } = setup({ entry: { id: 'beaker-250' } });
    stage.refreshControls();
    expect(host.querySelector<HTMLElement>('.controls-pill')!.hidden).toBe(true);
    stage.dispose();
  });

  it('shows a visible error when the scene cannot load (CS-11)', () => {
    const { host, stage } = setup();
    stage.setError('The 3D classroom could not load.');
    expect(host.querySelector<HTMLElement>('.stage-note')!.hidden).toBe(false);
    expect(host.querySelector('.stage-note')!.textContent).toContain('could not load');
    stage.setReady();
    expect(host.querySelector<HTMLElement>('.stage-note')!.hidden).toBe(true);
    stage.dispose();
  });
});

describe('chats drawer while renaming', () => {
  it('keeps the title being typed when the list updates in the background', async () => {
    let list: ThreadMeta[] = [{ id: 'thread-0002', title: 'Gravity', count: 2, updatedAt: 1700000000000 }];
    const subs = new Set<() => void>();
    const threads = {
      list: () => list,
      rename: vi.fn(async () => undefined),
      remove: vi.fn(async () => undefined),
      subscribe: (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); },
      refresh: vi.fn(async () => 'ok' as const),
      hasMore: () => false,
      loadMore: vi.fn(async () => undefined),
      problem: () => undefined,
    };
    const session = { get: () => ({ threadId: 'x' }), newChat: vi.fn(), openThread: vi.fn(), threadRenamed: vi.fn(), threadRemoved: vi.fn() } as never;
    openChats(layers, opener(), { threads, session });
    click('button[aria-label="Rename Gravity"]');
    await flush();
    const input = root.querySelector<HTMLInputElement>('.row input')!;
    input.value = 'Gravity notes';
    list = [...list, { id: 'thread-0003', title: 'Newly synced', count: 1, updatedAt: 1700000001000 }];
    subs.forEach((f) => f());
    expect(root.querySelector<HTMLInputElement>('.row input')).toBe(input);
    expect(input.value).toBe('Gravity notes');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect([...root.querySelectorAll('.row-title')].map((e) => e.textContent)).toEqual(['Gravity', 'Newly synced']);
  });
});
