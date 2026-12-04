// The measurements behind tools/responsive-check.mjs. `auditPage` runs inside the page, so it must stay self-contained
// (no imports, no closures over this module). The pure helpers around it run in node and have their own tests.

export const SIZES = [
  { name: '360x640', width: 360, height: 640, dpr: 3, touch: true, kind: 'phone portrait' },
  { name: '390x844', width: 390, height: 844, dpr: 3, touch: true, kind: 'phone portrait' },
  { name: '412x915', width: 412, height: 915, dpr: 2.625, touch: true, kind: 'phone portrait' },
  { name: '844x390', width: 844, height: 390, dpr: 3, touch: true, kind: 'phone landscape' },
  { name: '768x1024', width: 768, height: 1024, dpr: 2, touch: true, kind: 'tablet portrait' },
  { name: '820x1180', width: 820, height: 1180, dpr: 2, touch: true, kind: 'tablet portrait' },
  { name: '1024x768', width: 1024, height: 768, dpr: 2, touch: true, kind: 'tablet landscape' },
  { name: '1440x900', width: 1440, height: 900, dpr: 1, touch: false, kind: 'desktop' },
];

export const MIN_HIT_PX = 44;
export const MIN_INPUT_FONT_PX = 16;
export const AA_NORMAL = 4.5;
export const AA_LARGE = 3;

