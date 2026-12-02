// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLayerHost, type LayerHost } from './layers';
import { openMenu } from './menu';

let root: HTMLElement;
let host: LayerHost;
let opener: HTMLButtonElement;

const key = (k: string, target: EventTarget = document.body) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

beforeEach(() => {
  vi.useFakeTimers();
  document.body.replaceChildren();
  opener = document.createElement('button');
  opener.textContent = 'open';
  root = document.createElement('div');
  document.body.append(opener, root);
  host = createLayerHost(root);
});
afterEach(() => vi.useRealTimers());

const open = (id = 'a', kind: 'drawer' | 'modal' = 'modal') =>
  host.open({ id, kind, title: `Title ${id}`, opener, build: (body) => { const i = document.createElement('input'); body.append(i); } });

describe('layers (UI-24)', () => {
  it('opens a labelled dialog and focuses its first field', () => {
    open();
    const dialog = root.querySelector('[role=dialog]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(root.querySelector('h2')!.textContent).toBe('Title a');
    expect(document.activeElement).toBe(root.querySelector('input'));
    expect(host.currentId()).toBe('a');
  });

  it('closes on Escape and gives focus back to the opener', () => {
    opener.focus();
    open();
    key('Escape');
    expect(host.currentId()).toBeUndefined();
    expect(document.activeElement).toBe(opener);
    vi.advanceTimersByTime(300);
    expect(root.children).toHaveLength(0);
  });

  it('closes on a backdrop click and on the close button', () => {
    open();
    root.querySelector<HTMLElement>('.layer-backdrop')!.click();
    expect(host.currentId()).toBeUndefined();
    // The closed layer stays in the DOM for its fade-out.
    vi.advanceTimersByTime(300);
    open('b');
    root.querySelector<HTMLElement>('button[aria-label=Close]')!.click();
    expect(host.currentId()).toBeUndefined();
  });

  it('keeps only one layer open and tells subscribers', () => {
    const seen: Array<string | undefined> = [];
    host.subscribe((id) => seen.push(id));
    open('a', 'drawer');
    open('b', 'modal');
    key('Escape');
    expect(seen).toEqual(['a', undefined, 'b', undefined]);
    vi.advanceTimersByTime(300);
    expect(root.children).toHaveLength(0);
  });

  it('leaves Escape to an inline editor that handles it itself', () => {
    open();
    const input = root.querySelector('input')!;
    input.setAttribute('data-handles-escape', '');
    key('Escape', input);
    expect(host.currentId()).toBe('a');
  });

  it('keeps Tab inside the dialog', () => {
    open();
    const close = root.querySelector<HTMLElement>('button[aria-label=Close]')!;
    close.focus();
    const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    close.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(root.contains(document.activeElement)).toBe(true);
  });

  it('renders titles as text, never as markup (SEC-201)', () => {
    host.open({ id: 'x', kind: 'modal', title: '<img src=x onerror=alert(1)>', build: () => undefined });
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('h2')!.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('menu', () => {
  it('runs the picked item, closes, and returns focus to the button', () => {
    const run = vi.fn();
    openMenu(opener, [{ label: 'One', run: vi.fn() }, { label: 'Two', checked: true, run }]);
    const items = document.querySelectorAll<HTMLButtonElement>('.menu-item');
    expect(items).toHaveLength(2);
    expect(document.activeElement).toBe(items[1]);
    items[1]!.click();
    expect(run).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.menu')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('closes on Escape without closing the layer under it', () => {
    open();
    const inner = root.querySelector<HTMLButtonElement>('button[aria-label=Close]')!;
    openMenu(inner, [{ label: 'One', run: vi.fn() }]);
    key('Escape');
    expect(document.querySelector('.menu')).toBeNull();
    expect(host.currentId()).toBe('a');
  });
});
