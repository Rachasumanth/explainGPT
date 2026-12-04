// Inline SVG line icons, 24 px grid, 1.75 px stroke (UI-29). Built with the DOM API, no markup strings.
const NS = 'http://www.w3.org/2000/svg';

type Shape = [tag: 'path' | 'circle' | 'rect', attrs: Record<string, string | number>];
const p = (d: string): Shape => ['path', { d }];
const c = (cx: number, cy: number, r: number): Shape => ['circle', { cx, cy, r }];
const r = (x: number, y: number, w: number, h: number, rx: number): Shape => ['rect', { x, y, width: w, height: h, rx }];

const SPARKLE = 'M12 2.5c.7 5.6 3.9 8.8 9.5 9.5-5.6.7-8.8 3.9-9.5 9.5-.7-5.6-3.9-8.8-9.5-9.5 5.6-.7 8.8-3.9 9.5-9.5z';

const ICONS = {
  sparkle: [p(SPARKLE)],
  chat: [p('M21 11.5a8.5 8.5 0 0 1-12.2 7.6L3.5 20.5l1.4-4.9A8.5 8.5 0 1 1 21 11.5z')],
  library: [r(3.5, 3.5, 7, 7, 2), r(13.5, 3.5, 7, 7, 2), r(3.5, 13.5, 7, 7, 2), r(13.5, 13.5, 7, 7, 2)],
  equipment: [p('M9 3h6'), p('M10 3v6.3L4.7 18.2A2 2 0 0 0 6.4 21.2h11.2a2 2 0 0 0 1.7-3L14 9.3V3'), p('M7.6 14.5h8.8')],
  settings: [p('M4 7h9'), p('M17 7h3'), p('M4 17h3'), p('M11 17h9'), c(15, 7, 2), c(9, 17, 2)],
  layout: [r(3.5, 4.5, 17, 15, 3), p('M10 4.5v15')],
  plus: [p('M12 5v14'), p('M5 12h14')],
  mic: [r(9, 3, 6, 11, 3), p('M5.5 11a6.5 6.5 0 0 0 13 0'), p('M12 17.5V21')],
  send: [p('M12 19V5'), p('M5.5 11.5L12 5l6.5 6.5')],
  arrowRight: [p('M5 12h14'), p('M13 6l6 6-6 6')],
  caret: [p('M6 9.5l6 6 6-6')],
  caretUp: [p('M6 14.5l6-6 6 6')],
  menu: [p('M4 7h16'), p('M4 12h16'), p('M4 17h16')],
  play: [p('M7.5 4.5v15l12-7.5z')],
  pause: [p('M8.5 5v14'), p('M15.5 5v14')],
  next: [p('M6 5l9 7-9 7z'), p('M18.5 5v14')],
  stop: [r(6, 6, 12, 12, 2.5)],
  volume: [p('M4 9.5v5h3.5L12 19V5L7.5 9.5z'), p('M15.8 9.2a4 4 0 0 1 0 5.6'), p('M18.6 6.6a8 8 0 0 1 0 10.8')],
  volumeOff: [p('M4 9.5v5h3.5L12 19V5L7.5 9.5z'), p('M16.5 9.5l5 5'), p('M21.5 9.5l-5 5')],
  cc: [r(3, 5, 18, 14, 3.5), p('M10.6 10.2a2.2 2.2 0 1 0 0 3.6'), p('M17.1 10.2a2.2 2.2 0 1 0 0 3.6')],
  expand: [p('M14 4h6v6'), p('M10 20H4v-6'), p('M20 4l-7 7'), p('M4 20l7-7')],
  reframe: [p('M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9'), p('M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9'), p('M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15'), p('M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15'), c(12, 12, 2.2)],
  close: [p('M6 6l12 12'), p('M18 6L6 18')],
  search: [c(11, 11, 6.5), p('M20 20l-4.2-4.2')],
  pencil: [p('M4 20h4L19.2 8.8a2.1 2.1 0 0 0-3-3L5 17z'), p('M14.2 7.8l3 3')],
  trash: [p('M4.5 7h15'), p('M10 11v6'), p('M14 11v6'), p('M6.5 7l.9 11.6a1.6 1.6 0 0 0 1.6 1.4h6a1.6 1.6 0 0 0 1.6-1.4L17.5 7'), p('M9 7V4.5h6V7')],
  rotate: [p('M20 12a8 8 0 1 1-2.5-5.8'), p('M20 4.5v4h-4')],
  explode: [p('M12 3v4'), p('M12 17v4'), p('M3 12h4'), p('M17 12h4'), p('M6 6l2.6 2.6'), p('M15.4 15.4L18 18'), p('M18 6l-2.6 2.6'), p('M8.6 15.4L6 18')],
  check: [p('M5 12.5l4.5 4.5L19 7.5')],
  image: [r(3.5, 4.5, 17, 15, 3), c(9, 10, 1.6), p('M4 17.5l5-4.5 4 3.5 3-2.5 4 3.5')],
  user: [c(12, 8.5, 3.8), p('M4.8 20a7.2 7.2 0 0 1 14.4 0')],
  swap: [p('M7 4L3 8l4 4'), p('M3 8h14'), p('M17 20l4-4-4-4'), p('M21 16H7')],
  slide: [r(3, 4.5, 18, 12, 2.5), p('M8.5 20.5h7'), p('M12 16.5v4')],
  stageHide: [r(3.5, 4.5, 17, 15, 3), p('M14.5 4.5v15'), p('M10.5 10l-2 2 2 2')],
  stageShow: [r(3.5, 4.5, 17, 15, 3), p('M14.5 4.5v15'), p('M8.5 10l2 2-2 2')],
  reset: [p('M4 12a8 8 0 1 1 2.5 5.8'), p('M4 19.5v-4h4')],
  sun: [c(12, 12, 3.8), p('M12 3v2'), p('M12 19v2'), p('M3 12h2'), p('M19 12h2'), p('M5.6 5.6L7 7'), p('M17 17l1.4 1.4'), p('M18.4 5.6L17 7'), p('M7 17l-1.4 1.4')],
  rain: [p('M7 15.5a4.5 4.5 0 1 1 1.2-8.8 5.5 5.5 0 0 1 10.3 2.3A3.5 3.5 0 0 1 17.5 15.5'), p('M8 18.5l-1 2'), p('M12 18.5l-1 2'), p('M16 18.5l-1 2')],
  cycle: [p('M20 12a8 8 0 0 1-13.7 5.6'), p('M4 12A8 8 0 0 1 17.7 6.4'), p('M18 3v4h-4'), p('M6 21v-4h4')],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof ICONS;

export function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export function icon(name: IconName, size = 20): SVGSVGElement {
  const svg = svgEl('svg', {
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
    'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
  });
  svg.classList.add('ico');
  for (const [tag, attrs] of ICONS[name]) svg.append(svgEl(tag, attrs));
  return svg;
}

let gradients = 0;

/** The brand mark: a four-point sparkle filled with the brand gradient. */
export function sparkleMark(size = 24): SVGSVGElement {
  const id = `eg-grad-${++gradients}`;
  const svg = svgEl('svg', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', focusable: 'false' });
  svg.classList.add('ico', 'mark');
  const grad = svgEl('linearGradient', { id, x1: '3', y1: '3', x2: '21', y2: '21', gradientUnits: 'userSpaceOnUse' });
  for (const [offset, color] of [['0', '#4285f4'], ['0.55', '#9b72cb'], ['1', '#d96570']] as const) {
    grad.append(svgEl('stop', { offset, 'stop-color': color }));
  }
  svg.append(svgEl('defs'), svgEl('path', { d: SPARKLE, fill: `url(#${id})` }));
  svg.firstElementChild!.append(grad);
  return svg;
}
