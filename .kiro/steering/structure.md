# Repo layout

- `web/` browser app. `src/scene` (classroom, teacher, board, effects), `src/lesson` (director, state machine), `src/ai` (API client), `src/audio`, `src/ui`, `public/models`, `public/anim`.
- `backend/` Lambda handlers and shared libs (`src/handlers`, `src/providers`, `src/lib`).
- `infra/` CDK app.
- `tools/` node scripts: equipment generator, model conversion, animation retargeting.
- `docs/` human documentation, asset licenses.
- Source art archives live outside the repo in `~/fab-3d models/`. Converted, web-ready output goes into `web/public`.
