# Classroom scene design

Source layout is in `web/src/scene/`. Asset conversion is in `tools/convert-classroom.mjs` and `tools/convert-character.mjs`. Rig details are in `docs/character-rig.md`.

## Modules

| File | Job | Clauses |
|---|---|---|
| `scene/index.ts` | renderer, loop, resize, public scene API | CS-1, CS-12 |
| `scene/api.ts` | the interface the lesson director uses: zones, camera, slide, equipment | CS-6, CS-10 |
| `scene/config.ts` | zone positions, anchors, camera presets in one place | CS-10 |
| `scene/camera.ts` | preset tweening and clamped orbit | CS-6, CS-7 |
| `scene/lighting.ts` | mood presets blended over 1 s | CS-9 |
| `scene/quality.ts` | one-second fps samples drive an adaptive pixel ratio (0.5 up to the device ratio, capped at 2) | CS-2 |
| `scene/board/` | canvas renderer per layout and transition | CS-4 |
| `scene/equipment/` | loader, slots, picking, effect registry | CS-5, CS-8 |
| `scene/teacher.ts` | loads the character and hands the rig to `teacher/` | CS-3 |

## Decisions

- The lesson director sees only `scene/api.ts`, so the scene can be replaced or faked in tests.
- The smartboard is one `CanvasTexture` on a plane. Layout math (text wrap, column widths, chart scale) is pure functions with unit tests, drawing is a thin layer on top.
- Loaded glbs are cached by id in the equipment manager. Items clone their materials, so disposing an item frees those clones and leaves the shared cached geometry alone.
- Quality scaling drops the pixel ratio below 40 fps and raises it only after a longer run above 56 fps. The wait doubles after a raise that is followed by a drop, so it settles instead of oscillating.
- Camera and lighting take targets and ease toward them each frame. Nothing teleports.
- Any text from the model reaches the board through canvas draw calls, never the DOM.

## Failure handling

Load errors are reported through the HUD error line (CS-11). A failed equipment load leaves the slot empty and the teacher continues the narration.

## Testing

Pure logic has vitest tests (`camera.test.ts`, `config.test.ts`, `quality.test.ts`). Visual checks use `tools/screenshot.mjs` against a built preview in headless Chrome.
