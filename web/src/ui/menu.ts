import { h } from './dom';

export interface MenuItem {
  label: string;
  /** Marks the current choice. */
  checked?: boolean;
  hint?: string;
  run(): void;
}

// A small popup anchored to a button. Arrow keys move, Enter picks, Escape and outside clicks close it, and
// focus goes back to the button.
export function openMenu(anchor: HTMLElement, items: readonly MenuItem[], opts: { align?: 'start' | 'end'; above?: boolean } = {}): () => void {
  document.querySelector('.menu')?.dispatchEvent(new Event('menu-close'));
  const menu = h('div', { class: 'menu', role: 'menu' });
  const buttons: HTMLButtonElement[] = [];
  let closed = false;

  const close = (restore = true) => {
    if (closed) return;
    closed = true;
    document.removeEventListener('pointerdown', onOutside, true);
    document.removeEventListener('keydown', onKey, true);
    menu.remove();
    anchor.setAttribute('aria-expanded', 'false');
    if (restore) anchor.focus();
  };

  for (const item of items) {
    const b = h('button', { type: 'button', class: 'menu-item', role: 'menuitemradio', 'aria-checked': String(!!item.checked), 'data-label': item.label });
    b.append(h('span', { class: 'menu-label' }, item.label));
    if (item.hint) b.append(h('span', { class: 'menu-hint' }, item.hint));
    if (item.checked) b.classList.add('checked');
    b.addEventListener('click', () => {
      close();
      item.run();
    });
    buttons.push(b);
    menu.append(b);
  }

  function onOutside(e: Event) {
    if (!menu.contains(e.target as Node) && !anchor.contains(e.target as Node)) close(false);
  }
  function onKey(e: KeyboardEvent) {
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      buttons[(at + step + buttons.length) % buttons.length]?.focus();
    }
  }
  menu.addEventListener('menu-close', () => close(false));

  document.body.append(menu);
  anchor.setAttribute('aria-expanded', 'true');
  const a = anchor.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const left = opts.align === 'end' ? a.right - m.width : a.left;
  const top = opts.above ? a.top - m.height - 8 : a.bottom + 8;
  menu.style.left = `${Math.max(8, Math.min(left, window.innerWidth - m.width - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(top, window.innerHeight - m.height - 8))}px`;

  document.addEventListener('pointerdown', onOutside, true);
  document.addEventListener('keydown', onKey, true);
  (buttons.find((b) => b.classList.contains('checked')) ?? buttons[0])?.focus();
  return () => close(false);
}
