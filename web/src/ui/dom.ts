// Tiny element builder. Everything goes through textContent and attributes, never innerHTML,
// because captions, thread titles and catalog names contain text we do not control (SEC-201).
type Attrs = Record<string, string | number | boolean | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Array<Node | string | undefined>
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== undefined) el.append(c);
  return el;
}

export function clear(el: Element) {
  el.replaceChildren();
}

/** A button that holds an icon and has an accessible name. */
export function iconButton(label: string, ico: SVGElement, cls = 'icon-btn'): HTMLButtonElement {
  const b = h('button', { type: 'button', class: cls, 'aria-label': label, title: label });
  b.append(ico);
  return b;
}

/** Name and tooltip together, through attributes so it works in every browser. */
export function setLabel(el: HTMLElement, text: string) {
  el.setAttribute('aria-label', text);
  el.title = text;
}
