# UI shell design

- `web/index.html` holds only the mount points. `web/src/ui/` is rebuilt as small modules: `tokens.css`, `shell.ts` (rail, columns, divider, layout prefs), `chat.ts` (welcome, messages, chips, transport, composer), `stage.ts` (header, tabs, shot menu, controls pill, subtitle), `drawers/` (chats, library, equipment), `modals/` (settings, slide expand), `icons.ts` (inline SVG), `dom.ts` (the existing `h()` helper).
- The 3D canvas moves into the stage card. The renderer reads its size from the card with a ResizeObserver.
- State flows one way: the director and a new `chatSession` publish a view model, `ui/` renders it. UI code never calls the scene directly except camera and equipment controls through `scene/api.ts`.
- Camera tabs map to presets: Front=wide, Face=teacher_close, Board=board, Tools=table, 360=orbit mode. New shots for the dropdown are added to `scene/config.ts` and `scene/camera.ts`.
- Chat: new `POST /api/chat` handler in `backend/src/handlers/ai.ts` with `ChatRequestSchema` and `ChatReplySchema` in `backend/src/lib/schema.ts`: reply text (max 120 words), optional action `{ bodyQuery, faceQuery, emotion, camera, lighting, startLesson }`. Route, throttle and IAM added in `infra/lib/api.ts` and covered by `infra/test/stack.test.ts`.
- Local fallbacks for the five starters live in `web/src/lesson/starters.ts`.
- Threads: `web/src/ai/sessions.ts` gains list, rename and delete over the existing sessions route, with a localStorage mirror.
