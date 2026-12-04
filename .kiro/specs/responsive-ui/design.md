# Responsive UI design
- CSS: container and media queries in `web/src/ui/*.css` with three layout modes set by a `data-layout="phone|tablet|desktop"` attribute from one `layout-mode.ts` (width, orientation, pointer). Units: `dvh`, `svh`, safe-area env vars. The stage uses a ResizeObserver already.
- Touch camera: pointer events in `scene/camera-input.ts` (orbit, pinch, double tap) feeding the existing clamped orbit.
- Quality: `scene/quality.ts` takes a starting tier from a `device-profile.ts`.
- Audio and mic: feature detection in `audio/` and `ui/recognition.ts`, unlock tap overlay.
- Loading: split the scene bundle (`import()` after first paint), keep the shell small.
- PWA: `web/public/manifest.webmanifest`, icons generated from the brand sparkle by a script in `tools/`.
- Tests: pure layout-mode and device-profile functions with unit and property tests; `tools/responsive-check.mjs` drives puppeteer with device emulation and writes screenshots plus overflow, hit-area and overlap assertions.
