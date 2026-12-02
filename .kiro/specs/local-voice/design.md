# Local voice design

- `voice/` holds a small Python 3.12 service (stdlib `http.server` or a minimal ASGI app), `requirements.txt`, `start.sh` (creates `.venv`, installs, downloads the model, serves), and tests. `npm run voice` at the repo root calls `start.sh`.
- Engine: `piper-tts` (GPL-3.0, runs as a separate local process so the app code stays MIT; record it in `docs/asset-licenses.md`). Presets adjust Piper `length_scale`, `noise_scale`, `noise_w`, then a light numpy pitch and contour pass. No other GPL audio libraries.
- Web: `web/src/audio/` gets an engine interface with three implementations: `local` (fetch `/tts/synthesize`, decode, play through an `AnalyserNode` for amplitude), `browser` (the existing `speech.ts`, fixed for LV-6), `timer`. `createSpeech` picks the first healthy engine, re-checks the local service every 30 s, and keeps the same `Speaking` interface so the director and lip sync code do not change shape. Amplitude is exposed so `teacher/lipsync.ts` can mix it in.
- The Vite proxy `/tts -> 127.0.0.1:8765` is already in `web/vite.config.ts`.
