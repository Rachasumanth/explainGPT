# Responsive layout

The root element carries `data-layout` (`phone`, `tablet`, `desktop`), `data-orient`, `data-nav` (`rail`, `bottom`, `menu`), `data-touch` and `data-kb`. They come from `web/src/ui/viewport.ts`, which reads the pure functions in `layout-mode.ts`. All layout is CSS in `web/src/ui/responsive.css` keyed on those attributes, so nothing is rebuilt when the window or the keyboard changes. `--vvh` follows `visualViewport.height`, which is what iOS shrinks for the keyboard.

| Size | Layout |
| --- | --- |
| under 640 px, portrait | stage on top (38% of the height, never flatter than 16:10), chat below, bottom bar |
| phone landscape | stage left, compact chat right, rail behind a menu button |
| 640 to 1023 px | rail, stage above the chat in portrait (at most 55%), two columns in landscape |
| 1024 px and up | three columns, as before |

Phone composer is one row (input, mic, send) with a short placeholder. The routing choice lives in Settings there. Drawers and modals are full-height sheets on phones.

Touch camera (`scene/camera-input.ts`): one finger orbits, two fingers pinch, double tap resets. The canvas has `touch-action: none`. The starting quality tier comes from `scene/device-profile.ts` and can still step up.

## Checking it

    node tools/responsive-check.mjs [--sizes 390x844,1440x900] [--out dir] [--json file]

It builds the web app into a temp dir (or reuses `--dist`), starts a fake Cognito, the dev backend and a static server on ports 5195 to 5197, and drives Chromium with device emulation. Per size it opens welcome, Settings (with the own-key section), account, library, equipment, a running lesson with a doubt, the keyboard state, touch gestures and the Chats drawer. It asserts no horizontal scroll, no overlap between composer, transport, chips and banner, 44 px hit areas, 16 px inputs, no clipped text and AA contrast, and writes screenshots to `assets-src/responsive-check/` (ignored by git). Read them before calling a layout change done. One size takes 5 to 10 minutes here because WebGL runs in software, so run it in the background with a log.