/** WCAG relative luminance of an sRGB colour given as 0..255 channels. */
export function luminance([r, g, b]) {
  const lin = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Text of 24 px, or 18.66 px and bold, only has to reach 3:1. */
export function contrastNeeded(fontPx, weight) {
  return fontPx >= 24 || (fontPx >= 18.66 && weight >= 700) ? AA_LARGE : AA_NORMAL;
}

/** True when two rectangles share more than a hairline of area. */
export function overlaps(a, b, tolerance = 1) {
  return a.left < b.right - tolerance && b.left < a.right - tolerance && a.top < b.bottom - tolerance && b.top < a.bottom - tolerance;
}

/**
 * Runs in the page. Returns the problems it can see right now:
 *  overflow   horizontal scroll, or an element sticking out of the viewport without a scroller around it
 *  clipped    text cut off by its own box without an ellipsis
 *  small      controls under the hit size (touch only)
 *  fonts      inputs under 16 px (touch only)
 *  overlaps   composer, transport row, chips and banners on top of each other, and stage overlays on top of each other
 *  contrast   text under WCAG AA against its background
 */
export function auditPage({ touch, minHit, minFont, aaNormal, aaLarge }) {
  const out = { overflow: [], clipped: [], small: [], fonts: [], overlaps: [], contrast: [] };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const doc = document.documentElement;

  const label = (el) => {
    const id = el.id ? `#${el.id}` : '';
    const cls = typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '';
    const aria = el.getAttribute('aria-label');
    const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
    return `${el.tagName.toLowerCase()}${id}${cls}${aria ? `[${aria}]` : text ? ` "${text}"` : ''}`;
  };

  const hiddenByAncestor = (el) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n.hasAttribute('inert') || n.getAttribute('aria-hidden') === 'true' || n.hidden) return true;
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.02) return true;
    }
    return false;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (el.classList.contains('sr-only')) return false;
    return !hiddenByAncestor(el);
  };
  const scrollerAround = (el) => {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.overflowX !== 'visible') {
        const r = n.getBoundingClientRect();
        if (r.left >= -1 && r.right <= vw + 1) return true;
      }
    }
    return false;
  };

  // ---- overflow
  if (doc.scrollWidth > vw + 1) out.overflow.push({ el: 'html', detail: `scrollWidth ${doc.scrollWidth} > ${vw}` });
  if (document.body.scrollWidth > vw + 1) out.overflow.push({ el: 'body', detail: `scrollWidth ${document.body.scrollWidth} > ${vw}` });
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if ((r.right > vw + 1 || r.left < -1) && !scrollerAround(el)) {
      // Menus and canvases are placed by script and clamp themselves, anything that really sticks out is reported.
      out.overflow.push({ el: label(el), detail: `x ${Math.round(r.left)}..${Math.round(r.right)} of ${vw}` });
    }
    if (r.bottom > vh + 1 && getComputedStyle(el).position === 'fixed') out.overflow.push({ el: label(el), detail: `fixed element ends at ${Math.round(r.bottom)} of ${vh}` });
  }

  // ---- clipped text
  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    const s = getComputedStyle(el);
    const clipsX = s.overflowX === 'hidden' || s.overflowX === 'clip';
    const clipsY = s.overflowY === 'hidden' || s.overflowY === 'clip';
    if (clipsX && el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== 'ellipsis') out.clipped.push({ el: label(el), detail: `${el.scrollWidth}px of text in ${el.clientWidth}px` });
    if (clipsY && el.scrollHeight > el.clientHeight + 2 && s.display !== 'inline') out.clipped.push({ el: label(el), detail: `${el.scrollHeight}px of text in ${el.clientHeight}px` });
  }

  // ---- hit areas and input fonts
  const interactive = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=switch], [role=radio], [role=menuitemradio], summary';
  if (touch) {
    for (const el of document.body.querySelectorAll(interactive)) {
      if (!visible(el)) continue;
      // A checkbox is pressed through its label, which is the real target.
      const target = el.matches('input[type=checkbox], input[type=radio]') && el.closest('label') ? el.closest('label') : el;
      const r = target.getBoundingClientRect();
      if (r.width < minHit - 0.5 || r.height < minHit - 0.5) out.small.push({ el: label(el), detail: `${Math.round(r.width)}x${Math.round(r.height)}` });
      if (el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=submit]), textarea, select')) {
        const px = parseFloat(getComputedStyle(el).fontSize);
        if (px < minFont) out.fonts.push({ el: label(el), detail: `${px}px` });
      }
    }
  }

  // ---- overlaps
  const groups = [
    ['.composer', '.transport', '.chips', '.resume-banner', '.byok-notice', '.listen-note', '.bottom-bar'],
    ['.stage-head', '.controls-pill', '.stage-problem', '.subtitle', '.slide-btn', '.cam-strip', '.stage-note'],
  ];
  for (const group of groups) {
    const found = group.flatMap((sel) => [...document.querySelectorAll(sel)].filter(visible).map((el) => ({ sel, el, r: el.getBoundingClientRect() })));
    for (let i = 0; i < found.length; i++) {
      for (let j = i + 1; j < found.length; j++) {
        const a = found[i];
        const b = found[j];
        // The loading note covers the whole canvas by design and goes away when the scene is ready.
        if (a.sel === '.stage-note' || b.sel === '.stage-note') continue;
        // A box inside another one is layout, not an overlap.
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const x = a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1;
        const y = a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1;
        if (x && y) out.overlaps.push({ el: `${a.sel} / ${b.sel}`, detail: `${Math.round(a.r.top)}-${Math.round(a.r.bottom)} vs ${Math.round(b.r.top)}-${Math.round(b.r.bottom)}` });
      }
    }
  }
  const composer = document.querySelector('.composer');
  if (composer && visible(composer)) {
    const r = composer.getBoundingClientRect();
    if (r.bottom > vh + 1 || r.top < 0) out.overlaps.push({ el: '.composer', detail: `outside the viewport: ${Math.round(r.top)}-${Math.round(r.bottom)} of ${vh}` });
  }

  // ---- contrast
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { rgb: [p[0], p[1], p[2]], a: p[3] === undefined || Number.isNaN(p[3]) ? 1 : p[3] };
  };
  const mix = (top, under) => top.rgb.map((v, i) => v * top.a + under[i] * (1 - top.a));
  const lum = ([r, g, b]) => {
    const f = (v) => ((v / 255) <= 0.03928 ? v / 255 / 12.92 : (((v / 255) + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const backdrop = (el) => {
    const layers = [];
    let unknown = false;
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== 'none' && !s.backgroundImage.startsWith('url(')) unknown = true;
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) layers.push(c);
      if (c && c.a >= 1) break;
    }
    // Over the 3D view the worst case is a white wall.
    let base = el.closest('.stage-body') ? [255, 255, 255] : [19, 19, 20];
    for (const l of layers.reverse()) base = mix(l, base);
    return { rgb: base, unknown };
  };
  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el) || el.closest('canvas, svg')) continue;
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    if (!text) continue;
    if (el.matches(':disabled') || el.closest(':disabled')) continue;
    const s = getComputedStyle(el);
    const fg = parse(s.color);
    if (!fg || fg.a === 0) continue; // gradient text sets a transparent colour
    if (s.webkitTextFillColor && s.webkitTextFillColor.includes('0, 0, 0, 0')) continue;
    const bg = backdrop(el);
    if (bg.unknown) continue;
    const text2 = mix(fg, bg.rgb);
    const hi = Math.max(lum(text2), lum(bg.rgb));
    const lo = Math.min(lum(text2), lum(bg.rgb));
    const ratio = (hi + 0.05) / (lo + 0.05);
    const px = parseFloat(s.fontSize);
    const need = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? aaLarge : aaNormal;
    if (ratio < need) out.contrast.push({ el: label(el), detail: `${ratio.toFixed(2)}:1 needs ${need}` });
  }
  return out;
}
